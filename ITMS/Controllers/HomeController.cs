using ITMS.Services;
using Microsoft.AspNetCore.Mvc;

public class HomeController : Controller
{
    private readonly LanguageService _lang;

    public HomeController(LanguageService lang)
    {
        _lang = lang;
    }

    public IActionResult Index()
    {
        //ViewBag.Welcome = _lang.GetLabel("Welcome");
        return View();
    }
    
}
