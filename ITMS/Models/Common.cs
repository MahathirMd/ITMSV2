namespace ITMS.Models
{
    public class Response
    {
        public int StatusCode { get; set; }
        public string Message { get; set; }
        public object Data { get; set; }
    }
    public class RefreshTokenResponse
    {
        public int StatusCode { get; set; }
        public string JwtToken { get; set; }
        public string RefreshToken { get; set; }
    }
    public class PermissionResponse
    {
        public bool HasAccess { get; set; }
        public string Role { get; set; }
        // Add more fields as per your actual Permission model
    }
}
