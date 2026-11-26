using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Newtonsoft.Json.Linq;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;
using Printnest.Common.Security;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>OTP-based authentication for Customer and Admin. No passwords anywhere.</summary>
public class AuthBL
{
    private static AuthDA Da() => (AuthDA)GetDBObject(DAType.Auth)!;

    /// <summary>Request or resend an OTP (both use the same rate-limited path).</summary>
    public DbResult RequestOtp(OtpRequestVO vo)
    {
        if (!Normalize(vo.Identifier, vo.UserType, out var id, out var type, out var error)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, error);
        var otp = AppConfig.OtpDevMode ? AppConfig.OtpDevCode : RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        AuthDA? da = null;
        try
        {
            da = Da();
            var r = da.OtpCreate(new
            {
                user_type = type, identifier = id, otp_hash = Hash(type, id, otp), ttl_seconds = AppConfig.OtpTtlSeconds,
                cooldown_seconds = AppConfig.OtpCooldownSeconds, max_per_hour = AppConfig.OtpMaxPerHour, max_attempts = AppConfig.OtpMaxAttempts
            });
            if (!r.IsSuccess) return r;
            if (!AppConfig.OtpDevMode && r.data?["send"]?.Value<bool>() == true)
            {
                try { OtpSender.Send(id, otp); }
                catch (Exception ex)
                {
                    LogWriter.WriteLog(new LogDTO { FunctionName = nameof(RequestOtp), ClassName = nameof(AuthBL), LogStringLevel = LoggingLevel.Exceptional, ExceptionString = ex.Message, Message = "OTP delivery failed" });
                    return DbResult.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "We could not send the OTP right now. Please try again later.");
                }
            }
            // Same response whether or not the account exists (no account enumeration). The OTP is never returned.
            return DbResult.Ok(new JObject
            {
                ["expires_in_seconds"] = AppConfig.OtpTtlSeconds,
                ["resend_after_seconds"] = AppConfig.OtpCooldownSeconds,
                ["dev_mode"] = AppConfig.OtpDevMode
            });
        }
        finally { ReleaseDBObject(da); }
    }

    public DbResult VerifyOtp(OtpVerifyVO vo)
    {
        if (!Normalize(vo.Identifier, vo.UserType, out var id, out var type, out var error)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, error);
        var otp = vo.Otp?.Trim() ?? "";
        if (otp.Length != 6 || !otp.All(char.IsDigit)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter the 6-digit OTP.");
        AuthDA? da = null;
        try
        {
            da = Da();
            var r = da.OtpVerify(new { user_type = type, identifier = id, otp_hash = Hash(type, id, otp) });
            if (!r.IsSuccess) return r;
            var user = (JObject)r.data!;
            var (token, expires) = CreateToken(user["user_id"]!.Value<long>(), user["role"]!.Value<string>()!, user["full_name"]?.Value<string>());
            return DbResult.Ok(new JObject { ["token"] = token, ["expires_at"] = expires, ["user"] = user });
        }
        finally { ReleaseDBObject(da); }
    }

    public DbResult Me(long userId, string role)
    {
        AuthDA? da = null;
        try { da = Da(); return da.Me(userId, role); }
        finally { ReleaseDBObject(da); }
    }

    private static bool Normalize(string? identifier, string? userType, out string id, out string type, out string error)
    {
        id = ""; error = ""; type = "";
        if (userType is not (Roles.Customer or Roles.Admin)) { error = "Invalid user type."; return false; }
        type = userType;
        var raw = identifier?.Trim() ?? "";
        if (raw.Contains('@'))
        {
            if (!Validate.IsEmail(raw)) { error = "Enter a valid email address."; return false; }
            id = raw.ToLowerInvariant(); return true;
        }
        var mobile = Validate.NormalizeMobile(raw);
        if (mobile is null) { error = "Enter a valid 10-digit mobile number or email address."; return false; }
        id = mobile; return true;
    }

    private static string Hash(string type, string id, string otp)
    {
        using var h = new HMACSHA256(Encoding.UTF8.GetBytes(AppConfig.OtpHmacKey));
        return Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes($"{type}|{id}|{otp}"))).ToLowerInvariant();
    }

    private static (string token, DateTime expires) CreateToken(long userId, string role, string? name)
    {
        var expires = DateTime.UtcNow.AddMinutes(AppConfig.JwtExpiryMinutes);
        var claims = new List<Claim> { new("sub", userId.ToString()), new("role", role), new("jti", Guid.NewGuid().ToString("N")) };
        if (!string.IsNullOrEmpty(name)) claims.Add(new Claim("name", name));
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(AppConfig.JwtKey)), SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(AppConfig.JwtIssuer, AppConfig.JwtAudience, claims, DateTime.UtcNow, expires, creds);
        return (new JwtSecurityTokenHandler().WriteToken(jwt), expires);
    }
}
