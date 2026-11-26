using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;
using Npgsql;
using NpgsqlTypes;
using Printnest.Common.Data;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;

namespace Printnest.WebServices.DataAccess;

/// <summary>
/// Shared execution helper for DA classes: calls a PostgreSQL function pn.fn_xxx(p_user_id bigint, p_payload jsonb)
/// that returns a jsonb envelope, using parameterised commands only.
/// </summary>
public static class DAHelper
{
    public static readonly JsonSerializerSettings Json = new()
    {
        ContractResolver = new DefaultContractResolver { NamingStrategy = new SnakeCaseNamingStrategy() },
        NullValueHandling = NullValueHandling.Ignore,
        DateFormatString = "yyyy-MM-ddTHH:mm:ss.fffZ"
    };

    public static DbResult Execute(DbMaster db, string function, long userId, object? payload)
    {
        db.Connect();
        var payloadJson = payload is null ? "{}" : JsonConvert.SerializeObject(payload, Json);
        using var cmd = new NpgsqlCommand($"select {function}(@p0, @p1)", db.Connection);
        cmd.Parameters.Add(new NpgsqlParameter("p0", NpgsqlDbType.Bigint) { Value = userId });
        cmd.Parameters.Add(new NpgsqlParameter("p1", NpgsqlDbType.Jsonb) { Value = payloadJson });
        try
        {
            var output = Convert.ToString(cmd.ExecuteScalar());
            if (string.IsNullOrWhiteSpace(output))
                return new DbResult { result_code = (int)Printnest.Common.ResultCodes.DB_RESPONSE_NULL, message = "Empty DB response" };
            return JsonConvert.DeserializeObject<DbResult>(output)
                   ?? new DbResult { result_code = (int)Printnest.Common.ResultCodes.DB_RESPONSE_NULL, message = "Null envelope" };
        }
        catch (Exception ex)
        {
            db.CheckError(ex);
            LogWriter.WriteLog(new LogDTO
            {
                FunctionName = nameof(Execute), ClassName = nameof(DAHelper), LogStringLevel = LoggingLevel.Exceptional,
                ExceptionString = ex.Message, StackTrace = ex.StackTrace, Message = $"Function {function} failed"
            });
            throw;
        }
    }
}
