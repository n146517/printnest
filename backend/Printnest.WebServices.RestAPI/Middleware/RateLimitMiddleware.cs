using Printnest.Common.Caching;
using Printnest.Common.DTOs;
namespace Printnest.WebServices.RestAPI.Middleware;

/// <summary>
/// Per-IP request limits kept in the shared cache (Redis), so they hold across several API containers.
/// Fails open: if the store is unavailable the request goes through (the database still enforces OTP limits per number).
/// </summary>
public class RateLimitMiddleware
{
    private static readonly (string prefix, string name, int limit)[] Rules =
    {
        ("/api/auth/otp", "otp", 30),             // OTP request / resend / verify
        ("/api/catalog/pincode", "pin", 90),      // may call India Post on a miss
        ("/api/payments", "pay", 60),
        ("/api/track", "track", 20)               // order lookup by number + contact: slows guessing
    };
    private readonly RequestDelegate _next;
    public RateLimitMiddleware(RequestDelegate next) => _next = next;
    public async Task Invoke(HttpContext ctx)
    {
        var path = ctx.Request.Path.Value ?? "";
        foreach (var (prefix, name, limit) in Rules)
        {
            if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) continue;
            var ip = ctx.Connection.RemoteIpAddress?.ToString() ?? "anon";
            long n; try { n = AppCache.Backend.HitWindow($"pn:rl:{name}:{ip}", TimeSpan.FromMinutes(1)); } catch { n = 0; }
            if (n > limit)
            {
                ctx.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                ctx.Response.Headers["Retry-After"] = "60";
                await ctx.Response.WriteAsJsonAsync(ApiResponse.Fail(Printnest.Common.ResultCodes.VALIDATION_ERROR, "Too many requests. Please wait a minute and try again."));
                return;
            }
            break;
        }
        await _next(ctx);
    }
}