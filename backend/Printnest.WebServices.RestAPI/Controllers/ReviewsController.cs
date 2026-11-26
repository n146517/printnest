using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;
using Printnest.WebServices.RestAPI.Services;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Customers who received a product can review it (with an optional photo).</summary>
[ApiController]
[Route("api/reviews")]
[Authorize(Roles = Roles.Customer)]
public sealed class ReviewsController : BaseApiController
{
    private readonly ReviewBL _bl = new();

    [HttpGet("eligibility")] public ActionResult Eligibility([FromQuery] long productId) => Map(_bl.Eligibility(CurrentUser.UserId, productId));
    [HttpPost] public ActionResult Save([FromBody] ReviewVO? vo) => vo is null ? BadBody() : Map(_bl.Save(CurrentUser.UserId, vo), true);

    [HttpPost("image"), RequestSizeLimit(8_000_000)]
    public async Task<ActionResult> UploadImage(IFormFile? file)
    {
        var (stored, _, error) = await FileStorage.SaveAsync(file, publicImage: true);
        return error != null ? BadRequest(ApiResponse.Fail(ResultCodes.VALIDATION_ERROR, error, Cid)) : Ok(ApiResponse.Ok(new { url = "/media/" + stored }, Cid));
    }
}
