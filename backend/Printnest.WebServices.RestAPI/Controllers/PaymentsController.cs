using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;
namespace Printnest.WebServices.RestAPI.Controllers;
[ApiController]
[Route("api/payments")]
public sealed class PaymentsController : BaseApiController
{
    private readonly PaymentBL _bl = new();
    [HttpGet("config")] [AllowAnonymous] public ActionResult Config() => Map(_bl.Config());
    [HttpPost("razorpay/order")] [Authorize(Roles = Roles.Customer)] public ActionResult Create([FromBody] CreatePaymentVO? vo) => vo is null ? BadBody() : Map(_bl.CreateGatewayOrder(CurrentUser.UserId, vo.OrderId));
    [HttpPost("razorpay/verify")] [Authorize(Roles = Roles.Customer)] public ActionResult Verify([FromBody] VerifyPaymentVO? vo) => vo is null ? BadBody() : Map(_bl.Verify(CurrentUser.UserId, vo));
    [HttpPost("razorpay/failed")] [Authorize(Roles = Roles.Customer)] public ActionResult Failed([FromBody] PaymentFailedVO? vo) => vo is null ? BadBody() : Map(_bl.Failed(CurrentUser.UserId, vo.RazorpayOrderId));
    /// <summary>Called by Razorpay servers (no JWT). Trust comes only from the X-Razorpay-Signature check.</summary>
    [HttpPost("razorpay/webhook")] [AllowAnonymous]
    public async Task<ActionResult> Webhook()
    {
        using var reader = new StreamReader(Request.Body);
        var body = await reader.ReadToEndAsync();
        return _bl.Webhook(body, Request.Headers["X-Razorpay-Signature"].FirstOrDefault()) ? Ok() : BadRequest();
    }
}