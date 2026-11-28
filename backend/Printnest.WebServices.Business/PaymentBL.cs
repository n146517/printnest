using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using Newtonsoft.Json.Linq;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;
namespace Printnest.WebServices.Business;

/// <summary>Razorpay online payments: create gateway order, verify the checkout signature, process the webhook.</summary>
public class PaymentBL
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };
    private static PaymentDA Da() => (PaymentDA)GetDBObject(DAType.Payment)!;

    public DbResult Config() => DbResult.Ok(new JObject { ["enabled"] = AppConfig.OnlinePaymentEnabled, ["key_id"] = AppConfig.OnlinePaymentEnabled ? AppConfig.RazorpayKeyId : null });

    /// <summary>Creates (or re-creates, for a retry) the Razorpay order for an unpaid Online order owned by the user.</summary>
    public DbResult CreateGatewayOrder(long userId, long orderId)
    {
        if (!AppConfig.OnlinePaymentEnabled) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Online payment is not available right now.");
        PaymentDA? da = null;
        try
        {
            da = Da();
            var prep = da.Prepare(userId, orderId);
            if (!prep.IsSuccess) return prep;
            var d = (JObject)prep.data!;
            var amountPaise = (long)Math.Round(d["amount"]!.Value<decimal>() * 100m, MidpointRounding.AwayFromZero);
            var body = new JObject { ["amount"] = amountPaise, ["currency"] = "INR", ["receipt"] = d["order_number"]!.Value<string>(), ["notes"] = new JObject { ["order_id"] = orderId.ToString() } };
            using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.razorpay.com/v1/orders") { Content = new StringContent(body.ToString(), Encoding.UTF8, "application/json") };
            req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes($"{AppConfig.RazorpayKeyId}:{AppConfig.RazorpayKeySecret}")));
            using var res = Http.Send(req);
            var text = new StreamReader(res.Content.ReadAsStream()).ReadToEnd();
            if (!res.IsSuccessStatusCode)
            {
                LogWriter.WriteLog(new LogDTO { FunctionName = nameof(CreateGatewayOrder), ClassName = nameof(PaymentBL), LogStringLevel = LoggingLevel.Exceptional, ExceptionString = $"Razorpay {(int)res.StatusCode}: {text}", Message = "Gateway order creation failed" });
                return DbResult.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "Could not start the payment. Please try again.");
            }
            var gid = JObject.Parse(text)["id"]?.Value<string>();
            if (string.IsNullOrEmpty(gid)) return DbResult.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "Could not start the payment. Please try again.");
            var att = da.Attach(userId, orderId, gid);
            if (!att.IsSuccess) return att;
            return DbResult.Ok(new JObject
            {
                ["key_id"] = AppConfig.RazorpayKeyId, ["gateway_order_id"] = gid, ["amount"] = amountPaise, ["currency"] = "INR",
                ["order_id"] = orderId, ["order_number"] = d["order_number"], ["name"] = d["name"], ["email"] = d["email"], ["mobile"] = d["mobile"]
            });
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            LogWriter.WriteLog(new LogDTO { FunctionName = nameof(CreateGatewayOrder), ClassName = nameof(PaymentBL), LogStringLevel = LoggingLevel.Exceptional, ExceptionString = ex.Message, Message = "Gateway unreachable" });
            return DbResult.Fail(ResultCodes.INTERNAL_SERVER_ERROR, "Payment service is not reachable. Please try again.");
        }
        finally { ReleaseDBObject(da); }
    }

    /// <summary>Checks the signature Razorpay Checkout returned (HMAC-SHA256 of "order_id|payment_id" with the key secret) and marks the order paid.</summary>
    public DbResult Verify(long userId, VerifyPaymentVO vo)
    {
        if (!AppConfig.OnlinePaymentEnabled) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Online payment is not available right now.");
        if (string.IsNullOrWhiteSpace(vo.RazorpayOrderId) || string.IsNullOrWhiteSpace(vo.RazorpayPaymentId) || string.IsNullOrWhiteSpace(vo.RazorpaySignature))
            return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Invalid payment details.");
        if (!SignatureOk($"{vo.RazorpayOrderId}|{vo.RazorpayPaymentId}", vo.RazorpaySignature, AppConfig.RazorpayKeySecret))
            return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Payment verification failed. If money was deducted it will be refunded automatically.");
        PaymentDA? da = null;
        try { da = Da(); return da.MarkPaid(userId, vo.RazorpayOrderId, vo.RazorpayPaymentId); }
        finally { ReleaseDBObject(da); }
    }

    public DbResult Failed(long userId, string? gatewayOrderId)
    {
        if (string.IsNullOrWhiteSpace(gatewayOrderId)) return DbResult.Ok();
        PaymentDA? da = null;
        try { da = Da(); return da.Failed(userId, gatewayOrderId); }
        finally { ReleaseDBObject(da); }
    }

    /// <summary>Razorpay webhook: the signature is HMAC-SHA256 of the raw body with the webhook secret. Handles payment.captured / order.paid.</summary>
    public bool Webhook(string rawBody, string? signature)
    {
        if (string.IsNullOrEmpty(AppConfig.RazorpayWebhookSecret) || string.IsNullOrEmpty(signature)) return false;
        if (!SignatureOk(rawBody, signature, AppConfig.RazorpayWebhookSecret)) return false;
        var evt = JObject.Parse(rawBody);
        var type = evt["event"]?.Value<string>();
        if (type is not ("payment.captured" or "order.paid")) return true;
        var pay = evt["payload"]?["payment"]?["entity"];
        var orderId = pay?["order_id"]?.Value<string>(); var payId = pay?["id"]?.Value<string>();
        if (string.IsNullOrEmpty(orderId) || string.IsNullOrEmpty(payId)) return true;
        PaymentDA? da = null;
        try { da = Da(); da.MarkPaid(0, orderId, payId); return true; }
        finally { ReleaseDBObject(da); }
    }

    internal static bool SignatureOk(string message, string signatureHex, string secret)
    {
        using var h = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var expected = Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes(message))).ToLowerInvariant();
        return CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(expected), Encoding.ASCII.GetBytes(signatureHex.Trim().ToLowerInvariant()));
    }
}