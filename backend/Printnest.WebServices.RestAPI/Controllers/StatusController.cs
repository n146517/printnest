using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Printnest.Common.DTOs;
using Printnest.WebServices.Business;

namespace Printnest.WebServices.RestAPI.Controllers;

[ApiController]
[Route("api/status")]
[AllowAnonymous]
public sealed class StatusController : BaseApiController
{
    /// <summary>Health check including database connectivity.</summary>
    [HttpGet]
    public ActionResult Get() => Map(new CatalogBL().Settings().IsSuccess ? DbResult.Ok(Newtonsoft.Json.Linq.JToken.FromObject(new { status = "ok", database = "connected" })) : DbResult.Fail(Printnest.Common.ResultCodes.DB_ERROR, "Database unavailable"));
}
