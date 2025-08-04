using Microsoft.AspNetCore.Mvc;

namespace ITMS.Controllers
{
    public class LanguageController : Controller
    {
        public IActionResult Set(string lang,string langName)
        {
            Response.Cookies.Append("lang", lang, new CookieOptions
            {
                Expires = DateTimeOffset.Now.AddYears(1)
            });
            Response.Cookies.Append("langName", langName, new CookieOptions
            {
                Expires = DateTimeOffset.Now.AddYears(1)
            });

            string referer = Request.Headers["Referer"].ToString();
            return Redirect(string.IsNullOrEmpty(referer) ? "/" : referer);
        }
    }
}
