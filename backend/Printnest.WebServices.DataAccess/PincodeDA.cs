using Printnest.Common.Data;
using Printnest.Common.DTOs;
namespace Printnest.WebServices.DataAccess;
/// <summary>Stored pincode directory (see pn.pincodes).</summary>
public class PincodeDA : DBBase
{
    public PincodeDA(string connectionString = "") : base(connectionString) { }
    public DbResult Get(string pincode) => DAHelper.Execute(DbMaster, "pn.fn_pincode_get", 0, new { pincode });
    public DbResult Save(object payload) => DAHelper.Execute(DbMaster, "pn.fn_pincode_save", 0, payload);
}