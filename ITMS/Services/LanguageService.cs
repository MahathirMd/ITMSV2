using ITMS.Languages;
using Microsoft.AspNetCore.Http;
using Google.Cloud.Translation.V2;

namespace ITMS.Services
{
    public class LanguageService
    {
        private readonly IHttpContextAccessor _httpContextAccessor;
        private Dictionary<string, string>? _cachedLabels;

        public LanguageService(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        public string GetSelectedLanguage()
        {
            var lang = _httpContextAccessor.HttpContext?.Request.Cookies["lang"];
            return string.IsNullOrWhiteSpace(lang) ? "en" : lang.ToLower();
        }

        public string GetSelectedLanguageName()
        {
            var langName = _httpContextAccessor.HttpContext?.Request.Cookies["langName"];
            return string.IsNullOrWhiteSpace(langName) ? "English" : langName;
        }

        public Dictionary<string, string> LoadLabels()
        {
            if (_cachedLabels != null) return _cachedLabels;

            _cachedLabels = GetSelectedLanguage() switch
            {
                "ar" => arLan.Labels,
                _ => enLan.Labels
            };
            return _cachedLabels;
        }
        
        public string GetLabel(string key, string casing = null)
        {
            var value = LoadLabels().TryGetValue(key, out var label) ? label : key;

            return casing?.ToLower() switch
            {
                "upper" => value.ToUpper(),
                "lower" => value.ToLower(),
                "pascal" or "ucfirst" => char.ToUpper(value[0]) + value.Substring(1).ToLower(),
                "camel" => char.ToLower(value[0]) + value.Substring(1),
                _ => value
            };
        }

        public string GetLabelV1(string key, string casing = null)
        {
            if (string.IsNullOrWhiteSpace(key))
                return string.Empty;

            // Ideally, inject TranslationClient instead of creating every time
            TranslationClient client = TranslationClient.Create();
            string targetLanguage = GetSelectedLanguage();
            TranslationResult result = client.TranslateText(key, targetLanguage);

            string value = result.TranslatedText ?? string.Empty;

            if (string.IsNullOrEmpty(value))
                return string.Empty;

            return casing?.ToLower() switch
            {
                "upper" => value.ToUpper(),
                "lower" => value.ToLower(),
                "pascal" or "ucfirst" => char.ToUpper(value[0]) + (value.Length > 1 ? value.Substring(1).ToLower() : string.Empty),
                "camel" => char.ToLower(value[0]) + (value.Length > 1 ? value.Substring(1) : string.Empty),
                _ => value
            };
        }


        public string GetLabel(string key)
        {
            var labels = LoadLabels();
            return labels.TryGetValue(key, out var value) ? value : $"[{key}]";
        }
    }
}
