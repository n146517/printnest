using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Public catalog: home, categories, products, price quote.</summary>
public class CatalogBL
{
    private static CatalogDA Da() => (CatalogDA)GetDBObject(DAType.Catalog)!;

    public DbResult Home() { CatalogDA? da = null; try { da = Da(); return da.Home(); } finally { ReleaseDBObject(da); } }
    public DbResult Categories() { CatalogDA? da = null; try { da = Da(); return da.Categories(); } finally { ReleaseDBObject(da); } }
    public DbResult Settings() { CatalogDA? da = null; try { da = Da(); return da.Settings(); } finally { ReleaseDBObject(da); } }
    public DbResult Products(ProductQueryVO q)
    {
        if (q.Q is { Length: > 100 }) q.Q = q.Q[..100];
        CatalogDA? da = null; try { da = Da(); return da.Products(q); } finally { ReleaseDBObject(da); }
    }
    public DbResult Product(long? id, string? slug) { CatalogDA? da = null; try { da = Da(); return da.Product(id, slug); } finally { ReleaseDBObject(da); } }
    public DbResult CartQuote(CartQuoteVO vo)
    {
        if (vo.Items is null || vo.Items.Count > 50 || vo.Items.Any(i => i.Quantity < 1 || i.Quantity > 1_000_000)) return DbResult.Fail(Printnest.Common.ResultCodes.VALIDATION_ERROR, "Invalid cart.");
        CatalogDA? da = null; try { da = Da(); return da.CartQuote(vo); } finally { ReleaseDBObject(da); }
    }
    public DbResult Quote(QuoteVO vo) { CatalogDA? da = null; try { da = Da(); return da.Quote(vo); } finally { ReleaseDBObject(da); } }
}
