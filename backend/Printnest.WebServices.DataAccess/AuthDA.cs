using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for OTP authentication.</summary>
public class AuthDA : DBBase
{
    public AuthDA(string connectionString = "") : base(connectionString) { }
    public DbResult OtpCreate(object payload) => DAHelper.Execute(DbMaster, "pn.fn_otp_create", 0, payload);
    public DbResult OtpVerify(object payload) => DAHelper.Execute(DbMaster, "pn.fn_otp_verify", 0, payload);
    public DbResult Me(long userId, string role) => DAHelper.Execute(DbMaster, "pn.fn_me", userId, new { role });
}
