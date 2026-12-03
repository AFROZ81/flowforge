using FlowForge.API.Middlewares;
using FlowForge.Application.Behaviors;
using FlowForge.Application.Common.Settings;
using FlowForge.Application.DependencyInjection;
using FlowForge.Infrastructure.DependencyInjection;
using FlowForge.Infrastructure.Persistence;
using FlowForge.Infrastructure.Services.Authentication;
using FlowForge.Application.Common.Responses;
using FlowForge.API.Hubs;
using FlowForge.API.SignalR;
using FlowForge.API.Services.Realtime;
using FlowForge.Application.Services.Realtime;
using FlowForge.Application.Services.Webhooks;
using FlowForge.Infrastructure.Services.Webhooks;
using FlowForge.Infrastructure.BackgroundJobs;
using FlowForge.Infrastructure.Services;
using FlowForge.Application.Services.BackgroundJobs;
using FlowForge.Application.Services.AuditLogs;
using FlowForge.Infrastructure.Services.AuditLogs;
using FlowForge.Application.Interfaces;
using FlowForge.Application.Services.Chat;

using System.Text.Json.Serialization;

using FluentValidation;
using FluentValidation.AspNetCore;

using MediatR;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.SignalR;

using System.IO.Compression;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;

using FlowForge.Domain.Enums;

using Serilog;


var builder = WebApplication.CreateBuilder(args);


// ============================================================
// KESTREL
// ============================================================

builder.WebHost.ConfigureKestrel(options =>
{
    options.ListenAnyIP(5045);
});


// ============================================================
// SERILOG
// ============================================================

Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .CreateLogger();

builder.Host.UseSerilog();


// ============================================================
// SERVICES
// ============================================================

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });


// ============================================================
// SIGNALR
// ============================================================

builder.Services.AddSignalR();

builder.Services.AddSingleton<IUserIdProvider, SignalRUserIdProvider>();


// ============================================================
// HEALTH CHECKS
// ============================================================

builder.Services
    .AddHealthChecks()
    .AddDbContextCheck<ApplicationDbContext>(
        "SQL Server",
        tags: new[] { "database" }
    );


// ============================================================
// API EXPLORER
// ============================================================

builder.Services.AddEndpointsApiExplorer();


// ============================================================
// SWAGGER
// ============================================================

builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc(
        "v1",
        new Microsoft.OpenApi.Models.OpenApiInfo
        {
            Title = "FlowForge API",
            Version = "v1",
            Description = "FlowForge Project Management Platform API"
        }
    );

    options.AddSecurityDefinition(
        "Bearer",
        new Microsoft.OpenApi.Models.OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = Microsoft.OpenApi.Models.ParameterLocation.Header,
            Description = "Enter JWT token"
        }
    );

    options.AddSecurityRequirement(
        new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
        {
            {
                new Microsoft.OpenApi.Models.OpenApiSecurityScheme
                {
                    Reference = new Microsoft.OpenApi.Models.OpenApiReference
                    {
                        Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                        Id = "Bearer"
                    }
                },
                Array.Empty<string>()
            }
        }
    );
});


// ============================================================
// INFRASTRUCTURE
// ============================================================

builder.Services.AddInfrastructure(
    builder.Configuration
);


// ============================================================
// REALTIME SERVICES
// ============================================================

builder.Services.AddScoped<
    IRealtimeNotifier,
    SignalRNotifier
>();


// ============================================================
// WEBHOOK SERVICES
// ============================================================

builder.Services.AddScoped<IWebhookService, WebhookService>();
builder.Services.AddScoped<IWebhookDispatcher, WebhookDispatcher>();
builder.Services.AddHostedService<WebhookDispatcher>();


// ============================================================
// CHAT SERVICES
// ============================================================

builder.Services.AddScoped<IChatService, ChatService>();


// ============================================================
// DOMAIN EVENT DISPATCHER
// ============================================================

builder.Services.AddScoped<IDomainEventDispatcher, DomainEventDispatcher>();


// ============================================================
// BACKGROUND JOBS
// ============================================================

builder.Services.AddScoped<ReminderJob>();
builder.Services.AddScoped<OverdueDetectionJob>();
builder.Services.AddScoped<ExportJobProcessor>();
builder.Services.AddHostedService<ScheduledJobRunner>();


