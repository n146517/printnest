using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

[ApiController]
[Route("api/cart")]
[Authorize(Roles = Roles.Customer)]
public sealed class CartController : BaseApiController
{
    private readonly CartBL _bl = new();

    [HttpGet] public ActionResult Get() => Map(_bl.Get(CurrentUser.UserId));
    [HttpPost("items")] public ActionResult Add([FromBody] QuoteVO? vo) => vo is null ? BadBody() : Map(_bl.Add(CurrentUser.UserId, vo), true);
    [HttpPut("items/{id:long}")] public ActionResult Update(long id, [FromBody] CartUpdateVO? vo) { if (vo is null) return BadBody(); vo.CartItemId = id; return Map(_bl.Update(CurrentUser.UserId, vo)); }
    [HttpDelete("items/{id:long}")] public ActionResult Remove(long id) => Map(_bl.Remove(CurrentUser.UserId, id));
    [HttpPost("coupon")] public ActionResult ApplyCoupon([FromBody] CouponApplyVO? vo) => vo is null ? BadBody() : Map(_bl.ApplyCoupon(CurrentUser.UserId, vo.Code));
    [HttpDelete("coupon")] public ActionResult RemoveCoupon() => Map(_bl.RemoveCoupon(CurrentUser.UserId));
    [HttpDelete] public ActionResult Clear() => Map(_bl.Clear(CurrentUser.UserId));
}
