using Newtonsoft.Json.Linq;
using Printnest.Common;
using Printnest.Common.Caching;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;
namespace Printnest.WebServices.Business;

/// <summary>
/// Indian pincode lookup for the address form. Fast path first: Redis/memory cache -> pn.pincodes table -> India Post API.
/// A pincode fetched from India Post is saved to the table, so it is never fetched twice (and keeps working if India Post is down).
/// </summary>
public class PincodeBL
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(8) };

    public DbResult Lookup(string? pin)
    {
        pin = pin?.Trim();
        if (!Validate.IsPincode(pin)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a valid 6-digit pincode.");
        return AppCache.GetOrLoad("pincode:" + pin, TimeSpan.FromDays(30), () => FromDatabaseOrIndiaPost(pin!), versioned: false);
    }

    private static DbResult FromDatabaseOrIndiaPost(string pin)
    {
        PincodeDA? da = null;
        try
        {
            da = (PincodeDA)GetDBObject(DAType.Pincode)!;
            var stored = da.Get(pin);
            if (stored.IsSuccess) return stored;
            var fetched = FromIndiaPost(pin);
            if (fetched.IsSuccess)
            {
                try { da.Save(fetched.data!); }
                catch (Exception ex) { LogWriter.WriteLog(new LogDTO { FunctionName = nameof(Lookup), ClassName = nameof(PincodeBL), LogStringLevel = LoggingLevel.Exceptional, ExceptionString = ex.Message, Message = "Could not store pincode" }); }
            }
            return fetched;
        }
        finally { ReleaseDBObject(da); }
    }

    private static DbResult FromIndiaPost(string pin)
    {
        try
        {
            var text = Http.GetStringAsync("https://api.postalpincode.in/pincode/" + pin).GetAwaiter().GetResult();
            var first = JArray.Parse(text).FirstOrDefault() as JObject;
            var offices = first?["PostOffice"] as JArray;
            if (first?["Status"]?.Value<string>() != "Success" || offices is null || offices.Count == 0)
                return DbResult.Fail(ResultCodes.NOT_FOUND, "We could not find this pincode. Please check it.");
            static string S(JToken t, string k) => t[k]?.Value<string>()?.Trim() ?? "";
            return DbResult.Ok(new JObject
            {
                ["pincode"] = pin,
                ["state"] = S(offices[0], "State"),
                ["country"] = S(offices[0], "Country") is { Length: > 0 } c ? c : "India",
                ["cities"] = new JArray(offices.Select(o => S(o, "District")).Where(x => x.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase)),
                ["areas"] = new JArray(offices.Select(o => S(o, "Name")).Where(x => x.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x))
            });
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or Newtonsoft.Json.JsonException)
        {
            LogWriter.WriteLog(new LogDTO { FunctionName = nameof(Lookup), ClassName = nameof(PincodeBL), LogStringLevel = LoggingLevel.Exceptional, ExceptionString = ex.Message, Message = "Pincode lookup failed" });
            return DbResult.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "Pincode lookup is not available. Please enter city and state yourself.");
        }
    }
}