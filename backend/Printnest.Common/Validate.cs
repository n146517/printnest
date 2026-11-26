using System.Text.RegularExpressions;

namespace Printnest.Common;

/// <summary>Input validation helpers used by the Business layer (trust boundary).</summary>
public static class Validate
{
    private static readonly Regex EmailRx = new(@"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$", RegexOptions.Compiled);

    public static bool IsEmail(string? s) => !string.IsNullOrWhiteSpace(s) && s.Length <= 200 && EmailRx.IsMatch(s.Trim());

    /// <summary>Normalises an Indian mobile number to 10 digits (accepts +91 / 91 / 0 prefixes). Returns null if invalid.</summary>
    public static string? NormalizeMobile(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        var d = new string(s.Where(char.IsDigit).ToArray());
        if (d.Length == 12 && d.StartsWith("91")) d = d[2..];
        else if (d.Length == 11 && d.StartsWith('0')) d = d[1..];
        return d.Length == 10 && d[0] >= '6' ? d : null;
    }

    public static bool IsPincode(string? s) => s != null && Regex.IsMatch(s.Trim(), @"^[1-9][0-9]{5}$");

    public static bool Len(string? s, int min, int max) => s != null && s.Trim().Length >= min && s.Trim().Length <= max;
}
