using System.Net;
using System.Net.Mail;
using Printnest.Common;

namespace Printnest.WebServices.Business;

/// <summary>Delivers OTPs by email (SMTP) or SMS (configurable HTTP gateway). Never logs the OTP.</summary>
public static class OtpSender
{
    public static void Send(string identifier, string otp)
    {
        var message = $"{otp} is your Printnest.in login OTP. It is valid for {AppConfig.OtpTtlSeconds / 60} minutes. Do not share it with anyone.";
        if (Validate.IsEmail(identifier)) SendEmail(identifier, message);
        else SendSms(identifier, otp, message);
    }

    private static void SendEmail(string to, string message)
    {
        if (string.IsNullOrWhiteSpace(AppConfig.SmtpHost)) throw new InvalidOperationException("SMTP is not configured (Smtp:Host).");
        using var client = new SmtpClient(AppConfig.SmtpHost, AppConfig.SmtpPort) { EnableSsl = true };
        if (!string.IsNullOrWhiteSpace(AppConfig.SmtpUser)) client.Credentials = new NetworkCredential(AppConfig.SmtpUser, AppConfig.SmtpPassword);
        client.Send(new MailMessage(AppConfig.SmtpFrom, to, "Your Printnest.in login OTP", message));
    }

    /// <summary>Sms:Url placeholders: {mobile} (10 digits), {otp} (6 digits, for OTP routes such as Fast2SMS / MSG91), {message} (full text).</summary>
    private static void SendSms(string mobile, string otp, string message)
    {
        if (string.IsNullOrWhiteSpace(AppConfig.SmsUrl)) throw new InvalidOperationException("SMS gateway is not configured (Sms:Url).");
        var url = AppConfig.SmsUrl.Replace("{mobile}", Uri.EscapeDataString(mobile)).Replace("{otp}", otp).Replace("{message}", Uri.EscapeDataString(message));
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
        using var req = new HttpRequestMessage(HttpMethod.Get, url);
        if (!string.IsNullOrWhiteSpace(AppConfig.SmsAuthHeader)) req.Headers.TryAddWithoutValidation("Authorization", AppConfig.SmsAuthHeader);
        http.Send(req).EnsureSuccessStatusCode();
    }
}
