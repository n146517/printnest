using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Customer orders: checkout, history, details, tracking.</summary>
public class OrderBL
{
    private static OrderDA Da() => (OrderDA)GetDBObject(DAType.Order)!;

    public DbResult Create(long u, CreateOrderVO vo)
    {
        var error = AccountBL.ValidateAddress(vo.ShippingAddress);
        if (error != null) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Delivery address: " + error);
        if (vo.BillingAddress != null)
        {
            error = AccountBL.ValidateAddress(vo.BillingAddress);
            if (error != null) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Billing address: " + error);
        }
        vo.PaymentMethod ??= "COD";
        if (vo.PaymentMethod is not ("COD" or "UPI" or "Bank Transfer")) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Invalid payment method.");
        if (vo.CustomerNote is { Length: > 1000 }) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Order note is too long.");
        OrderDA? da = null; try { da = Da(); return da.Create(u, vo); } finally { ReleaseDBObject(da); }
    }
    public DbResult List(long u, int? page, int? size) { OrderDA? da = null; try { da = Da(); return da.List(u, page, size); } finally { ReleaseDBObject(da); } }
    public DbResult Get(long u, long id) { OrderDA? da = null; try { da = Da(); return da.Get(u, id); } finally { ReleaseDBObject(da); } }
    public DbResult Track(long u, long id) { OrderDA? da = null; try { da = Da(); return da.Track(u, id); } finally { ReleaseDBObject(da); } }
}