// ============================================================
// AUDIT LOG SERVICES
// ============================================================

builder.Services.AddScoped<IAuditLogService, AuditLogService>();


// ============================================================
// JWT SETTINGS
// ============================================================

builder.Services.Configure<JwtSettings>(
    builder.Configuration.GetSection(
        JwtSettings.SectionName
    )
);

var jwtSettings =
    builder.Configuration
        .GetSection(JwtSettings.SectionName)
        .Get<JwtSettings>()
    ?? throw new InvalidOperationException(
        "JWT configuration is missing."
    );


// ============================================================
// AUTHENTICATION
// ============================================================

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme =
            JwtBearerDefaults.AuthenticationScheme;

        options.DefaultChallengeScheme =
            JwtBearerDefaults.AuthenticationScheme;

        options.DefaultScheme =
            JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,

                ValidIssuer =
                    jwtSettings.Issuer,

                ValidateAudience = true,

                ValidAudience =
                    jwtSettings.Audience,

                ValidateIssuerSigningKey = true,

                IssuerSigningKey =
                    new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(
                            jwtSettings.Key
                        )
                    ),

                ValidateLifetime = true,

                ClockSkew =
                    TimeSpan.Zero
            };


        // ====================================================
        // SIGNALR JWT AUTHENTICATION
        // ====================================================

        options.Events =
            new JwtBearerEvents
            {
                OnMessageReceived =
                    context =>
                    {
                        var accessToken =
                            context.Request.Query[
                                "access_token"
                            ]
                            .FirstOrDefault();

                        var path =
                            context.HttpContext.Request.Path;


                        /* 
                         * =================================================
                         * SIGNALR CONNECTION
                         * =================================================
                         */

                        if (
                            !string.IsNullOrWhiteSpace(
                                accessToken
                            )
                            &&
                            (
                                path.StartsWithSegments(
                                    "/hubs/notifications"
                                )
                                ||
                                path.StartsWithSegments(
                                    "/hubs/chat"
                                )
                            )
                        )
                        {
                            context.Token =
                                accessToken;

                            Log.Information(
                                "SignalR JWT received through access_token query parameter."
                            );

                            return Task.CompletedTask;
                        }


                        /* 
                         * =================================================
                         * AUTHORIZATION HEADER
                         * =================================================
                         */

                        var authorizationHeader =
                            context.Request.Headers[
                                "Authorization"
                            ].FirstOrDefault();


                        if (
                            !string.IsNullOrWhiteSpace(
                                authorizationHeader
                            )
                            &&
                            authorizationHeader.StartsWith(
                                "Bearer ",
                                StringComparison.OrdinalIgnoreCase
                            )
                        )
                        {
                            var headerToken =
                                authorizationHeader[
                                    "Bearer ".Length..]
                                .Trim();


                            if (
                                !string.IsNullOrWhiteSpace(
                                    headerToken
                                )
                            )
                            {
                                context.Token =
                                    headerToken;

                                Log.Information(
                                    "JWT received through Authorization header."
                                );
                            }
                        }


                        return Task.CompletedTask;
                    },


                // ====================================================
                // AUTHENTICATION FAILED
                // ====================================================

                OnAuthenticationFailed =
                    context =>
                    {
                        Log.Error(
                            context.Exception,
                            "JWT authentication failed. Path: {Path}",
                            context.HttpContext.Request.Path
                        );

                        return Task.CompletedTask;
                    },


                // ====================================================
                // TOKEN VALIDATED
                // ====================================================

                OnTokenValidated =
                    async context =>
                    {
                        var userId =
                            context.Principal?
                                .FindFirst(
                                    ClaimTypes.NameIdentifier
                                )?.Value
                            ??
                            context.Principal?
                                .FindFirst(
                                    "sub"
                                )?.Value;

                        Log.Information(
                            "JWT token validated successfully. UserId: {UserId}, Path: {Path}",
                            userId,
                            context.HttpContext.Request.Path);

                        if (context.Principal?.Identity is not ClaimsIdentity identity ||
                            !Guid.TryParse(userId, out var parsedUserId))
                        {
                            return;
                        }

                        var organizationIdClaim = identity.FindFirst("organizationId")?.Value;

                        if (!Guid.TryParse(organizationIdClaim, out var organizationId))
                        {
                            foreach (var type in new[]
                            {
                                "organizationId", "orgIds", "membershipId",
                                "tokenVersion", ClaimTypes.Role, "isOwner", "sessionState"
                            })
                            {
                                foreach (var claim in identity.FindAll(type).ToList())
                                    identity.RemoveClaim(claim);
                            }

                            identity.AddClaim(new Claim("sessionState", "account"));
                            return;
                        }

                        var membershipId = Guid.TryParse(
                            identity.FindFirst("membershipId")?.Value,
                            out var parsedMembershipId)
                            ? parsedMembershipId
                            : (Guid?)null;

                        var tokenVersion = int.TryParse(
                            identity.FindFirst("tokenVersion")?.Value,
                            out var parsedTokenVersion)
                            ? parsedTokenVersion
                            : 0;

                        var validator = context.HttpContext.RequestServices
                            .GetRequiredService<OrganizationSessionValidator>();
                        var session = await validator.ValidateAsync(
                            parsedUserId,
                            organizationId,
                            membershipId,
                            tokenVersion,
                            context.HttpContext.RequestAborted);

                        foreach (var type in new[]
                        {
                            ClaimTypes.Role, "isOwner", "sessionState"
                        })
                        {
                            foreach (var claim in identity.FindAll(type).ToList())
                                identity.RemoveClaim(claim);
                        }

                        if (session is null)
                        {
                            foreach (var type in new[]
                            {
                                "organizationId", "orgIds", "membershipId", "tokenVersion"
                            })
                            {
                                foreach (var claim in identity.FindAll(type).ToList())
                                    identity.RemoveClaim(claim);
                            }

                            identity.AddClaim(new Claim("sessionState", "account"));
                            return;
                        }

                        identity.AddClaim(new Claim("sessionState", "organization"));
                        identity.AddClaim(new Claim(ClaimTypes.Role, session.Role.ToString()));
                        identity.AddClaim(new Claim(
                            "isOwner",
                            session.IsOwner ? "true" : "false"));
                    }
            };
    });


