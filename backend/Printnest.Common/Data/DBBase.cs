namespace Printnest.Common.Data;

/// <summary>Base class for all data-access (DA) classes. Owns a DbMaster (connection) built from the configured connection string.</summary>
public abstract class DBBase
{
    protected DBBase(string connectionString)
    {
        ConnectionString = string.IsNullOrWhiteSpace(connectionString) ? AppConfig.DefaultConnectionString : connectionString;
        DbMaster = new DbMaster(ConnectionString);
    }

    protected string ConnectionString { get; }
    public DbMaster DbMaster { get; set; }
}
