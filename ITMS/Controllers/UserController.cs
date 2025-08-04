using Microsoft.AspNetCore.Mvc;

namespace ITMS.Controllers
{
    public class UserController : Controller
    {
        public IActionResult UserMaster()
        {
            return View();
        }
        public IActionResult RoleMaster()
        {
            return View();
        }
    }
}
