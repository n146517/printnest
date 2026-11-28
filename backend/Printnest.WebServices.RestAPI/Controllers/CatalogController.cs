using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Public catalog APIs (no login required).</summary>
[ApiController]
[Route("api/catalog")]
[AllowAnonymous]
public sealed class CatalogController : BaseApiController
{
    private readonly CatalogBL _bl = new();

    [HttpGet("home")] public ActionResult Home() => Map(_bl.Home());
    [HttpGet("settings")] public ActionResult Settings() => Map(_bl.Settings());
    [HttpGet("categories")] public ActionResult Categories() => Map(_bl.Categories());

    [HttpGet("products")]
    public ActionResult Products([FromQuery] long? categoryId, [FromQuery] string? category, [FromQuery] string? q, [FromQuery] string? sort,
        [FromQuery] int? page, [FromQuery] int? pageSize) =>
        Map(_bl.Products(new ProductQueryVO { CategoryId = categoryId, CategorySlug = category, Q = q, Sort = sort, Page = page, PageSize = pageSize }));

    [HttpGet("products/{idOrSlug}")]
    public ActionResult Product(string idOrSlug) =>
        long.TryParse(idOrSlug, out var id) ? Map(_bl.Product(id, null)) : Map(_bl.Product(null, idOrSlug));

    [HttpGet("products/{id:long}/reviews")]
    public ActionResult Reviews(long id, [FromQuery] int? page, [FromQuery] int? pageSize) => Map(new ReviewBL().List(id, page, pageSize));

    [HttpPost("cart-quote")]
    public ActionResult CartQuote([FromBody] CartQuoteVO? vo) => vo is null ? BadBody() : Map(_bl.CartQuote(vo));

    [HttpGet("pincode/{pin}")]
    public ActionResult Pincode(string pin) => Map(new PincodeBL().Lookup(pin));
    [HttpPost("quote")]
    public ActionResult Quote([FromBody] QuoteVO? vo) => vo is null ? BadBody() : Map(_bl.Quote(vo));
}