// ============================================================
// AUTHORIZATION
// ============================================================

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy(
        "RequireAccount",
        policy => policy.RequireAuthenticatedUser()
    );

    options.AddPolicy(
        "RequireOrganizationSession",
        policy => policy.RequireAuthenticatedUser().RequireClaim("sessionState", "organization")
    );

    options.AddPolicy(
        "RequireOwner",
        policy => policy
            .RequireAuthenticatedUser()
            .RequireClaim("sessionState", "organization")
            .RequireClaim("isOwner", "true")
    );

    options.AddPolicy(
        "RequireAdmin",
        policy => policy
            .RequireAuthenticatedUser()
            .RequireClaim("sessionState", "organization")
            .RequireClaim(ClaimTypes.Role, UserRole.Admin.ToString())
    );

    options.AddPolicy(
        "RequireMember",
        policy => policy
            .RequireAuthenticatedUser()
            .RequireClaim("sessionState", "organization")
            .RequireClaim(
                ClaimTypes.Role,
                UserRole.Admin.ToString(),
                UserRole.Member.ToString()
            )
    );

    options.AddPolicy(
        "RequireViewer",
        policy => policy
            .RequireAuthenticatedUser()
            .RequireClaim("sessionState", "organization")
            .RequireClaim(
                ClaimTypes.Role,
                UserRole.Admin.ToString(),
                UserRole.Member.ToString(),
                UserRole.Viewer.ToString()
            )
    );
});


// ============================================================
// AUTHENTICATION LOGGING
// ============================================================

builder.Services.PostConfigure<AuthenticationOptions>(
    options =>
    {
        Log.Information(
            "DefaultAuthenticateScheme: {Scheme}",
            options.DefaultAuthenticateScheme
        );

        Log.Information(
            "DefaultChallengeScheme: {Scheme}",
            options.DefaultChallengeScheme
        );

        Log.Information(
            "DefaultScheme: {Scheme}",
            options.DefaultScheme
        );
    }
);


// ============================================================
// COOKIE AUTHENTICATION BEHAVIOR
// ============================================================

builder.Services.ConfigureApplicationCookie(
    options =>
    {
        options.Events.OnRedirectToLogin =
            context =>
            {
                context.Response.StatusCode =
                    StatusCodes.Status401Unauthorized;

                return Task.CompletedTask;
            };


        options.Events.OnRedirectToAccessDenied =
            context =>
            {
                context.Response.StatusCode =
                    StatusCodes.Status403Forbidden;

                return Task.CompletedTask;
            };
    }
);


