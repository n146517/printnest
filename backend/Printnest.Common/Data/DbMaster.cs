using Npgsql;
using Printnest.Common.Logging;

namespace Printnest.Common.Data;

/// <summary>Owns one PostgreSQL connection (drawn from Npgsql's pool) for a data-access operation: Connect / Disconnect / CheckError.</summary>
public sealed class DbMaster
{
    private readonly string _connectionString;
    public DbMaster(string connectionString) => _connectionString = connectionString;
    public NpgsqlConnection? Connection { get; private set; }

    public void Connect()
    {
        if (Connection is { State: System.Data.ConnectionState.Open }) return;
        Connection = new NpgsqlConnection(_connectionString);
        Connection.Open();
    }

    public void Disconnect()
    {
        try { Connection?.Dispose(); }
        finally { Connection = null; }
    }

    public void CheckError(Exception ex)
    {
        LogWriter.WriteLog(new LogDTO
        {
            FunctionName = nameof(CheckError), ClassName = nameof(DbMaster), LogStringLevel = LoggingLevel.Exceptional,
            ExceptionString = ex.Message, StackTrace = ex.StackTrace, Message = "Database error"
        });
        try { Connection?.Dispose(); } catch { /* ignore */ }
        Connection = null;
    }
}
