using Microsoft.Extensions.Configuration;

namespace Printnest.Common;

/// <summary>Central configuration holder, loaded once at startup from config/appsettings*.json and environment variables.</summary>
public static class AppConfig
{
    public static string DefaultConnectionString { get; private set; } = string.Empty;
    public static string LogDirectory { get; private set; } = Path.Combine(AppContext.BaseDirectory, "logs");
    public static string UploadDirectory { get; private set; } = Path.Combine(AppContext.BaseDirectory, "uploads");
    public static int MaxUploadMb { get; private set; } = 20;

    public static string JwtKey { get; private set; } = string.Empty;
    public static string JwtIssuer { get; private set; } = "printnest.in";
    public static string JwtAudience { get; private set; } = "printnest.in";
    public static int JwtExpiryMinutes { get; private set; } = 720;

    public static bool OtpDevMode { get; private set; }
    public static string OtpDevCode { get; private set; } = "1234";
    public static string OtpHmacKey { get; private set; } = string.Empty;
    public static int OtpTtlSeconds { get; private set; } = 300;
    public static int OtpCooldownSeconds { get; private set; } = 30;
    public static int OtpMaxPerHour { get; private set; } = 5;
    public static int OtpMaxAttempts { get; private set; } = 5;

    public static string SmtpHost { get; private set; } = string.Empty;
    public static int SmtpPort { get; private set; } = 587;
    public static string SmtpUser { get; private set; } = string.Empty;
    public static string SmtpPassword { get; private set; } = string.Empty;
    public static string SmtpFrom { get; private set; } = string.Empty;
    /// <summary>HTTP endpoint used to send SMS. Placeholders {mobile} and {message} are substituted.</summary>
    public static string SmsUrl { get; private set; } = string.Empty;
    public static string SmsAuthHeader { get; private set; } = string.Empty;

    /// <summary>Razorpay gateway. Online payment is offered only when both KeyId and KeySecret are set.</summary>
    public static string RazorpayKeyId { get; private set; } = string.Empty;
    public static string RazorpayKeySecret { get; private set; } = string.Empty;
    public static string RazorpayWebhookSecret { get; private set; } = string.Empty;
    public static bool OnlinePaymentEnabled => RazorpayKeyId.Length > 0 && RazorpayKeySecret.Length > 0;
    public static void LoadParameters(IConfiguration c)
    {
        DefaultConnectionString = Environment.GetEnvironmentVariable("PRINTNEST_DB_CONNECTION")
            ?? c.GetConnectionString("Default")
            ?? throw new InvalidOperationException("No database connection string configured. Set ConnectionStrings:Default or PRINTNEST_DB_CONNECTION.");
        if (string.IsNullOrWhiteSpace(DefaultConnectionString))
            throw new InvalidOperationException("No database connection string configured. Set ConnectionStrings:Default or PRINTNEST_DB_CONNECTION.");

        LogDirectory = c["App:LogDirectory"] ?? LogDirectory;
        UploadDirectory = Path.GetFullPath(c["App:UploadDirectory"] ?? UploadDirectory);
        if (int.TryParse(c["App:MaxUploadMb"], out var mb)) MaxUploadMb = mb;

        JwtKey = c["Jwt:Key"] ?? "";
        JwtIssuer = c["Jwt:Issuer"] ?? JwtIssuer;
        JwtAudience = c["Jwt:Audience"] ?? JwtAudience;
        if (int.TryParse(c["Jwt:ExpiryMinutes"], out var exp)) JwtExpiryMinutes = exp;
        if (JwtKey.Length < 32) throw new InvalidOperationException("Jwt:Key must be at least 32 characters.");

        OtpDevMode = bool.TryParse(c["Otp:DevMode"], out var dm) && dm;
        OtpDevCode = c["Otp:DevCode"] ?? OtpDevCode;
        if (OtpDevCode.Length != 4 || !OtpDevCode.All(char.IsDigit)) throw new InvalidOperationException("Otp:DevCode must be 4 digits.");
        OtpHmacKey = c["Otp:HmacKey"] ?? JwtKey;
        if (int.TryParse(c["Otp:TtlSeconds"], out var t)) OtpTtlSeconds = t;
        if (int.TryParse(c["Otp:CooldownSeconds"], out var cd)) OtpCooldownSeconds = cd;
        if (int.TryParse(c["Otp:MaxPerHour"], out var mh)) OtpMaxPerHour = mh;
        if (int.TryParse(c["Otp:MaxAttempts"], out var ma)) OtpMaxAttempts = ma;

        SmtpHost = c["Smtp:Host"] ?? ""; SmtpUser = c["Smtp:User"] ?? ""; SmtpPassword = c["Smtp:Password"] ?? ""; SmtpFrom = c["Smtp:From"] ?? "";
        if (int.TryParse(c["Smtp:Port"], out var sp)) SmtpPort = sp;
        RazorpayKeyId = c["Razorpay:KeyId"] ?? ""; RazorpayKeySecret = c["Razorpay:KeySecret"] ?? ""; RazorpayWebhookSecret = c["Razorpay:WebhookSecret"] ?? "";
        SmsUrl = c["Sms:Url"] ?? ""; SmsAuthHeader = c["Sms:AuthHeader"] ?? "";
    }
}
