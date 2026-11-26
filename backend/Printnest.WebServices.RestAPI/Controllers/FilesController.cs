using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Security;
using Printnest.WebServices.Business;
using Printnest.WebServices.RestAPI.Services;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Artwork upload (customers) and download (owner or admin). Files live outside the web root.</summary>
[ApiController]
[Route("api/files")]
[Authorize]
public sealed class FilesController : BaseApiController
{
    private readonly AccountBL _bl = new();

    [HttpPost, Authorize(Roles = Roles.Customer), RequestSizeLimit(30_000_000)]
    public async Task<ActionResult> Upload(IFormFile? file)
    {
        var (stored, ext, error) = await FileStorage.SaveAsync(file, publicImage: false);
        if (error != null) return BadRequest(ApiResponse.Fail(ResultCodes.VALIDATION_ERROR, error, Cid));
        var r = _bl.FileCreate(CurrentUser.UserId, Path.GetFileName(file!.FileName), stored!, FileStorage.ContentType(ext), file.Length, "artwork");
        if (!r.IsSuccess) System.IO.File.Delete(Path.Combine(FileStorage.ArtworkDir, stored!));
        return Map(r, true);
    }

    [HttpGet("{id:long}")]
    public ActionResult Download(long id)
    {
        var r = _bl.FileGet(CurrentUser.UserId, CurrentUser.Role, id);
        if (!r.IsSuccess) return Map(r);
        var stored = r.data!["stored_name"]!.ToString();
        var path = Path.Combine(FileStorage.ArtworkDir, Path.GetFileName(stored));
        if (!System.IO.File.Exists(path)) return NotFound(ApiResponse.Fail(ResultCodes.NOT_FOUND, "File not found.", Cid));
        return PhysicalFile(path, r.data["content_type"]!.ToString(), r.data["original_name"]!.ToString());
    }
}
