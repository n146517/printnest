using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize(Roles = Roles.Customer)]
public sealed class OrdersController : BaseApiController
{
    private readonly OrderBL _bl = new();

    [HttpPost] public ActionResult Create([FromBody] CreateOrderVO? vo) => vo is null ? BadBody() : Map(_bl.Create(CurrentUser.UserId, vo), true);
    [HttpGet] public ActionResult List([FromQuery] int? page, [FromQuery] int? pageSize) => Map(_bl.List(CurrentUser.UserId, page, pageSize));
    [HttpGet("{id:long}")] public ActionResult Get(long id) => Map(_bl.Get(CurrentUser.UserId, id));
    [HttpGet("{id:long}/track")] public ActionResult Track(long id) => Map(_bl.Track(CurrentUser.UserId, id));
}
