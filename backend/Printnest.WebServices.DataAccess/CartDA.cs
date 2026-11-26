using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for the shopping cart.</summary>
public class CartDA : DBBase
{
    public CartDA(string connectionString = "") : base(connectionString) { }
    public DbResult Get(long userId) => DAHelper.Execute(DbMaster, "pn.fn_cart_get", userId, null);
    public DbResult Add(long userId, QuoteVO vo) => DAHelper.Execute(DbMaster, "pn.fn_cart_add", userId, vo);
    public DbResult Update(long userId, CartUpdateVO vo) => DAHelper.Execute(DbMaster, "pn.fn_cart_update", userId, vo);
    public DbResult Remove(long userId, long cartItemId) => DAHelper.Execute(DbMaster, "pn.fn_cart_remove", userId, new { cart_item_id = cartItemId });
    public DbResult ApplyCoupon(long userId, string code) => DAHelper.Execute(DbMaster, "pn.fn_cart_apply_coupon", userId, new { code });
    public DbResult RemoveCoupon(long userId) => DAHelper.Execute(DbMaster, "pn.fn_cart_remove_coupon", userId, null);
    public DbResult Clear(long userId) => DAHelper.Execute(DbMaster, "pn.fn_cart_clear", userId, null);
}
