using Printnest.Common.Data;
using Printnest.Common.DTOs;
namespace Printnest.WebServices.DataAccess;
/// <summary>Data access for online payments. The gateway calls live in PaymentBL; the database only records state.</summary>
public class PaymentDA : DBBase
{
    public PaymentDA(string connectionString = "") : base(connectionString) { }
    public DbResult Prepare(long userId, long orderId) => DAHelper.Execute(DbMaster, "pn.fn_payment_prepare", userId, new { order_id = orderId });
    public DbResult Attach(long userId, long orderId, string gatewayOrderId) => DAHelper.Execute(DbMaster, "pn.fn_payment_attach", userId, new { order_id = orderId, gateway_order_id = gatewayOrderId });
    public DbResult MarkPaid(long userId, string gatewayOrderId, string gatewayPaymentId) => DAHelper.Execute(DbMaster, "pn.fn_payment_mark_paid", userId, new { gateway_order_id = gatewayOrderId, gateway_payment_id = gatewayPaymentId });
    public DbResult Failed(long userId, string gatewayOrderId) => DAHelper.Execute(DbMaster, "pn.fn_payment_failed", userId, new { gateway_order_id = gatewayOrderId });
}