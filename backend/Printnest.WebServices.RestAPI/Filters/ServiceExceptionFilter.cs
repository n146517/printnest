using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;

namespace Printnest.WebServices.RestAPI.Filters;

/// <summary>Centralised exception handling: logs full detail server-side, returns a safe ApiResponse with a correlation id.</summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class ServiceExceptionFilter : Attribute, IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        var cid = context.HttpContext.Items.TryGetValue("CorrelationId", out var c) ? c?.ToString() : null;
        LogWriter.WriteLog(new LogDTO
        {
            FunctionName = context.ActionDescriptor.DisplayName, ClassName = nameof(ServiceExceptionFilter), LogStringLevel = LoggingLevel.Exceptional,
            ExceptionString = context.Exception.Message, StackTrace = context.Exception.StackTrace, CorrelationId = cid, Message = "Unhandled exception"
        });
        context.Result = new ObjectResult(ApiResponse.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "An unexpected error occurred. Please quote the correlation id.", cid))
        { StatusCode = StatusCodes.Status500InternalServerError };
        context.ExceptionHandled = true;
    }
}
