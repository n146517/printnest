using Printnest.Common.Caching;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Public catalog: home, categories, products, price quote.</summary>
public class CatalogBL
{
    private static CatalogDA Da() => (CatalogDA)GetDBObject(DAType.Catalog)!;

    // Public, user-independent reads are cached (Redis when configured). Admin edits call AppCache.Invalidate().
    private static readonly TimeSpan Short = TimeSpan.FromSeconds(60), Medium = TimeSpan.FromMinutes(5), Long = TimeSpan.FromMinutes(30);
    public DbResult Home() => AppCache.GetOrLoad("home", Medium, () => { CatalogDA? da = null; try { da = Da(); return da.Home(); } finally { ReleaseDBObject(da); } });
    public DbResult Categories() => AppCache.GetOrLoad("categories", Long, () => { CatalogDA? da = null; try { da = Da(); return da.Categories(); } finally { ReleaseDBObject(da); } });
    public DbResult Settings() => AppCache.GetOrLoad("settings", Long, () => { CatalogDA? da = null; try { da = Da(); return da.Settings(); } finally { ReleaseDBObject(da); } });
    public DbResult Products(ProductQueryVO q)
    {
        if (q.Q is { Length: > 100 }) q.Q = q.Q[..100];
        var key = "products:" + $"{q.CategoryId}|{q.CategorySlug}|{q.Q?.Trim().ToLowerInvariant()}|{q.Sort}|{q.Page}|{q.PageSize}";
        return AppCache.GetOrLoad(key, Short, () => { CatalogDA? da = null; try { da = Da(); return da.Products(q); } finally { ReleaseDBObject(da); } });
    }
    public DbResult Product(long? id, string? slug) =>
        AppCache.GetOrLoad($"product:{id}|{slug?.ToLowerInvariant()}", Medium, () => { CatalogDA? da = null; try { da = Da(); return da.Product(id, slug); } finally { ReleaseDBObject(da); } });    public DbResult CartQuote(CartQuoteVO vo)
    {
        if (vo.Items is null || vo.Items.Count > 50 || vo.Items.Any(i => i.Quantity < 1 || i.Quantity > 1_000_000)) return DbResult.Fail(Printnest.Common.ResultCodes.VALIDATION_ERROR, "Invalid cart.");
        return Quoted("cartquote:", vo, vo.Items.Any(i => i.Selections?.Any(s => s.FileId != null) == true), () => { CatalogDA? da = null; try { da = Da(); return da.CartQuote(vo); } finally { ReleaseDBObject(da); } });
    }
    // A quote depends only on catalog data, so identical requests share one result. Requests with uploaded files are not cached.
    public DbResult Quote(QuoteVO vo) => Quoted("quote:", vo, vo.Selections?.Any(s => s.FileId != null) == true, () => { CatalogDA? da = null; try { da = Da(); return da.Quote(vo); } finally { ReleaseDBObject(da); } });
    private static DbResult Quoted(string prefix, object vo, bool skip, Func<DbResult> load) =>
        skip ? load() : AppCache.GetOrLoad(prefix + Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(Newtonsoft.Json.JsonConvert.SerializeObject(vo)))), Short, load);
}
