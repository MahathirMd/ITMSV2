using ITMS.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container
builder.Services.AddControllersWithViews();

// HttpContextAccessor - required for LanguageService
builder.Services.AddHttpContextAccessor();

// Register your services
builder.Services.AddScoped<LanguageService>();
builder.Services.AddScoped<CommonService>();

// Register HttpClient for API calls if needed
builder.Services.AddHttpClient();
builder.Services.AddHttpClient<CommonService>();

// Enable Session support
builder.Services.AddSession(options =>
{
    options.IdleTimeout = TimeSpan.FromMinutes(30);
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

// CORS (if you're making cross-origin API calls)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAllOrigins", policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
});

var app = builder.Build();

// Set default language cookie if not present
app.Use(async (context, next) =>
{
    if (!context.Request.Cookies.ContainsKey("lang"))
    {
        context.Response.Cookies.Append("lang", "en", new CookieOptions
        {
            Expires = DateTimeOffset.Now.AddDays(30),
            IsEssential = true
        });
    }
    await next();
});

// Error handling & environment-specific settings
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseStatusCodePagesWithReExecute("/Error/{0}"); // for 404, 500, etc.
    app.UseHsts();
}


// Middleware pipeline
app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseCors("AllowAllOrigins"); // CORS Policy
app.UseSession();               // Session Middleware
app.UseAuthorization();         // Auth Middleware if used

// Route Mapping
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Account}/{action=Login}/{id?}");

app.Run();
