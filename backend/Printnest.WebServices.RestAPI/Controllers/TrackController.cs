using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.WebServices.Business;
namespace Printnest.WebServices.RestAPI.Controllers;
/// <summary>Order tracking without login (order number + mobile/email used on the order). Rate limited per IP.</summary>
[ApiController]
[Route("api/track")]
[AllowAnonymous]
public sealed class TrackController : BaseApiController
{
    private readonly OrderBL _bl = new();
    [HttpGet] public ActionResult Track([FromQuery] string? order, [FromQuery] string? contact) => Map(_bl.TrackPublic(order, contact));
}