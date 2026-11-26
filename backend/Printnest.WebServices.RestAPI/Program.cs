namespace Printnest.WebServices.RestAPI;

/// <summary>Host entry point. Classic Startup split (ConfigureServices/Configure), same as the reference backend.</summary>
public class Program
{
    public static void Main(string[] args) => CreateHostBuilder(args).Build().Run();

    public static IHostBuilder CreateHostBuilder(string[] args) =>
        Host.CreateDefaultBuilder(args).ConfigureWebHostDefaults(web => web.UseStartup<Startup>());
}
