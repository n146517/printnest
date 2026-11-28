using Printnest.Common.Data;
using Printnest.Common.Logging;
using Printnest.WebServices.DataAccess;

namespace Printnest.WebServices.Business;

/// <summary>Factory that hands out DA objects by type and releases them when done (GetDBObject / ReleaseDBObject), as in the reference backend.</summary>
public static class DBManagerDA
{
    public enum DAType { None = 0, Auth = 1, Catalog = 2, Account = 3, Cart = 4, Order = 5, Admin = 6, Review = 7, Payment = 8, Pincode = 9 }

    public static DBBase? GetDBObject(DAType type, string connectionName = "") => type switch
    {
        DAType.Auth => new AuthDA(connectionName),
        DAType.Catalog => new CatalogDA(connectionName),
        DAType.Account => new AccountDA(connectionName),
        DAType.Cart => new CartDA(connectionName),
        DAType.Order => new OrderDA(connectionName),
        DAType.Admin => new AdminDA(connectionName),
        DAType.Review => new ReviewDA(connectionName),
        DAType.Payment => new PaymentDA(connectionName),
        DAType.Pincode => new PincodeDA(connectionName),
        _ => null
    };

    public static void ReleaseDBObject(DBBase? db)
    {
        try { db?.DbMaster?.Disconnect(); }
        catch (Exception ex)
        {
            LogWriter.WriteLog(new LogDTO
            {
                FunctionName = nameof(ReleaseDBObject), ClassName = nameof(DBManagerDA), LogStringLevel = LoggingLevel.Exceptional,
                ExceptionString = ex.Message, StackTrace = ex.StackTrace
            });
        }
    }
}
