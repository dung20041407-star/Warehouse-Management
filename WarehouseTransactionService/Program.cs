using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using WarehouseTransactionService.Data;
using WarehouseTransactionService.Services;

namespace WarehouseTransactionService
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // CORS
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowReactApp", policy =>
                {
                    policy
                        .WithOrigins("http://localhost:5173")
                        .AllowAnyHeader()
                        .AllowAnyMethod();
                });
            });

            // Database
            builder.Services.AddDbContext<WarehouseTransactionDbContext>(
                options => options.UseSqlServer(
                    builder.Configuration.GetConnectionString("DefaultConnection")));

            // JWT Authentication
            string secretKey = builder.Configuration["Jwt:SecretKey"]
                ?? throw new InvalidOperationException("JWT SecretKey is missing.");

            byte[] keyBytes = Convert.FromBase64String(secretKey);

            if (keyBytes.Length < 32)
                throw new InvalidOperationException(
                    "JWT SecretKey must contain at least 32 bytes.");

            builder.Services.AddAuthentication(
                JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters =
                        new TokenValidationParameters
                        {
                            ValidateIssuerSigningKey = true,
                            IssuerSigningKey = new SymmetricSecurityKey(keyBytes),

                            ValidateIssuer = true,
                            ValidIssuer = builder.Configuration["Jwt:Issuer"],

                            ValidateAudience = true,
                            ValidAudience = builder.Configuration["Jwt:Audience"],

                            ValidateLifetime = true,
                            ClockSkew = TimeSpan.Zero
                        };
                });

            builder.Services.AddAuthorization();

            // Forward JWT to other services
            builder.Services.AddHttpContextAccessor();
            builder.Services.AddTransient<ForwardAuthorizationHandler>();

            // Register Service Clients
            builder.Services.AddHttpClient<ProductServiceClient>(client =>
            {
                client.BaseAddress = new Uri(
                    builder.Configuration["ServiceUrls:ProductService"]!);
            })
            .AddHttpMessageHandler<ForwardAuthorizationHandler>();

            builder.Services.AddHttpClient<SupplierServiceClient>(client =>
            {
                client.BaseAddress = new Uri(
                    builder.Configuration["ServiceUrls:SupplierService"]!);
            })
            .AddHttpMessageHandler<ForwardAuthorizationHandler>();

            builder.Services.AddHttpClient<InventoryServiceClient>(client =>
            {
                client.BaseAddress = new Uri(
                    builder.Configuration["ServiceUrls:InventoryService"]!);
            })
            .AddHttpMessageHandler<ForwardAuthorizationHandler>();

            builder.Services.AddControllers();

            builder.Services.AddOpenApi();
            builder.Services.AddSwaggerGen();

            var app = builder.Build();

            // Apply database migrations
            using (var scope = app.Services.CreateScope())
            {
                var db = scope.ServiceProvider
                    .GetRequiredService<WarehouseTransactionDbContext>();

                db.Database.Migrate();
            }

            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            app.UseHttpsRedirection();

            app.UseCors("AllowReactApp");

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();

            app.Run();
        }
    }
}