// ============================================================
// MEDIATR
// ============================================================

builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(
        typeof(ApplicationAssemblyReference).Assembly
    );
    cfg.RegisterServicesFromAssembly(
        typeof(FlowForge.Infrastructure.DependencyInjection.InfrastructureServiceCollection).Assembly
    );
});


// ============================================================
// FLUENT VALIDATION
// ============================================================

builder.Services.AddValidatorsFromAssembly(
    typeof(ApplicationAssemblyReference).Assembly
);

builder.Services.AddTransient(
    typeof(IPipelineBehavior<,>),
    typeof(ValidationBehavior<,>)
);


// ============================================================
// RATE LIMITING
// ============================================================

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode =
        StatusCodes.Status429TooManyRequests;


    options.OnRejected =
        async (
            context,
            cancellationToken
        ) =>
        {
            context.HttpContext
                .Response.Headers.RetryAfter =
                "60";


            Log.Warning(
                "Rate limit exceeded. Path: {Path}, User: {User}, IP: {IP}",
                context.HttpContext.Request.Path,
                context.HttpContext.User.Identity?.Name
                    ?? "anonymous",
                context.HttpContext.Connection.RemoteIpAddress
            );


            await context.HttpContext
                .Response
                .WriteAsJsonAsync(
                    ApiResponse<object>
                        .FailureResponse(
                            "Too many requests. Please try again later."
                        ),
                    cancellationToken
                );
        };


    // ========================================================
    // GLOBAL RATE LIMITER
    // ========================================================

    options.GlobalLimiter =
        PartitionedRateLimiter.Create<
            HttpContext,
            string
        >(
            httpContext =>
            {
                /* 
                 * =================================================
                 * IMPORTANT
                 * =================================================
                 *
                 * We partition authenticated users by their
                 * actual stable UserId claim.
                 *
                 * This prevents all authenticated users from
                 * sharing the same "authenticated" bucket.
                 *
                 * Authentication now runs BEFORE the rate limiter
                 * in the middleware pipeline below.
                 */

                var userId =
                    httpContext.User
                        .FindFirst(
                            ClaimTypes.NameIdentifier
                        )?.Value
                    ??
                    httpContext.User
                        .FindFirst(
                            "sub"
                        )?.Value;


                if (
                    !string.IsNullOrWhiteSpace(
                        userId
                    )
                )
                {
                    return RateLimitPartition
                        .GetFixedWindowLimiter(
                            $"user:{userId}",
                            _ =>
                                new FixedWindowRateLimiterOptions
                                {
                                    /* 
                                     * Normal authenticated
                                     * application usage.
                                     */

                                    PermitLimit = 600,

                                    Window =
                                        TimeSpan.FromMinutes(1),

                                    QueueLimit = 0,

                                    AutoReplenishment =
                                        true
                                }
                        );
                }


                /* 
                 * =================================================
                 * ANONYMOUS USERS
                 * =================================================
                 *
                 * Requests without a valid JWT are partitioned
                 * by IP.
                 */

                var ip =
                    httpContext.Connection
                        .RemoteIpAddress?
                        .ToString()
                    ?? "unknown";


                return RateLimitPartition
                    .GetFixedWindowLimiter(
                        $"ip:{ip}",
                        _ =>
                            new FixedWindowRateLimiterOptions
                            {
                                /* 
                                 * Anonymous requests should be
                                 * considerably more restricted.
                                 */

                                PermitLimit = 30,

                                Window =
                                    TimeSpan.FromMinutes(1),

                                QueueLimit = 0,

                                AutoReplenishment =
                                    true
                            }
                    );
            }
        );


    // ========================================================
    // LOGIN RATE LIMITER
    // ========================================================

    options.AddPolicy(
        "LoginPolicy",
        httpContext =>
        {
            var ip =
                httpContext.Connection
                    .RemoteIpAddress?
                    .ToString()
                ?? "unknown";


            return RateLimitPartition
                .GetFixedWindowLimiter(
                    $"login:{ip}",
                    _ =>
                        new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = 5,

                            Window =
                                TimeSpan.FromMinutes(1),

                            QueueLimit = 0,

                            AutoReplenishment =
                                true
                        }
                );
        }
    );

    // ========================================================
    // ORGANIZATION CREATION RATE LIMITER
    // ========================================================

    options.AddPolicy(
        "OrgCreationPolicy",
        httpContext =>
        {
            var ip =
                httpContext.Connection
                    .RemoteIpAddress?
                    .ToString()
                ?? "unknown";

            return RateLimitPartition
                .GetFixedWindowLimiter(
                    $"org-create:{ip}",
                    _ =>
                        new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = 5,

                            Window =
                                TimeSpan.FromHours(1),

                            QueueLimit = 0,

                            AutoReplenishment =
                                true
                        }
                );
        }
    );
});


