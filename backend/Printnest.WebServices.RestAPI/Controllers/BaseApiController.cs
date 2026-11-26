using Microsoft.AspNetCore.Mvc;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Security;

namespace Printnest.WebServices.RestAPI.Controllers;

/// <summary>Base controller: current user from the JWT and a consistent mapping of the DB envelope (DbResult) to HTTP + ApiResponse.</summary>
public abstract class BaseApiController : ControllerBase
{
    protected string? Cid => HttpContext.Items.TryGetValue("CorrelationId", out var c) ? c?.ToString() : null;

    protected UserContext CurrentUser => new(
        long.TryParse(User.FindFirst("sub")?.Value, out var id) ? id : 0,
        User.FindFirst("role")?.Value ?? "");

    protected ActionResult Map(DbResult env, bool created = false)
    {
        var code = (ResultCodes)env.result_code;
        if (code == ResultCodes.SUCCESS)
        {
            var body = ApiResponse.Ok(env.data, Cid);
            return created ? StatusCode(StatusCodes.Status201Created, body) : Ok(body);
        }
        var status = code switch
        {
            ResultCodes.NOT_FOUND => StatusCodes.Status404NotFound,
            ResultCodes.VALIDATION_ERROR => StatusCodes.Status400BadRequest,
            ResultCodes.DUPLICATE => StatusCodes.Status409Conflict,
            ResultCodes.UNAUTHORIZED => StatusCodes.Status401Unauthorized,
            ResultCodes.FORBIDDEN => StatusCodes.Status403Forbidden,
            ResultCodes.INTERNAL_SERVER_ERROR => StatusCodes.Status500InternalServerError,
            _ => StatusCodes.Status400BadRequest
        };
        return StatusCode(status, ApiResponse.Fail(code, env.message, Cid));
    }

    protected ActionResult BadBody() => BadRequest(ApiResponse.Fail(ResultCodes.VALIDATION_ERROR, "Request body is required.", Cid));
}
