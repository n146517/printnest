using Printnest.Common;
using Printnest.Common.Caching;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Product reviews: public list, eligibility and submission by customers who received the product.</summary>
public class ReviewBL
{
    private static ReviewDA Da() => (ReviewDA)GetDBObject(DAType.Review)!;
    public DbResult List(long productId, int? page, int? size) =>
        AppCache.GetOrLoad($"reviews:{productId}|{page}|{size}", TimeSpan.FromMinutes(2), () => { ReviewDA? da = null; try { da = Da(); return da.List(productId, page, size); } finally { ReleaseDBObject(da); } });
    public DbResult Eligibility(long userId, long productId) { ReviewDA? da = null; try { da = Da(); return da.Eligibility(userId, productId); } finally { ReleaseDBObject(da); } }
    public DbResult Save(long userId, ReviewVO vo)
    {
        if (vo.Rating is < 1 or > 5) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Choose a rating from 1 to 5 stars.");
        if (vo.Comment is { Length: > 1000 }) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Review is too long (max 1000 characters).");
        if (vo.ImageUrl != null && !vo.ImageUrl.StartsWith("/media/")) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Invalid review image.");
        ReviewDA? da = null;
        try { da = Da(); var r = da.Save(userId, vo); if (r.IsSuccess) AppCache.Invalidate(); return r; }   // ratings show on product cards
        finally { ReleaseDBObject(da); }
    }
}
