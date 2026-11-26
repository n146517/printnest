using Printnest.Common.Data;
using Printnest.Common.DTOs;

namespace Printnest.WebServices.DataAccess;

/// <summary>Data access for customer profile, addresses and uploaded files.</summary>
public class AccountDA : DBBase
{
    public AccountDA(string connectionString = "") : base(connectionString) { }
    public DbResult ProfileGet(long userId) => DAHelper.Execute(DbMaster, "pn.fn_profile_get", userId, null);
    public DbResult ProfileUpdate(long userId, ProfileVO vo) => DAHelper.Execute(DbMaster, "pn.fn_profile_update", userId, vo);
    public DbResult AddressList(long userId) => DAHelper.Execute(DbMaster, "pn.fn_address_list", userId, null);
    public DbResult AddressSave(long userId, AddressVO vo) => DAHelper.Execute(DbMaster, "pn.fn_address_save", userId, vo);
    public DbResult AddressDelete(long userId, long addressId) => DAHelper.Execute(DbMaster, "pn.fn_address_delete", userId, new { address_id = addressId });
    public DbResult FileCreate(long userId, string originalName, string storedName, string contentType, long size, string purpose) =>
        DAHelper.Execute(DbMaster, "pn.fn_file_create", userId, new { original_name = originalName, stored_name = storedName, content_type = contentType, size_bytes = size, purpose });
    public DbResult FileGet(long userId, string role, long fileId) => DAHelper.Execute(DbMaster, "pn.fn_file_get", userId, new { file_id = fileId, role });
}
