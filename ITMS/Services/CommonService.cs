using System.Text.Json;
using System.Text;
using ITMS.Models;
using System.Net;

namespace ITMS.Services
{
    public class CommonService
    {
        private readonly HttpClient _httpClient;
        private readonly IHttpContextAccessor _httpContextAccessor;
        private readonly string _apiBaseUrl;

        public CommonService(HttpClient httpClient, IHttpContextAccessor httpContextAccessor, IConfiguration configuration)
        {
            _httpClient = httpClient;
            _httpContextAccessor = httpContextAccessor;
            _apiBaseUrl = configuration["ApiBaseUrl"];
        }
        public async Task<Response> CheckMenuPermissionAsync(string menuLink, string userId, string jwtToken, string isLoggedIn)
        {
            async Task<Response> CallPermissionApiAsync(string token)
            {
                var dataToSend = new { menuLink, userId };
                var jsonString = JsonSerializer.Serialize(dataToSend);
                var content = new StringContent(jsonString, Encoding.UTF8, "application/json");

                var request = new HttpRequestMessage(HttpMethod.Post, _apiBaseUrl + "CheckMenuPermission")
                {
                    Content = content
                };
                request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);

                var response = await _httpClient.SendAsync(request);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = await response.Content.ReadAsStringAsync();
                    var permissionData = JsonSerializer.Deserialize<PermissionResponse>(responseContent, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

                    return new Response
                    {
                        StatusCode = 1,
                        Message = "Permission fetched successfully.",
                        Data = permissionData
                    };
                }
                else
                {
                    return new Response
                    {
                        StatusCode = 0,
                        Message = $"Failed to fetch permission. StatusCode: {(int)response.StatusCode}",
                        Data = null
                    };
                }
            }

            // First attempt with given token
            var initialResponse = await CallPermissionApiAsync(jwtToken);

            if (initialResponse.StatusCode == 0 && isLoggedIn == "true")
            {
                // Attempt to refresh token
                var refreshResult = await RefreshTokenAsync();

                if (refreshResult.StatusCode == 1)
                {
                    var newToken = ((RefreshTokenResponse)refreshResult.Data).JwtToken;
                    // Retry the permission check with the new token
                    return await CallPermissionApiAsync(newToken);
                }
                else
                {
                    return new Response
                    {
                        StatusCode = 4,
                        Message = "Session expired. Please log in again.",
                        Data = null
                    };
                }
            }

            return initialResponse;
        }
        public async Task<Response> RefreshTokenAsync()
        {
            var cookies = _httpContextAccessor.HttpContext.Request.Cookies;
            var userId = cookies["userId"];
            var userName = cookies["userName"];
            var projectCode = cookies["projectCode"];
            var refreshToken = cookies["refreshToken"] ?? "";

            var data = new { UserId = userId, UserName = userName, ProjectCode = projectCode, RefreshToken = refreshToken };
            var jsonString = JsonSerializer.Serialize(data);
            var content = new StringContent(jsonString, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync(_apiBaseUrl + "RefreshToken", content);

            if (response.IsSuccessStatusCode)
            {
                var responseContent = await response.Content.ReadAsStringAsync();
                var result = JsonSerializer.Deserialize<RefreshTokenResponse>(responseContent, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

                if (!string.IsNullOrEmpty(result.JwtToken) && !string.IsNullOrEmpty(result.RefreshToken))
                {
                    SetCookie("jwtToken", result.JwtToken, 30);
                    SetCookie("refreshToken", result.RefreshToken, 30);

                    return new Response
                    {
                        StatusCode = 1,
                        Message = "Token refreshed successfully.",
                        Data = result
                    };
                }
                else
                {
                    HandleSessionExpired();
                    return new Response
                    {
                        StatusCode = 4,
                        Message = "Session expired.",
                        Data = null
                    };
                }
            }
            else
            {
                var errorContent = await response.Content.ReadAsStringAsync();
                Console.WriteLine($"Error Response: {errorContent}");

                return new Response
                {
                    StatusCode = 0,
                    Message = "Failed to refresh token.",
                    Data = null
                };
            }
        }
        private void SetCookie(string key, string value, int? expireTime)
        {
            var options = new CookieOptions
            {
                //HttpOnly = true,
                //Secure = true,
                Expires = DateTime.Now.AddDays(expireTime ?? 7) // Default to 30 days
            };

            _httpContextAccessor.HttpContext.Response.Cookies.Append(key, value, options);
        }
        private void HandleSessionExpired()
        {
            // Clear all cookies (similar to localStorage.clear())
            var cookies = _httpContextAccessor.HttpContext.Request.Cookies.Keys.ToList();
            foreach (var cookie in cookies)
            {
                _httpContextAccessor.HttpContext.Response.Cookies.Delete(cookie);
            }
            // Logic to handle session expiration
            _httpContextAccessor.HttpContext.Response.Redirect("/Account/Login");
        }
    }
}
