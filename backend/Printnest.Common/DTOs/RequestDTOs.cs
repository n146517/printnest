namespace Printnest.Common.DTOs;

// All request/response bodies use snake_case JSON (e.g. product_id). Property names here are PascalCase.

public class OtpRequestVO { public string? Identifier { get; set; } public string? UserType { get; set; } }
public class OtpVerifyVO { public string? Identifier { get; set; } public string? UserType { get; set; } public string? Otp { get; set; } }

public class SizeQtyVO { public string? Group { get; set; } public long ValueId { get; set; } public int Qty { get; set; } }
public class SelectionVO { public long OptionId { get; set; } public long? ValueId { get; set; } public string? Text { get; set; } public long? FileId { get; set; } public List<SizeQtyVO>? Quantities { get; set; } }
public class QuoteVO { public long ProductId { get; set; } public int Quantity { get; set; } public List<SelectionVO>? Selections { get; set; } }
public class ProductQueryVO
{
    public long? CategoryId { get; set; } public string? CategorySlug { get; set; } public string? Q { get; set; }
    public string? Sort { get; set; } public int? Page { get; set; } public int? PageSize { get; set; }
}

public class ProfileVO { public string? FullName { get; set; } public string? Email { get; set; } public string? Mobile { get; set; } }
public class AddressVO
{
    public long? AddressId { get; set; } public string? Label { get; set; } public string? FullName { get; set; } public string? Mobile { get; set; }
    public string? Line1 { get; set; } public string? Line2 { get; set; } public string? City { get; set; } public string? State { get; set; }
    public string? Pincode { get; set; } public bool? IsDefault { get; set; }
}

public class CartUpdateVO { public long CartItemId { get; set; } public int Quantity { get; set; } }
public class CreateOrderVO
{
    public AddressVO? ShippingAddress { get; set; } public AddressVO? BillingAddress { get; set; }
    public string? PaymentMethod { get; set; } public string? CustomerNote { get; set; }
}

// ---- admin ----
public class CategoryVO
{
    public long? CategoryId { get; set; } public string? Name { get; set; } public string? Description { get; set; }
    public string? ImageUrl { get; set; } public int? SortOrder { get; set; } public bool? IsActive { get; set; } public bool? ShowInMenu { get; set; }
}
public class ImageVO { public string? ImageUrl { get; set; } public bool? IsPrimary { get; set; } }
public class PriceTierVO { public int MinQty { get; set; } public decimal UnitPrice { get; set; } }
public class OptionValueVO
{
    public long? ValueId { get; set; } public string? Label { get; set; } public decimal PriceAdjust { get; set; }
    public string? PriceMode { get; set; } public bool? IsDefault { get; set; } public bool? IsActive { get; set; }
    public string? ColorHex { get; set; } public string? ImageUrl { get; set; }
}
public class OptionVO
{
    public string? Code { get; set; } public string? Name { get; set; } public string? InputType { get; set; }
    public bool? IsRequired { get; set; } public List<string>? Groups { get; set; } public List<OptionValueVO>? Values { get; set; }
}
public class ProductSaveVO
{
    public long? ProductId { get; set; } public long CategoryId { get; set; } public string? Name { get; set; }
    public string? ShortDescription { get; set; } public string? Description { get; set; } public decimal BasePrice { get; set; } public decimal? ComparePrice { get; set; }
    public int? MinQuantity { get; set; } public int? QuantityStep { get; set; } public string? UnitLabel { get; set; }
    public bool? IsAvailable { get; set; } public bool? IsFeatured { get; set; }
    public List<ImageVO>? Images { get; set; } public List<PriceTierVO>? PriceTiers { get; set; } public List<OptionVO>? Options { get; set; }
}
public class CartQuoteVO { public List<QuoteVO>? Items { get; set; } }
public class ProductQuickVO { public long ProductId { get; set; } public decimal? BasePrice { get; set; } public decimal? ComparePrice { get; set; } public bool? IsFeatured { get; set; } public bool? IsAvailable { get; set; } }
public class BannerVO
{
    public long? BannerId { get; set; } public string? Title { get; set; } public string? Subtitle { get; set; } public string? ImageUrl { get; set; }
    public string? LinkUrl { get; set; } public string? ButtonText { get; set; } public string? Position { get; set; }
    public int? SortOrder { get; set; } public bool? IsActive { get; set; }
}
public class OrderStatusVO { public string? Status { get; set; } public string? Note { get; set; } }
public class PaymentStatusVO { public string? PaymentStatus { get; set; } public string? Reference { get; set; } }
public class OrderNoteVO { public string? Note { get; set; } }
public class CustomerStatusVO { public bool IsActive { get; set; } }
public class SettingsVO { public Dictionary<string, string>? Settings { get; set; } }

// ---- reviews & coupons ----
public class ReviewVO { public long ProductId { get; set; } public int Rating { get; set; } public string? Comment { get; set; } public string? ImageUrl { get; set; } }
public class CouponApplyVO { public string? Code { get; set; } }
public class ReviewStatusVO { public bool IsApproved { get; set; } }
public class CouponVO
{
    public long? CouponId { get; set; } public string? Code { get; set; } public string? Description { get; set; } public string? DiscountType { get; set; }
    public decimal DiscountValue { get; set; } public decimal? MinOrder { get; set; } public decimal? MaxDiscount { get; set; } public bool? FirstOrderOnly { get; set; }
    public string? StartsAt { get; set; } public string? EndsAt { get; set; } public int? UsageLimit { get; set; } public bool? IsActive { get; set; }
}
public class CreatePaymentVO { public long OrderId { get; set; } }
public class VerifyPaymentVO { public string? RazorpayOrderId { get; set; } public string? RazorpayPaymentId { get; set; } public string? RazorpaySignature { get; set; } }
public class PaymentFailedVO { public string? RazorpayOrderId { get; set; } }
