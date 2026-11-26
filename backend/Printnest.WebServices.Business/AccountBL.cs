using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.WebServices.DataAccess;
using static Printnest.WebServices.Business.DBManagerDA;

namespace Printnest.WebServices.Business;

/// <summary>Customer profile, addresses and uploaded file records.</summary>
public class AccountBL
{
    private static AccountDA Da() => (AccountDA)GetDBObject(DAType.Account)!;

    public DbResult ProfileGet(long userId) { AccountDA? da = null; try { da = Da(); return da.ProfileGet(userId); } finally { ReleaseDBObject(da); } }

    public DbResult ProfileUpdate(long userId, ProfileVO vo)
    {
        if (!Validate.Len(vo.FullName, 2, 120)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter your full name (2-120 characters).");
        if (!string.IsNullOrWhiteSpace(vo.Email) && !Validate.IsEmail(vo.Email)) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a valid email address.");
        if (!string.IsNullOrWhiteSpace(vo.Mobile))
        {
            var m = Validate.NormalizeMobile(vo.Mobile);
            if (m is null) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, "Enter a valid 10-digit mobile number.");
            vo.Mobile = m;
        }
        AccountDA? da = null; try { da = Da(); return da.ProfileUpdate(userId, vo); } finally { ReleaseDBObject(da); }
    }

    public DbResult AddressList(long userId) { AccountDA? da = null; try { da = Da(); return da.AddressList(userId); } finally { ReleaseDBObject(da); } }

    public DbResult AddressSave(long userId, AddressVO vo)
    {
        var error = ValidateAddress(vo);
        if (error != null) return DbResult.Fail(ResultCodes.VALIDATION_ERROR, error);
        AccountDA? da = null; try { da = Da(); return da.AddressSave(userId, vo); } finally { ReleaseDBObject(da); }
    }

    public DbResult AddressDelete(long userId, long id) { AccountDA? da = null; try { da = Da(); return da.AddressDelete(userId, id); } finally { ReleaseDBObject(da); } }

    public DbResult FileCreate(long userId, string original, string stored, string contentType, long size, string purpose)
    {
        AccountDA? da = null; try { da = Da(); return da.FileCreate(userId, original, stored, contentType, size, purpose); } finally { ReleaseDBObject(da); }
    }

    public DbResult FileGet(long userId, string role, long fileId) { AccountDA? da = null; try { da = Da(); return da.FileGet(userId, role, fileId); } finally { ReleaseDBObject(da); } }

    /// <summary>Validates and normalises an address. Returns an error message or null.</summary>
    public static string? ValidateAddress(AddressVO? a)
    {
        if (a is null) return "Address is required.";
        if (!Validate.Len(a.FullName, 2, 120)) return "Enter the recipient name.";
        var m = Validate.NormalizeMobile(a.Mobile);
        if (m is null) return "Enter a valid 10-digit mobile number for the address.";
        a.Mobile = m;
        if (!Validate.Len(a.Line1, 3, 200)) return "Enter the address line 1.";
        if (a.Line2 is { Length: > 200 }) return "Address line 2 is too long.";
        if (!Validate.Len(a.City, 2, 80)) return "Enter the city.";
        if (!Validate.Len(a.State, 2, 80)) return "Enter the state.";
        if (!Validate.IsPincode(a.Pincode)) return "Enter a valid 6-digit pincode.";
        if (a.Label is { Length: > 40 }) return "Label is too long.";
        return null;
    }
}