// ============================================================
// RESPONSE COMPRESSION
// ============================================================

builder.Services.AddResponseCompression(
    options =>
    {
        options.EnableForHttps = true;

        options.Providers.Add<
            BrotliCompressionProvider
        >();

        options.Providers.Add<
            GzipCompressionProvider
        >();

        options.MimeTypes =
            ResponseCompressionDefaults
                .MimeTypes
                .Concat(
                    new[]
                    {
                        "application/json"
                    }
                );
    }
);


builder.Services.Configure<
    BrotliCompressionProviderOptions
>(
    options =>
    {
        options.Level = CompressionLevel.Fastest;
    }
);


builder.Services.Configure<
    GzipCompressionProviderOptions
>(
    options =>
    {
        options.Level = CompressionLevel.Fastest;
    }
);


// ============================================================
// CORS
// ============================================================

builder.Services.AddCors(
    options =>
    {
        options.AddPolicy(
            "AllowFrontend",
            policy =>
            {
                policy
                    .WithOrigins(
                        "http://localhost:5173",
                        "http://localhost:5174",
                        "http://localhost:5175"
                    )
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
            }
        );
    }
);


// ============================================================
// BUILD
// ============================================================

var app = builder.Build();


// ============================================================
// ROOT
// ============================================================

// Swagger redirect only during local development
if (app.Environment.IsDevelopment())
{
    app.MapGet(
        "/",
        () => Results.Redirect("/swagger")
    );
}


// ============================================================
// DEVELOPMENT
// ============================================================

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();

    app.UseSwagger();

    app.UseSwaggerUI();
}


// ============================================================
// CUSTOM MIDDLEWARE
// ============================================================

app.UseMiddleware<CorrelationIdMiddleware>();

app.UseMiddleware<ExceptionMiddleware>();

app.UseMiddleware<SecurityHeadersMiddleware>();


// ============================================================
// HTTPS
// ============================================================

app.UseHttpsRedirection();


// ============================================================
// CORS
// ============================================================

app.UseCors(
    "AllowFrontend"
);


// ============================================================
// RESPONSE COMPRESSION
// ============================================================

app.UseResponseCompression();


// ============================================================
// AUTHENTICATION
// ============================================================
//
// IMPORTANT:
//
// Authentication MUST happen before the rate limiter.
//
// The rate limiter uses the authenticated user's UserId
// to create the correct rate-limit partition.
//
//

app.UseAuthentication();


// ============================================================
// RATE LIMITING
// ============================================================
//
// Now the limiter can see:
//
// HttpContext.User
//
// and therefore correctly identify the authenticated user.
//
//

app.UseRateLimiter();


// ============================================================
// AUTHORIZATION
// ============================================================

app.UseAuthorization();


// ============================================================
// SERILOG
// ============================================================

app.UseSerilogRequestLogging();


// ============================================================
// STATIC FILES
// ============================================================

app.UseDefaultFiles();

app.UseStaticFiles();


// ============================================================
// API CONTROLLERS
// ============================================================

app.MapControllers();


// ============================================================
// SIGNALR HUB
// ============================================================

app.MapHub<NotificationHub>(
    "/hubs/notifications"
);

app.MapHub<ChatHub>(
    "/hubs/chat"
);


// ============================================================
// HEALTH CHECK
// ============================================================

app.MapHealthChecks(
    "/health"
);

app.MapFallbackToFile("index.html");


// ============================================================
// RUN
// ============================================================

try
{
    Log.Information(
        "Starting FlowForge API"
    );

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(
        ex,
        "Application terminated unexpectedly"
    );
}
finally
{
    Log.CloseAndFlush();
}