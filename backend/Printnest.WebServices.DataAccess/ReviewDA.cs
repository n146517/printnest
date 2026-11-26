using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for product reviews (public list, customer eligibility and submit).</summary>
public class ReviewDA : DBBase
{
    public ReviewDA(string connectionString = "") : base(connectionString) { }
    public DbResult List(long productId, int? page, int? pageSize) => DAHelper.Execute(DbMaster, "pn.fn_reviews_list", 0, new { product_id = productId, page, page_size = pageSize });
    public DbResult Eligibility(long userId, long productId) => DAHelper.Execute(DbMaster, "pn.fn_review_eligibility", userId, new { product_id = productId });
    public DbResult Save(long userId, ReviewVO vo) => DAHelper.Execute(DbMaster, "pn.fn_review_save", userId, vo);
}
