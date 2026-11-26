using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Shopping cart operations for the logged-in customer.</summary>
public class CartBL
{
    private static CartDA Da() => (CartDA)GetDBObject(DAType.Cart)!;

    public DbResult Get(long u) { CartDA? da = null; try { da = Da(); return da.Get(u); } finally { ReleaseDBObject(da); } }
    public DbResult Add(long u, QuoteVO vo)
    {
        if (vo.Quantity < 1 || vo.Quantity > 1_000_000) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a valid quantity.");
        CartDA? da = null; try { da = Da(); return da.Add(u, vo); } finally { ReleaseDBObject(da); }
    }
    public DbResult Update(long u, CartUpdateVO vo)
    {
        if (vo.Quantity < 1 || vo.Quantity > 1_000_000) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a valid quantity.");
        CartDA? da = null; try { da = Da(); return da.Update(u, vo); } finally { ReleaseDBObject(da); }
    }
    public DbResult Remove(long u, long id) { CartDA? da = null; try { da = Da(); return da.Remove(u, id); } finally { ReleaseDBObject(da); } }
    public DbResult ApplyCoupon(long u, string? code)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length > 30) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a coupon code.");
        CartDA? da = null; try { da = Da(); return da.ApplyCoupon(u, code.Trim()); } finally { ReleaseDBObject(da); }
    }
    public DbResult RemoveCoupon(long u) { CartDA? da = null; try { da = Da(); return da.RemoveCoupon(u); } finally { ReleaseDBObject(da); } }
    public DbResult Clear(long u) { CartDA? da = null; try { da = Da(); return da.Clear(u); } finally { ReleaseDBObject(da); } }
}
