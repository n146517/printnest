using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for the public catalog (home, categories, products, price quote, public settings).</summary>
public class CatalogDA : DBBase
{
    public CatalogDA(string connectionString = "") : base(connectionString) { }
    public DbResult Home() => DAHelper.Execute(DbMaster, "pn.fn_catalog_home", 0, null);
    public DbResult Categories() => DAHelper.Execute(DbMaster, "pn.fn_categories_list", 0, null);
    public DbResult Products(ProductQueryVO q) => DAHelper.Execute(DbMaster, "pn.fn_products_list", 0, q);
    public DbResult Product(long? productId, string? slug) => DAHelper.Execute(DbMaster, "pn.fn_product_get", 0, new { product_id = productId, slug });
    public DbResult Quote(QuoteVO vo) => DAHelper.Execute(DbMaster, "pn.fn_price_quote", 0, vo);
    public DbResult CartQuote(CartQuoteVO vo) => DAHelper.Execute(DbMaster, "pn.fn_cart_quote", 0, vo);
    public DbResult Settings() => DAHelper.Execute(DbMaster, "pn.fn_settings_public", 0, null);
}
