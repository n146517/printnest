using System.Text.RegularExpressions;
using Printnest.Common;
using Printnest.Common.Caching;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Admin operations: dashboard, categories, products, customers, orders, content.</summary>
public class AdminBL
{
    private static AdminDA Da() => (AdminDA)GetDBObject(DAType.Admin)!;
    private static DbResult V(string m) => DbResult.Fail(ResultCodes.VALIDATION_ERROR, m);
    private static readonly string[] Statuses = { "Pending", "Confirmed", "Processing", "Printing", "Ready for Dispatch", "Shipped", "Delivered", "Cancelled" };
    private static readonly string[] PayStatuses = { "Pending", "Paid", "Failed", "Refunded" };

    private static DbResult Run(Func<AdminDA, DbResult> f)
    {
        AdminDA? da = null;
        try { da = Da(); return f(da); }
        finally { ReleaseDBObject(da); }
    }

    /// <summary>Runs a write and, when it succeeds, clears the public catalog cache so customers see the change immediately.</summary>
    private static DbResult Write(Func<AdminDA, DbResult> f) { var r = Run(f); if (r.IsSuccess) AppCache.Invalidate(); return r; }

    public DbResult Dashboard(long a) => AppCache.GetOrLoad("admin:dashboard", TimeSpan.FromSeconds(30), () => Run(d => d.Dashboard(a)), versioned: false);

    // ---- categories ----
    public DbResult CategoryList(long a) => Run(d => d.CategoryList(a));
    public DbResult CategorySave(long a, CategoryVO vo)
    {
        if (!Validate.Len(vo.Name, 2, 120)) return V("Category name must be 2-120 characters.");
        if (vo.Description is { Length: > 2000 }) return V("Description is too long.");
        return Write(d => d.CategorySave(a, vo));
    }
    public DbResult CategoryDelete(long a, long id) => Write(d => d.CategoryDelete(a, id));

    // ---- products ----
    public DbResult ProductList(long a, string? q, long? cat, int? page, int? size) => Run(d => d.ProductList(a, q, cat, page, size));
    public DbResult ProductGet(long a, long id) => Run(d => d.ProductGet(a, id));
    public DbResult ProductDelete(long a, long id) => Write(d => d.ProductDelete(a, id));
    public DbResult ProductQuick(long a, ProductQuickVO vo)
    {
        if (vo.BasePrice is < 0) return V("Price cannot be negative.");
        return Write(d => d.ProductQuick(a, vo));
    }
    public DbResult ProductSave(long a, ProductSaveVO vo)
    {
        if (!Validate.Len(vo.Name, 2, 160)) return V("Product name must be 2-160 characters.");
        if (vo.CategoryId <= 0) return V("Select a category.");
        if (vo.BasePrice < 0 || vo.BasePrice > 10_000_000) return V("Enter a valid base price.");
        if (vo.ComparePrice is < 0) return V("MRP cannot be negative.");
        if (vo.MinQuantity is < 1 || vo.QuantityStep is < 1) return V("Minimum quantity and step must be at least 1.");
        if (vo.ShortDescription is { Length: > 300 }) return V("Short description can be at most 300 characters.");
        if (vo.Images?.Any(i => string.IsNullOrWhiteSpace(i.ImageUrl) || i.ImageUrl!.Length > 400) == true) return V("Invalid image.");
        if (vo.PriceTiers != null)
        {
            if (vo.PriceTiers.Any(t => t.MinQty < 1 || t.UnitPrice < 0)) return V("Invalid quantity price tier.");
            if (vo.PriceTiers.Select(t => t.MinQty).Distinct().Count() != vo.PriceTiers.Count) return V("Duplicate quantity in price tiers.");
        }
        if (vo.Options != null)
        {
            var codes = new HashSet<string>();
            foreach (var o in vo.Options)
            {
                if (o.Code is null || !Regex.IsMatch(o.Code, "^[a-z][a-z0-9_]{1,29}$")) return V("Option code must be lowercase letters, digits or underscore.");
                if (!codes.Add(o.Code)) return V($"Duplicate option '{o.Code}'.");
                if (!Validate.Len(o.Name, 2, 80)) return V("Option name must be 2-80 characters.");
                if (o.InputType is not ("select" or "file" or "text" or "matrix")) return V("Option type must be select, file, text or matrix.");
                if (o.InputType == "matrix" && (o.Groups is null || o.Groups.Count == 0 || o.Groups.Any(g => string.IsNullOrWhiteSpace(g)))) return V($"Add at least one group (for example Men, Women) for option '{o.Name}'.");
                if (o.InputType is "select" or "matrix")
                {
                    if (o.Values is null || o.Values.Count == 0) return V($"Add at least one value for option '{o.Name}'.");
                    foreach (var v in o.Values)
                    {
                        if (!Validate.Len(v.Label, 1, 120)) return V($"Enter a label for every value of '{o.Name}'.");
                        if (v.PriceMode is not (null or "per_unit" or "flat")) return V("Price mode must be per_unit or flat.");
                        if (!string.IsNullOrEmpty(v.ColorHex) && !Regex.IsMatch(v.ColorHex, "^#[0-9a-fA-F]{6}$")) return V("Colour must be a hex value like #1e3a8a.");
                        if (v.ImageUrl is { Length: > 400 }) return V("Image URL is too long.");
                    }
                }
                else { o.Values = null; o.Groups = null; }
            }
        }
        return Write(d => d.ProductSave(a, vo));
    }

