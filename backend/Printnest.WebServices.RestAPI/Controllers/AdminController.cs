using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;
using Printnest.WebServices.RestAPI.Services;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Admin: dashboard, categories, products, content. Admin-only (customers get 403).</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = Roles.Admin)]
public sealed class AdminController : BaseApiController
{
    private readonly AdminBL _bl = new();
    private long A => CurrentUser.UserId;

    [HttpGet("dashboard")] public ActionResult Dashboard() => Map(_bl.Dashboard(A));

    // ---- categories ----
    [HttpGet("categories")] public ActionResult Categories() => Map(_bl.CategoryList(A));
    [HttpPost("categories")] public ActionResult AddCategory([FromBody] CategoryVO? vo) { if (vo is null) return BadBody(); vo.CategoryId = null; return Map(_bl.CategorySave(A, vo), true); }
    [HttpPut("categories/{id:long}")] public ActionResult UpdateCategory(long id, [FromBody] CategoryVO? vo) { if (vo is null) return BadBody(); vo.CategoryId = id; return Map(_bl.CategorySave(A, vo)); }
    [HttpDelete("categories/{id:long}")] public ActionResult DeleteCategory(long id) => Map(_bl.CategoryDelete(A, id));

    // ---- products ----
    [HttpGet("products")]
    public ActionResult Products([FromQuery] string? q, [FromQuery] long? categoryId, [FromQuery] int? page, [FromQuery] int? pageSize) => Map(_bl.ProductList(A, q, categoryId, page, pageSize));
    [HttpGet("products/{id:long}")] public ActionResult Product(long id) => Map(_bl.ProductGet(A, id));
    [HttpPost("products")] public ActionResult AddProduct([FromBody] ProductSaveVO? vo) { if (vo is null) return BadBody(); vo.ProductId = null; return Map(_bl.ProductSave(A, vo), true); }
    [HttpPut("products/{id:long}")] public ActionResult UpdateProduct(long id, [FromBody] ProductSaveVO? vo) { if (vo is null) return BadBody(); vo.ProductId = id; return Map(_bl.ProductSave(A, vo)); }
    [HttpPatch("products/{id:long}")] public ActionResult QuickProduct(long id, [FromBody] ProductQuickVO? vo) { if (vo is null) return BadBody(); vo.ProductId = id; return Map(_bl.ProductQuick(A, vo)); }
    [HttpDelete("products/{id:long}")] public ActionResult DeleteProduct(long id) => Map(_bl.ProductDelete(A, id));

    // ---- public site images (category / product / banner) ----
    [HttpPost("uploads/image"), RequestSizeLimit(8_000_000)]
    public async Task<ActionResult> UploadImage(IFormFile? file)
    {
        var (stored, _, error) = await FileStorage.SaveAsync(file, publicImage: true);
        return error != null ? BadRequest(ApiResponse.Fail(ResultCodes.VALIDATION_ERROR, error, Cid))
                             : Ok(ApiResponse.Ok(new { url = "/media/" + stored }, Cid));
    }

    // ---- reviews ----
    [HttpGet("reviews")] public ActionResult Reviews([FromQuery] string? q, [FromQuery] string? status, [FromQuery] int? page, [FromQuery] int? pageSize) => Map(_bl.ReviewList(A, q, status, page, pageSize));
    [HttpPut("reviews/{id:long}/status")] public ActionResult ReviewStatus(long id, [FromBody] ReviewStatusVO? vo) => vo is null ? BadBody() : Map(_bl.ReviewStatus(A, id, vo.IsApproved));
    [HttpDelete("reviews/{id:long}")] public ActionResult ReviewDelete(long id) => Map(_bl.ReviewDelete(A, id));

    // ---- coupons ----
    [HttpGet("coupons")] public ActionResult Coupons() => Map(_bl.CouponList(A));
    [HttpPost("coupons")] public ActionResult AddCoupon([FromBody] CouponVO? vo) { if (vo is null) return BadBody(); vo.CouponId = null; return Map(_bl.CouponSave(A, vo), true); }
    [HttpPut("coupons/{id:long}")] public ActionResult UpdateCoupon(long id, [FromBody] CouponVO? vo) { if (vo is null) return BadBody(); vo.CouponId = id; return Map(_bl.CouponSave(A, vo)); }
    [HttpDelete("coupons/{id:long}")] public ActionResult DeleteCoupon(long id) => Map(_bl.CouponDelete(A, id));

    // ---- website content ----
    [HttpGet("banners")] public ActionResult Banners() => Map(_bl.BannerList(A));
    [HttpPost("banners")] public ActionResult AddBanner([FromBody] BannerVO? vo) { if (vo is null) return BadBody(); vo.BannerId = null; return Map(_bl.BannerSave(A, vo), true); }
    [HttpPut("banners/{id:long}")] public ActionResult UpdateBanner(long id, [FromBody] BannerVO? vo) { if (vo is null) return BadBody(); vo.BannerId = id; return Map(_bl.BannerSave(A, vo)); }
    [HttpDelete("banners/{id:long}")] public ActionResult DeleteBanner(long id) => Map(_bl.BannerDelete(A, id));
    [HttpPut("settings")] public ActionResult UpdateSettings([FromBody] SettingsVO? vo) => vo is null ? BadBody() : Map(_bl.SettingsUpdate(A, vo));
}
