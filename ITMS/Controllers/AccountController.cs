using Microsoft.AspNetCore.Mvc;
using System.Net;
using System.Net.Sockets;

namespace ITMS.Controllers
{
    public class AccountController : Controller
    {
        public IActionResult Login()
        {
            return View();
        }
        [HttpGet]
        public async Task<JsonResult> GetSystemInfo()
        {
            try
            {
                // Get IP address
                var ipAddress = GetLocalIPAddress();
                // Get UserName
                var userName = Environment.MachineName;

                return Json(new { status = 1, UserName = userName, IpAddress = ipAddress });
            }
            catch (Exception ex)
            {
                return Json(new { status = 0, statusText = ex.Message });
            }
        }

        static string GetLocalIPAddress()
        {
            var host = Dns.GetHostEntry(Dns.GetHostName());
            foreach (var ip in host.AddressList)
            {
                if (ip.AddressFamily == AddressFamily.InterNetwork)
                {
                    return ip.ToString();
                }
            }
            throw new Exception("No network adapters with an IPv4 address in the system!");
        }
    }
}
