using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>OTP authentication for customers and admins (no passwords).</summary>
[ApiController]
[Route("api/auth")]
public sealed class AuthController : BaseApiController
{
    private readonly AuthBL _bl = new();

    [HttpPost("otp/request"), AllowAnonymous]
    public ActionResult RequestOtp([FromBody] OtpRequestVO? vo) => vo is null ? BadBody() : Map(_bl.RequestOtp(vo));

    [HttpPost("otp/resend"), AllowAnonymous]
    public ActionResult ResendOtp([FromBody] OtpRequestVO? vo) => vo is null ? BadBody() : Map(_bl.RequestOtp(vo));

    [HttpPost("otp/verify"), AllowAnonymous]
    public ActionResult VerifyOtp([FromBody] OtpVerifyVO? vo) => vo is null ? BadBody() : Map(_bl.VerifyOtp(vo));

    [HttpGet("me"), Authorize]
    public ActionResult Me() => Map(_bl.Me(CurrentUser.UserId, CurrentUser.Role));
}
