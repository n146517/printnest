using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for customer orders. Order creation is a single database function (one transaction).</summary>
public class OrderDA : DBBase
{
    public OrderDA(string connectionString = "") : base(connectionString) { }
    public DbResult Create(long userId, CreateOrderVO vo) => DAHelper.Execute(DbMaster, "pn.fn_order_create", userId, vo);
    public DbResult List(long userId, int? page, int? pageSize) => DAHelper.Execute(DbMaster, "pn.fn_order_list", userId, new { page, page_size = pageSize });
    public DbResult Get(long userId, long orderId) => DAHelper.Execute(DbMaster, "pn.fn_order_get", userId, new { order_id = orderId });
    public DbResult TrackPublic(string orderNumber, string contact) => DAHelper.Execute(DbMaster, "pn.fn_order_track_public", 0, new { order_number = orderNumber, contact });
    public DbResult Track(long userId, long orderId) => DAHelper.Execute(DbMaster, "pn.fn_order_track", userId, new { order_id = orderId });
}
