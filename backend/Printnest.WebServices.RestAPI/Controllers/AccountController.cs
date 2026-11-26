using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Customer profile and delivery addresses.</summary>
[ApiController]
[Route("api/account")]
[Authorize(Roles = Roles.Customer)]
public sealed class AccountController : BaseApiController
{
    private readonly AccountBL _bl = new();

    [HttpGet("profile")] public ActionResult Profile() => Map(_bl.ProfileGet(CurrentUser.UserId));
    [HttpPut("profile")] public ActionResult UpdateProfile([FromBody] ProfileVO? vo) => vo is null ? BadBody() : Map(_bl.ProfileUpdate(CurrentUser.UserId, vo));

    [HttpGet("addresses")] public ActionResult Addresses() => Map(_bl.AddressList(CurrentUser.UserId));
    [HttpPost("addresses")] public ActionResult AddAddress([FromBody] AddressVO? vo) { if (vo is null) return BadBody(); vo.AddressId = null; return Map(_bl.AddressSave(CurrentUser.UserId, vo), true); }
    [HttpPut("addresses/{id:long}")] public ActionResult UpdateAddress(long id, [FromBody] AddressVO? vo) { if (vo is null) return BadBody(); vo.AddressId = id; return Map(_bl.AddressSave(CurrentUser.UserId, vo)); }
    [HttpDelete("addresses/{id:long}")] public ActionResult DeleteAddress(long id) => Map(_bl.AddressDelete(CurrentUser.UserId, id));
}
