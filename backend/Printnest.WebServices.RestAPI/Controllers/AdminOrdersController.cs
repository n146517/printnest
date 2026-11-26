using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Admin: customers and orders.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminOrdersController : BaseApiController
{
    private readonly AdminBL _bl = new();
    private long A => CurrentUser.UserId;

    [HttpGet("customers")] public ActionResult Customers([FromQuery] string? q, [FromQuery] int? page, [FromQuery] int? pageSize) => Map(_bl.CustomerList(A, q, page, pageSize));
    [HttpGet("customers/{id:long}")] public ActionResult Customer(long id) => Map(_bl.CustomerGet(A, id));
    [HttpPut("customers/{id:long}/status")] public ActionResult CustomerStatus(long id, [FromBody] CustomerStatusVO? vo) => vo is null ? BadBody() : Map(_bl.CustomerStatus(A, id, vo.IsActive));

    [HttpGet("orders")]
    public ActionResult Orders([FromQuery] string? q, [FromQuery] string? status, [FromQuery] string? paymentStatus, [FromQuery] string? fromDate,
        [FromQuery] string? toDate, [FromQuery] int? page, [FromQuery] int? pageSize) => Map(_bl.OrderList(A, q, status, paymentStatus, fromDate, toDate, page, pageSize));
    [HttpGet("orders/{id:long}")] public ActionResult Order(long id) => Map(_bl.OrderGet(A, id));
    [HttpPut("orders/{id:long}/status")] public ActionResult OrderStatus(long id, [FromBody] OrderStatusVO? vo) => vo is null ? BadBody() : Map(_bl.OrderStatus(A, id, vo));
    [HttpPut("orders/{id:long}/payment")] public ActionResult OrderPayment(long id, [FromBody] PaymentStatusVO? vo) => vo is null ? BadBody() : Map(_bl.OrderPayment(A, id, vo));
    [HttpPost("orders/{id:long}/notes")] public ActionResult OrderNote(long id, [FromBody] OrderNoteVO? vo) => vo is null ? BadBody() : Map(_bl.OrderNote(A, id, vo));
}
