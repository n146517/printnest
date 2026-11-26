using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Newtonsoft.Json.Serialization;
using Printnest.Common;
using Printnest.Common.DTOs;
using Printnest.Common.Logging;
using Printnest.WebServices.RestAPI.Filters;
using Printnest.WebServices.RestAPI.Middleware;
using Printnest.WebServices.RestAPI.Services;

namespace Printnest.WebServices.RestAPI;

/// <summary>Startup wiring: config/appsettings.json (+ environment overlay + env vars), JWT auth, CORS, Newtonsoft JSON (snake_case), exception filter.</summary>
public class Startup
{
    private IConfigurationRoot ConfigurationRoot { get; }

    public Startup(IConfiguration configuration, IHostEnvironment env)
    {
        ConfigurationRoot = new ConfigurationBuilder()
            .SetBasePath(Path.Combine(env.ContentRootPath, "config"))
            .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
            .AddJsonFile($"appsettings.{env.EnvironmentName}.json", optional: true, reloadOnChange: true)
            .AddEnvironmentVariables()
            .Build();
        AppConfig.LoadParameters(ConfigurationRoot);
        if (AppConfig.OtpDevMode && !env.IsDevelopment())
            throw new InvalidOperationException("Otp:DevMode must not be enabled outside the Development environment.");
        LogWriter.Configure(AppConfig.LogDirectory, LoggingLevel.Info);
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
    }

    public void ConfigureServices(IServiceCollection services)
    {
        services.AddControllers(o => o.Filters.Add<ServiceExceptionFilter>())
            .AddNewtonsoftJson(o =>
            {
                o.SerializerSettings.DateFormatString = "yyyy-MM-ddTHH:mm:ss.fffZ";
                o.SerializerSettings.ContractResolver = new DefaultContractResolver { NamingStrategy = new SnakeCaseNamingStrategy() };
            })
            .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = ctx =>
                new BadRequestObjectResult(ApiResponse.Fail(ResultCodes.VALIDATION_ERROR, "Invalid request.")));

        services.AddCors(c => c.AddDefaultPolicy(p =>
            p.WithOrigins(ConfigurationRoot.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? new[] { "http://localhost:4200" })
             .AllowAnyHeader().AllowAnyMethod()));

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
        {
            o.MapInboundClaims = false;
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true, ValidIssuer = AppConfig.JwtIssuer,
                ValidateAudience = true, ValidAudience = AppConfig.JwtAudience,
                ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(AppConfig.JwtKey)),
                ValidateLifetime = true, ClockSkew = TimeSpan.FromMinutes(1),
                RoleClaimType = "role", NameClaimType = "name"
            };
        });
        services.AddAuthorization();
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(c =>
        {
            c.SwaggerDoc("v1", new OpenApiInfo { Title = "Printnest.in API", Version = "v1" });
            c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme { Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT", In = ParameterLocation.Header, Description = "Paste the JWT returned by /api/auth/otp/verify" });
            c.AddSecurityRequirement(new OpenApiSecurityRequirement { { new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() } });
        });

        // Per-IP throttle for the OTP endpoints (the database enforces per-identifier cooldown, hourly cap and attempt limits).
        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
        });
        services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(o => o.MultipartBodyLengthLimit = AppConfig.MaxUploadMb * 1024L * 1024L + 1024 * 1024);
    }

    public void Configure(IApplicationBuilder app, IWebHostEnvironment env)
    {
        app.UseMiddleware<CorrelationIdMiddleware>();
        Directory.CreateDirectory(FileStorage.PublicDir);
        app.UseStaticFiles(new StaticFileOptions { FileProvider = new PhysicalFileProvider(FileStorage.PublicDir), RequestPath = "/media" });
        if (env.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "Printnest.in API"));
        }
        app.UseRouting();
        app.UseCors();
        app.UseRateLimiter();
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseEndpoints(e => e.MapControllers());
    }
}
