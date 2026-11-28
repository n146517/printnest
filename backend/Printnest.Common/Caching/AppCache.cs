using System.Collections.Concurrent;
using Newtonsoft.Json;
using Printnest.Common.DTOs;
namespace Printnest.Common.Caching;

/// <summary>Storage behind <see cref="AppCache"/>. Implemented in memory (default) and by Redis (when Redis:Connection is set).</summary>
public interface ICacheBackend
{
    string? Get(string key);
    void Set(string key, string value, TimeSpan ttl);
    long Increment(string key);
    /// <summary>Counts hits in a fixed window (used for rate limits). Returns the count including this hit, or 0 if the store is unavailable.</summary>
    long HitWindow(string key, TimeSpan window);
}

/// <summary>Single-process fallback used when Redis is not configured (local development).</summary>
public sealed class MemoryCacheBackend : ICacheBackend
{
    private readonly ConcurrentDictionary<string, (string value, DateTime expires)> _items = new();
    public string? Get(string key)
    {
        if (!_items.TryGetValue(key, out var e)) return null;
        if (e.expires > DateTime.UtcNow) return e.value;
        _items.TryRemove(key, out _); return null;
    }
    public void Set(string key, string value, TimeSpan ttl)
    {
        if (_items.Count > 5000) foreach (var k in _items.Where(x => x.Value.expires <= DateTime.UtcNow).Select(x => x.Key).ToList()) _items.TryRemove(k, out _);
        _items[key] = (value, DateTime.UtcNow + ttl);
    }
    public long HitWindow(string key, TimeSpan window)
    {
        lock (_items)
        {
            var n = (long.TryParse(Get(key), out var cur) ? cur : 0) + 1;
            if (n == 1) _items[key] = ("1", DateTime.UtcNow + window);
            else _items[key] = (n.ToString(), _items.TryGetValue(key, out var e) ? e.expires : DateTime.UtcNow + window);
            return n;
        }
    }
    public long Increment(string key)
    {
        lock (_items)
        {
            var n = (long.TryParse(Get(key), out var cur) ? cur : 0) + 1;
            _items[key] = (n.ToString(), DateTime.MaxValue); return n;
        }
    }
}

/// <summary>
/// Read-through cache for public, user-independent data (catalog, settings, pincodes). Only successful results are cached.
/// Every key carries a version number; <see cref="Invalidate"/> bumps it, so all catalog entries expire at once (used after admin edits).
/// A cache failure never breaks a request: the database is queried instead.
/// </summary>
public static class AppCache
{
    private const string VersionKey = "pn:catalog:version";
    private static long _localVersion; private static DateTime _versionAt = DateTime.MinValue;
    public static ICacheBackend Backend { get; set; } = new MemoryCacheBackend();

    private static long Version()
    {
        if (DateTime.UtcNow - _versionAt < TimeSpan.FromSeconds(2)) return _localVersion;
        try { _localVersion = long.TryParse(Backend.Get(VersionKey), out var v) ? v : 0; } catch { /* keep last known */ }
        _versionAt = DateTime.UtcNow; return _localVersion;
    }

    /// <summary>Returns the cached result for <paramref name="key"/> or runs <paramref name="load"/> and stores a successful result.</summary>
    public static DbResult GetOrLoad(string key, TimeSpan ttl, Func<DbResult> load, bool versioned = true)
    {
        var full = versioned ? $"pn:v{Version()}:{key}" : "pn:" + key;
        try
        {
            var hit = Backend.Get(full);
            if (hit != null) { var r = JsonConvert.DeserializeObject<DbResult>(hit); if (r != null) return r; }
        }
        catch { /* treat as a miss */ }
        var res = load();
        if (res.IsSuccess)
        {
            try { Backend.Set(full, JsonConvert.SerializeObject(res), ttl); } catch { /* serve without caching */ }
        }
        return res;
    }

    /// <summary>Drops all versioned catalog entries (call after anything the public site shows has changed).</summary>
    public static void Invalidate()
    {
        try { _localVersion = Backend.Increment(VersionKey); _versionAt = DateTime.UtcNow; } catch { /* entries expire by TTL */ }
    }
}