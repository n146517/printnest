using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for all admin operations.</summary>
public class AdminDA : DBBase
{
    public AdminDA(string connectionString = "") : base(connectionString) { }
    private DbResult X(string fn, long adminId, object? payload) => DAHelper.Execute(DbMaster, "pn." + fn, adminId, payload);

    public DbResult Dashboard(long a) => X("fn_admin_dashboard", a, null);

    public DbResult CategoryList(long a) => X("fn_admin_category_list", a, null);
    public DbResult CategorySave(long a, CategoryVO vo) => X("fn_admin_category_save", a, vo);
    public DbResult CategoryDelete(long a, long id) => X("fn_admin_category_delete", a, new { category_id = id });

    public DbResult ProductList(long a, string? q, long? categoryId, int? page, int? pageSize) => X("fn_admin_product_list", a, new { q, category_id = categoryId, page, page_size = pageSize });
    public DbResult ProductGet(long a, long id) => X("fn_product_get", a, new { product_id = id, admin = true });
    public DbResult ProductSave(long a, ProductSaveVO vo) => X("fn_admin_product_save", a, vo);
    public DbResult ProductDelete(long a, long id) => X("fn_admin_product_delete", a, new { product_id = id });
    public DbResult ProductQuick(long a, ProductQuickVO vo) => X("fn_admin_product_quick", a, vo);

    public DbResult CustomerList(long a, string? q, int? page, int? pageSize) => X("fn_admin_customer_list", a, new { q, page, page_size = pageSize });
    public DbResult CustomerGet(long a, long id) => X("fn_admin_customer_get", a, new { customer_id = id });
    public DbResult CustomerStatus(long a, long id, bool active) => X("fn_admin_customer_status", a, new { customer_id = id, is_active = active });

    public DbResult OrderList(long a, string? q, string? status, string? paymentStatus, string? from, string? to, int? page, int? pageSize) =>
        X("fn_admin_order_list", a, new { q, status, payment_status = paymentStatus, from_date = from, to_date = to, page, page_size = pageSize });
    public DbResult OrderGet(long a, long id) => X("fn_admin_order_get", a, new { order_id = id });
    public DbResult OrderStatus(long a, long id, OrderStatusVO vo) => X("fn_admin_order_status", a, new { order_id = id, status = vo.Status, note = vo.Note });
    public DbResult OrderPayment(long a, long id, PaymentStatusVO vo) => X("fn_admin_order_payment", a, new { order_id = id, payment_status = vo.PaymentStatus, reference = vo.Reference });
    public DbResult OrderNote(long a, long id, string note) => X("fn_admin_order_note", a, new { order_id = id, note });

    public DbResult ReviewList(long a, string? q, string? status, int? page, int? pageSize) => X("fn_admin_review_list", a, new { q, status, page, page_size = pageSize });
    public DbResult ReviewStatus(long a, long id, bool approved) => X("fn_admin_review_status", a, new { review_id = id, is_approved = approved });
    public DbResult ReviewDelete(long a, long id) => X("fn_admin_review_delete", a, new { review_id = id });
    public DbResult CouponList(long a) => X("fn_admin_coupon_list", a, null);
    public DbResult CouponSave(long a, CouponVO vo) => X("fn_admin_coupon_save", a, vo);
    public DbResult CouponDelete(long a, long id) => X("fn_admin_coupon_delete", a, new { coupon_id = id });

    public DbResult BannerList(long a) => X("fn_admin_banner_list", a, null);
    public DbResult BannerSave(long a, BannerVO vo) => X("fn_admin_banner_save", a, vo);
    public DbResult BannerDelete(long a, long id) => X("fn_admin_banner_delete", a, new { banner_id = id });
    public DbResult SettingsUpdate(long a, SettingsVO vo) => X("fn_admin_settings_update", a, vo);
}
