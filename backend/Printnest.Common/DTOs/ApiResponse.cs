using Newtonsoft.Json.Linq;

namespace Printnest.Common.DTOs;

/// <summary>Consistent API response envelope used by all controllers.</summary>
public class ApiResponse
{
    public bool IsSuccess { get; set; }
    public int ResultCode { get; set; }
    public string? ResultCodeDescription { get; set; }
    public string? CorrelationId { get; set; }
    public object? Data { get; set; }

    public static ApiResponse Ok(object? data = null, string? correlationId = null) => new()
    {
        IsSuccess = true, ResultCode = (int)ResultCodes.SUCCESS, ResultCodeDescription = ResultCodes.SUCCESS.GetDisplayName(),
        CorrelationId = correlationId, Data = data
    };

    public static ApiResponse Fail(ResultCodes code, string? message = null, string? correlationId = null) => new()
    {
        IsSuccess = false, ResultCode = (int)code, ResultCodeDescription = message ?? code.GetDisplayName(), CorrelationId = correlationId
    };
}

/// <summary>Shape of the JSON envelope returned by every database function.</summary>
public class DbResult
{
    public int result_code { get; set; }
    public string? message { get; set; }
    public JToken? data { get; set; }

    public static DbResult Fail(ResultCodes code, string message) => new() { result_code = (int)code, message = message };
    public static DbResult Ok(JToken? data = null) => new() { result_code = 0, message = "Success", data = data };
    public bool IsSuccess => result_code == 0;
}
