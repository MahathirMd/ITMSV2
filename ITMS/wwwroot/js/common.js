// ✅ Toastr Global Configuration
toastr.options = {
    closeButton: true,
    debug: false,
    newestOnTop: false,
    progressBar: true,
    positionClass: "toast-bottom-right",
    preventDuplicates: false,
    onclick: null,
    showDuration: "300",
    hideDuration: "1000",
    timeOut: "5000",
    extendedTimeOut: "1000",
    showEasing: "swing",
    hideEasing: "linear",
    showMethod: "fadeIn",
    hideMethod: "fadeOut"
};

// ✅ Loader during AJAX calls
$(document).ajaxSend((_, __, settings) => {
    if (!settings.noLoader) $(".loader-container").show();
});

$(document).ajaxComplete((_, __, settings) => {
    if (!settings.noLoader) $(".loader-container").hide();
});

// ✅ Cookie helpers (Promise-based)
const setCookieAsync = (name, value, days = 7) => {
    return new Promise(resolve => {
        const futureDate = new Date();
        futureDate.setTime(futureDate.getTime() + days * 24 * 60 * 60 * 1000);
        document.cookie = `${name}=${value}; expires=${futureDate.toUTCString()}; path=/`;
        resolve(true);
    });
};

const getCookieAsync = (name) => {
    return new Promise(resolve => {
        const cookie = document.cookie
            .split('; ')
            .find(row => row.startsWith(`${name}=`));
        resolve(cookie ? cookie.split('=')[1] : null);
    });
};

const clearCookieAsync = (name) => {
    return new Promise(resolve => {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
        resolve(true);
    });
};

const clearAllCookies = () => {
    return new Promise(resolve => {
        document.cookie.split(";").forEach(cookie => {
            const name = cookie.trim().split("=")[0];
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
        });
        resolve(true);
    });
};

// ✅ API Root URL Getter
const getRootUrl = async (apiEndpoint) => {
    try {
        const result = await $.ajax({
            url: apiEndpoint,
            method: "GET",
            dataType: "json"
        });
        return result.path || "";
    } catch (error) {
        console.error(`❌ Error fetching root from ${apiEndpoint}:`, error);
        toastr.error("Unable to load base path. Please contact admin.");
        return "";
    }
};

// ✅ Works for both <select> and <li> based language selection
const changeLanguage = async (langCode = null,langName = null) => {
    const selectedLang = langCode || $('#ddlLanguage').val();
    const selectedLangName = langName || $('#ddlLanguage').text();
    const lang = selectedLang === "ar" ? "ar" : "en";
    window.location.href = `/Language/Set?lang=${lang}&langName=${selectedLangName}`;
};

// ✅ Returns common AJAX headers
const getAjaxHeaders = async () => ({
    "Authorization": `Bearer ${await getCookieAsync('jwtToken')}`,
    "Content-Type": "application/json"
});

