namespace Printnest.Common.Security;

public static class Roles
{
    public const string Customer = "Customer";
    public const string Admin = "Admin";
}

/// <summary>Authenticated caller resolved from the JWT.</summary>
public sealed record UserContext(long UserId, string Role)
{
    public bool IsAdmin => Role == Roles.Admin;
}
