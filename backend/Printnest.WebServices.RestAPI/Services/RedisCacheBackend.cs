using Printnest.Common.Caching;
using StackExchange.Redis;
namespace Printnest.WebServices.RestAPI.Services;

/// <summary>
/// Redis storage for <see cref="AppCache"/>. Short timeouts and a circuit breaker: if Redis is unreachable the API keeps serving from PostgreSQL
/// (reads skip the cache for 15 seconds instead of waiting on a dead connection each time).
/// </summary>
public sealed class RedisCacheBackend : ICacheBackend
{
    private readonly Lazy<ConnectionMultiplexer> _conn;
    private DateTime _downUntil = DateTime.MinValue;
    public RedisCacheBackend(string connection)
    {
        var opt = ConfigurationOptions.Parse(connection);
        opt.AbortOnConnectFail = false; opt.ConnectTimeout = 2000; opt.SyncTimeout = 500; opt.AsyncTimeout = 500; opt.ConnectRetry = 2;
        _conn = new Lazy<ConnectionMultiplexer>(() => ConnectionMultiplexer.Connect(opt));
    }
    private IDatabase? Db()
    {
        if (DateTime.UtcNow < _downUntil) return null;
        try { var c = _conn.Value; if (c.IsConnected) return c.GetDatabase(); } catch { /* fall through */ }
        _downUntil = DateTime.UtcNow.AddSeconds(15); return null;
    }
    private T? Try<T>(Func<IDatabase, T> f)
    {
        var db = Db(); if (db is null) return default;
        try { return f(db); } catch (Exception ex) when (ex is RedisException or TimeoutException) { _downUntil = DateTime.UtcNow.AddSeconds(15); return default; }
    }
    public string? Get(string key) => Try(db => (string?)db.StringGet(key));
    public void Set(string key, string value, TimeSpan ttl) => Try(db => db.StringSet(key, value, ttl));
    public long HitWindow(string key, TimeSpan window) => Try(db => { var n = db.StringIncrement(key); if (n == 1) db.KeyExpire(key, window); return n; });
    public long Increment(string key) => Try(db => db.StringIncrement(key)) is var n && n != 0 ? n : throw new InvalidOperationException("Redis unavailable");
}