    // ---- customers ----
    public DbResult CustomerList(long a, string? q, int? page, int? size) => Run(d => d.CustomerList(a, q, page, size));
    public DbResult CustomerGet(long a, long id) => Run(d => d.CustomerGet(a, id));
    public DbResult CustomerStatus(long a, long id, bool active) => Run(d => d.CustomerStatus(a, id, active));

    // ---- orders ----
    public DbResult OrderList(long a, string? q, string? status, string? pay, string? from, string? to, int? page, int? size)
    {
        if (!string.IsNullOrEmpty(status) && !Statuses.Contains(status)) return V("Invalid status filter.");
        if (!string.IsNullOrEmpty(pay) && !PayStatuses.Contains(pay)) return V("Invalid payment status filter.");
        if ((!string.IsNullOrEmpty(from) && !DateOnly.TryParse(from, out _)) || (!string.IsNullOrEmpty(to) && !DateOnly.TryParse(to, out _))) return V("Invalid date filter.");
        return Run(d => d.OrderList(a, q, status, pay, from, to, page, size));
    }
    public DbResult OrderGet(long a, long id) => Run(d => d.OrderGet(a, id));
    public DbResult OrderStatus(long a, long id, OrderStatusVO vo)
    {
        if (vo.Status is null || !Statuses.Contains(vo.Status)) return V("Invalid status.");
        if (vo.Note is { Length: > 500 }) return V("Note is too long.");
        return Run(d => d.OrderStatus(a, id, vo));
    }
    public DbResult OrderPayment(long a, long id, PaymentStatusVO vo)
    {
        if (vo.PaymentStatus is null || !PayStatuses.Contains(vo.PaymentStatus)) return V("Invalid payment status.");
        if (vo.Reference is { Length: > 80 }) return V("Reference is too long.");
        return Run(d => d.OrderPayment(a, id, vo));
    }
    public DbResult OrderNote(long a, long id, OrderNoteVO vo)
    {
        if (!Validate.Len(vo.Note, 1, 1000)) return V("Enter a note (up to 1000 characters).");
        return Run(d => d.OrderNote(a, id, vo.Note!));
    }

    // ---- reviews ----
    public DbResult ReviewList(long a, string? q, string? status, int? page, int? size) => Run(d => d.ReviewList(a, q, status, page, size));
    public DbResult ReviewStatus(long a, long id, bool approved) => Write(d => d.ReviewStatus(a, id, approved));
    public DbResult ReviewDelete(long a, long id) => Write(d => d.ReviewDelete(a, id));

    // ---- coupons ----
    public DbResult CouponList(long a) => Run(d => d.CouponList(a));
    public DbResult CouponDelete(long a, long id) => Run(d => d.CouponDelete(a, id));
    public DbResult CouponSave(long a, CouponVO vo)
    {
        if (vo.Code is null || !Regex.IsMatch(vo.Code.Trim(), "^[A-Za-z0-9]{3,30}$")) return V("Coupon code must be 3-30 letters or digits.");
        if (vo.DiscountType is not ("percent" or "flat")) return V("Discount type must be percent or flat.");
        if (vo.DiscountValue <= 0 || (vo.DiscountType == "percent" && vo.DiscountValue > 100)) return V("Enter a valid discount value.");
        if (vo.MinOrder is < 0 || vo.MaxDiscount is < 0 || vo.UsageLimit is < 1) return V("Check the minimum order, maximum discount and usage limit.");
        if ((!string.IsNullOrEmpty(vo.StartsAt) && !DateTime.TryParse(vo.StartsAt, out _)) || (!string.IsNullOrEmpty(vo.EndsAt) && !DateTime.TryParse(vo.EndsAt, out _))) return V("Invalid date.");
        return Run(d => d.CouponSave(a, vo));
    }

    // ---- website content ----
    public DbResult BannerList(long a) => Run(d => d.BannerList(a));
    public DbResult BannerSave(long a, BannerVO vo)
    {
        if (!Validate.Len(vo.Title, 2, 160)) return V("Banner title must be 2-160 characters.");
        if (vo.Position is not (null or "hero" or "promo")) return V("Position must be hero or promo.");
        if (vo.Subtitle is { Length: > 300 } || vo.LinkUrl is { Length: > 300 } || vo.ImageUrl is { Length: > 400 }) return V("A banner field is too long.");
        if (vo.LinkUrl != null && vo.LinkUrl.Length > 0 && !(vo.LinkUrl.StartsWith('/') || vo.LinkUrl.StartsWith("https://") || vo.LinkUrl.StartsWith("http://"))) return V("Link must start with / or http(s)://");
        return Write(d => d.BannerSave(a, vo));
    }
    public DbResult BannerDelete(long a, long id) => Write(d => d.BannerDelete(a, id));
    public DbResult SettingsUpdate(long a, SettingsVO vo)
    {
        if (vo.Settings is null || vo.Settings.Count == 0) return V("No settings provided.");
        if (vo.Settings.Values.Any(v => v is { Length: > 2000 })) return V("A setting value is too long.");
        return Write(d => d.SettingsUpdate(a, vo));
    }
}
