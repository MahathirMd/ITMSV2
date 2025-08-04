$(document).ready(() => {
    (async () => {
        try {
            const isLoggedIn = await getCookieAsync("isLoggedIn");
            if (isLoggedIn === "true") {
                window.location.href = "/Home/Index";
                return;
            }

            await initializeInputComponents();
            initializeHandlers();
            injectDateStyles();
            await loadLoginPageDetails();
            await loadProjectList();
        } catch (err) {
            console.error("🔥 Initialization error:", err);
            toastr.error(Labels.FailedToLoadLoginPage);
        }
    })();
});

// ✅ Login button handler
$('#btnLogin').on('click', async (e) => {
    e.preventDefault();

    try {
        if (!await validateData()) return;

        const userName = $('#txtUserName').val().trim();
        const password = $('#txtPassword').val().trim();
        const projectType = $('#ddlProjectType').val();

        const response = await performLogin(userName, password, projectType);

        if (response.statusCode === 1) {
            await storeUserDetails(response, projectType);
            window.location.href = "/Home/Index";
        } else {
            handleLoginError(response);
        }
    } catch (error) {
        console.error("Login error:", error);
        toastr.error(Labels.CheckUP);
    }
});

// ✅ Login Request
const performLogin = async (userName, password, projectCode) => {
    const data = { UserName: userName, Password: password, ProjectCode: projectCode };

    return $.ajax({
        url: `${apiBaseUrl}Login`,
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify(data)
    });
};

//// ✅ Validation
//const validateData = async () => {
//    const userName = $("#txtUserName").val().trim();
//    const password = $("#txtPassword").val().trim();
//    const projectType = $("#ddlProjectType").val();

//    if (!userName && !password) return toastr.error(Labels.UPNotEmpty), false;
//    if (!userName) return toastr.error(Labels.UNotEmpty), false;
//    if (!password) return toastr.error(Labels.PNotEmpty), false;
//    if (!projectType) return toastr.error(Labels.PTNotEmpty), false;

//    return true;
//};

// ✅ Load login page visuals
const loadLoginPageDetails = async () => {
    try {
        const masterBaseUrl = await getRootUrl(`${apiBaseUrl}GetMasterRoot`);
        const response = await getLoginPageDetails();

        if (response && Object.keys(response).length > 0) {
            $('.login-form').show();

            const lang = await getCookieAsync("lang");
            const title = lang === "en"
                ? response.companyLoginPageTitle
                : response.companyLoginPageOtherTitle || response.companyLoginPageTitle;

            $('#lblLoginPageTitle').text(title || '');

            if (response.companyLoginLogoPath) {
                const logoUrl = `${masterBaseUrl}${response.companyLoginLogoPath}`;
                $(`<img src="${logoUrl}" alt="Logo" class="img-fluid mx-auto d-block" style="max-width: 150px;"/>`)
                    .insertBefore('.login-content h2');
            }

            if (response.companyLoginWallpaperPath) {
                $('.image-container').css('background-image', `url(${masterBaseUrl}${response.companyLoginWallpaperPath})`);
            }
        } else {
            $('.login-form').hide();
            $('#lblLoginPageTitle').text(Labels.FreshApplication);
        }
    } catch (error) {
        console.error("Error loading login page details:", error);
        toastr.error(Labels.FailedToLoadPageDetails);
        $('.login-form').hide();
    }
};

const getLoginPageDetails = () =>
    $.ajax({ url: `${apiBaseUrl}GetLoginPageDetails`, method: "GET" });

// ✅ Load project list
const loadProjectList = async () => {
    try {
        const response = await getProjectList();
        const ddlProjectType = $('#ddlProjectType');
        ddlProjectType.empty();

        const lang = await getCookieAsync("lang");

        response.forEach(({ projectLoginName, projectLoginOtherName, projectName, projectOtherName, projectCode }) => {
            const name = lang === "en"
                ? projectLoginName?.trim()
                : (projectLoginOtherName || projectName || projectOtherName)?.trim();

            ddlProjectType.append(new Option(name || '', projectCode));
        });

        return response;
    } catch (error) {
        console.error("Error loading project list:", error);
        toastr.error(Labels.FailedToLoadProjectTypes);
        throw error;
    }
};

const getProjectList = () =>
    $.ajax({ url: `${apiBaseUrl}GetLoginProjectList`, method: "GET" });

// ✅ System Info
const fetchSystemInfo = async (projectType) => {
    try {
        const { status, ipAddress, userName, statusText } = await getSystemInfoFromServer();

        if (status === 1) {
            await setCookieAsync('ipAddress', ipAddress, 1);
            await setCookieAsync('machineName', userName, 1);
            await setCookieAsync('projectName', projectType, 1);
            return { ipAddress, userName };
        } else {
            toastr.error(statusText || Labels.FailedToLoadSystemInfo);
            throw new Error(statusText);
        }
    } catch (error) {
        const msg = error?.statusText || error?.message || "Unknown error";
        toastr.error(`${Labels.FailedToLoadSystemInfo}: ${msg}`);
        throw new Error(msg);
    }
};

const getSystemInfoFromServer = () =>
    $.ajax({ url: "/Account/GetSystemInfo", method: "GET", dataType: "json" });

// ✅ Clear login form
const clearAll = async (response) => {
    try {
        $('#txtUserName, #txtPassword').val('');
        $('#ddlProjectType').empty();
        await loadProjectList();
        toastr.error(response.statusMessage || Labels.LoginFailed);
    } catch (error) {
        console.error("Error clearing form:", error);
        toastr.error(Labels.ErrorClearData);
    }
};

// ✅ Store login session details
const storeUserDetails = async (response, projectType) => {
    try {
        const {
            userId, jwtToken, refreshToken, role, userName, companyName,
            userEmail, projectCode, projectId
        } = response;

        await Promise.all([
            setCookieAsync('userId', userId, 1),
            setCookieAsync('jwtToken', jwtToken, 1),
            setCookieAsync('refreshToken', refreshToken, 1),
            setCookieAsync('role', role, 1),
            setCookieAsync('userName', userName, 1),
            setCookieAsync('companyName', companyName, 1),
            setCookieAsync('userEmail', userEmail, 1),
            setCookieAsync('projectCode', projectCode, 1),
            setCookieAsync('projectId', projectId, 1),
            setCookieAsync('isLoggedIn', 'true', 1)
        ]);

        await fetchSystemInfo(projectType);
    } catch (error) {
        console.error("Error storing user details:", error);
        toastr.error(Labels.ErrorStoringData);
        throw error;
    }
};

// ✅ Error handling for login failures
const handleLoginError = ({ statusMessage }) => {
    console.error("Login failed:", statusMessage);
    toastr.error(statusMessage || Labels.LoginFailed);
};
