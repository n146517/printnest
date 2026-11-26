namespace Printnest.Common.Logging;

public enum LoggingLevel { Detail = 0, Info = 1, Warning = 2, Exceptional = 3 }

/// <summary>Structured log payload used across all layers. Never put OTPs, tokens or secrets in these fields.</summary>
public sealed class LogDTO
{
    public string? FunctionName { get; set; }
    public string? ClassName { get; set; }
    public string? Message { get; set; }
    public string? AdditionalInfo { get; set; }
    public LoggingLevel LogStringLevel { get; set; } = LoggingLevel.Detail;
    public string? ExceptionString { get; set; }
    public string? StackTrace { get; set; }
    public string? CorrelationId { get; set; }
}
