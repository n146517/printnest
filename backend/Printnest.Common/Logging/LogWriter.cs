namespace Printnest.Common.Logging;

/// <summary>Lightweight logger writing to console and a daily rolling file. Same call shape as the reference: LogWriter.WriteLog(new LogDTO {...}).</summary>
public static class LogWriter
{
    private static readonly object Gate = new();
    private static string _logDirectory = Path.Combine(AppContext.BaseDirectory, "logs");
    public static LoggingLevel MinimumLevel { get; set; } = LoggingLevel.Info;

    public static void Configure(string logDirectory, LoggingLevel minimumLevel)
    {
        _logDirectory = logDirectory;
        MinimumLevel = minimumLevel;
    }

    public static void WriteLog(LogDTO log)
    {
        if (log.LogStringLevel < MinimumLevel) return;
        var line = $"{DateTime.UtcNow:yyyy-MM-ddTHH:mm:ss.fffZ} [{log.LogStringLevel}] {log.ClassName}.{log.FunctionName} {log.AdditionalInfo} {log.Message}" +
                   (string.IsNullOrEmpty(log.CorrelationId) ? "" : $" cid={log.CorrelationId}") +
                   (string.IsNullOrEmpty(log.ExceptionString) ? "" : $" ex={log.ExceptionString}") +
                   (string.IsNullOrEmpty(log.StackTrace) ? "" : $" stack={log.StackTrace}");
        try
        {
            Console.WriteLine(line);
            lock (Gate)
            {
                Directory.CreateDirectory(_logDirectory);
                File.AppendAllText(Path.Combine(_logDirectory, $"printnest-{DateTime.UtcNow:yyyyMMdd}.log"), line + Environment.NewLine);
            }
        }
        catch { /* logging must never throw into business flow */ }
    }
}
