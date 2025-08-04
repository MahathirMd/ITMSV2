$(document).ready(() => {
    (async function initializeLayout() {
        try {
            // ✅ Step 1: Validate Login
            const isLoggedIn = await getCookieAsync("isLoggedIn");
            if (isLoggedIn === "false") {
                window.location.href = "/Account/Login";
                return;
            }

            // ✅ Step 2: Fetch Required Cookies
            const [
                projectCode, roleCode, jwtToken, ipAddressCookie, machineNameCookie,
                projectName, userName, companyName, userEmail
            ] = await Promise.all([
                getCookieAsync('projectCode'),
                getCookieAsync('role'),
                getCookieAsync('jwtToken'),
                getCookieAsync('ipAddress'),
                getCookieAsync('machineName'),
                getCookieAsync('projectName'),
                getCookieAsync('userName'),
                getCookieAsync('companyName'),
                getCookieAsync('userEmail')
            ]);

            // ✅ Step 3: Fetch System Info if Missing
            let ipAddress = ipAddressCookie;
            let machineName = machineNameCookie;

            if (!ipAddress || !machineName) {
                await fetchSystemInfo();
                [ipAddress, machineName] = await Promise.all([
                    getCookieAsync('ipAddress'),
                    getCookieAsync('machineName')
                ]);
            }

            // ✅ Step 4: Populate Footer/Header Info
            $('#footerLoginIp').text(ipAddress);
            $('#footerLoginMachineName').text(machineName);
            $('#footerLoginProjectName').text(projectName ?? projectCode);
            $('#footerLoginCompanyName').text(companyName);
            $('#headerLoginUserName').text(userName);
            $('#headerLoginUserEmail').text(userEmail);

            // ✅ Step 5: Load Menus & Search
            await loadMenus(projectCode, roleCode, jwtToken);

            // ✅ Step 6: Init UI
            await initializeInputComponents();
            initializeHandlers();
            injectDateStyles();
            activateSidebarLink();
        } catch (err) {
            console.error("🔥 Initialization error:", err);
            toastr.error(Labels.FailedToLoadLayout);
        }
    })();
});
async function loadMenus(projectCode, roleCode, jwtToken) {
    try {
        const headers = await getAjaxHeaders();
        const response = await $.ajax({
            url: `${apiBaseUrl}GetLayoutMenus/${projectCode}/${roleCode}`,
            method: 'GET',
            headers,
            noLoader: true
        });

        const menus = response.data;
        const searchOptions = extractMenuOptions(menus);

        await setupMenuAutocomplete(searchOptions);
        await renderMenu(menus, $('#nav_accordion'));
        await renderFloatingMenus(menus);
        await setActiveMenuItem();

    } catch (jqXHR) {
        await handleMenuLoadError(jqXHR);
    }
}
async function renderMenu(menus, $container) {
    return new Promise((resolve) => {
        if (!menus || !Array.isArray(menus)) return resolve(false);

        menuSK.classList.add("d-none");
        $container.empty();
        $('#ddlQuickMenu').empty();
        let quickMenuAdded = false;

        // 1. Sort menus recursively
        const sortedMenus = sortAllMenus(menus);

        // 2. Render menu items and quick menus
        sortedMenus.forEach(menu => {
            $container.append(createMenuItem(menu));
            if (checkQuickMenu(menu)) quickMenuAdded = true;
        });

        // 3. Handle empty quick menu fallback
        if (!quickMenuAdded) {
            $('#ddlQuickMenu').append(
                $('<li>').append(
                    $('<a>').addClass('dropdown-item disabled').text('No data')
                )
            );
        }

        // 4. Register events
        bindSubmenuToggle($container);
        bindCustomNavigation();

        resolve(true);
    });
}
function sortAllMenus(menuArray = []) {
    return new Promise((resolve) => {
        const sortedMenus = sortMenusByOrder(menuArray);

        const sortedWithSubmenus = sortedMenus.map((menu) => {
            if (Array.isArray(menu.subMenus) && menu.subMenus.length > 0) {
                return sortAllMenus(menu.subMenus).then((sortedSubMenus) => {
                    menu.subMenus = sortedSubMenus;
                    return menu;
                });
            }
            return Promise.resolve(menu);
        });

        Promise.all(sortedWithSubmenus).then(resolve);
    });
}

function sortMenusByOrder(menuArray = []) {
    return new Promise((resolve) => {
        const sortedMenus = [...menuArray].sort((a, b) => {
            const aOrder = a.orderBy != null ? parseInt(a.orderBy) : Infinity;
            const bOrder = b.orderBy != null ? parseInt(b.orderBy) : Infinity;
            return aOrder - bOrder;
        });

        resolve(sortedMenus);
    });
}

function createMenuItem(menu, level = 0) {
    const $menuItem = $('<li>').addClass('nav-item');
    const hasSubMenus = Array.isArray(menu.subMenus) && menu.subMenus.length > 0;
    const $link = $('<a>').addClass('nav-link d-flex justify-content-between align-items-center mx-2 my-1 side-nav-link')
        .attr('href', '#');

    const iconClass = menu.type === "DD" ? 'bx bx-archive-in' : 'bx bx-navigation';
    const $icon = $('<i>').addClass(`${iconClass} me-2`);
    const padding = `${1 * level}em`;

    const $title = $('<span>').addClass('d-flex align-items-center')
        .css('padding-inline-start', padding)
        .append($icon)
        .append(menu.name);

    $link.append($title);

    if (hasSubMenus) {
        const $submenuToggleIcon = $('<i>').addClass('fa fa-chevron-up rotate-down submenu-toggle-icon');
        const submenuId = `submenu-${menu.id}`;
        $link.attr({
            'data-bs-toggle': 'collapse',
            'data-bs-target': `#${submenuId}`
        }).append($submenuToggleIcon);

        const $subMenuList = $('<ul>').addClass('submenu collapse').attr('id', submenuId);
        sortMenusByOrder(menu.subMenus).forEach(sub => {
            $subMenuList.append(createMenuItem(sub, level + 1));
        });

        $menuItem.addClass('has-submenu').append($link, $subMenuList);
    } else {
        let url = menu.link;
        if (menu.type !== "LINK" && menu.link !== "#") url = _baseUrl + menu.link;

        if (url && url !== "#") {
            $link.attr({
                href: url,
                'data-url': url,
            }).removeAttr('target').addClass('custom-link');
        }

        $menuItem.append($link);
    }

    return $menuItem;
}
function checkQuickMenu(menu) {
    let added = false;

    if (menu.isQuickMenu === "1" && menu.type === "NAV") {
        const url = menu.link && menu.link !== "#" ? _baseUrl + menu.link : "#";
        const $link = $('<a>').addClass('dropdown-item custom-link')
            .attr('href', url)
            .attr('data-url', url)
            .text(menu.name);

        $('#ddlQuickMenu').append($('<li>').append($link));
        added = true;
    }

    if (Array.isArray(menu.subMenus)) {
        menu.subMenus.forEach(sub => {
            if (checkQuickMenu(sub)) added = true;
        });
    }

    return added;
}
function bindSubmenuToggle($container) {
    $container.on('click', '.has-submenu > .nav-link', function (e) {
        e.preventDefault();
        const $icon = $(this).find('.submenu-toggle-icon');
        $(this).hasClass('collapsed')
            ? $icon.removeClass('fa-chevron-down eye-icon').addClass('fa-chevron-up rotate-down')
            : $icon.removeClass('fa-chevron-up rotate-down').addClass('fa-chevron-down eye-icon');
    });
}
function bindCustomNavigation() {
    $(document).off('click', '.custom-link').on('click', '.custom-link', function (e) {
        const url = $(this).attr('href');
        const navItem = $(this).parent('.nav-item');

        if (url === '#') return e.preventDefault();

        const displayUrl = formatUrlForDisplay(url);

        if (e.ctrlKey || e.metaKey || e.shiftKey || e.which === 2) {
            e.preventDefault();
            const newTabUrl = url.includes('?')
                ? `${url}&displayTitle=${encodeURIComponent(displayUrl)}`
                : `${url}?displayTitle=${encodeURIComponent(displayUrl)}`;

            const newTab = window.open(newTabUrl, '_blank');
            if (newTab) newTab.focus();
        } else {
            if (navItem.length) loopActiveSet(navItem, true);
        }
    });
}
function extractMenuOptions(menus) {
    const options = [];

    const recurse = (items) => {
        items.forEach(menu => {
            if (menu.type === 'NAV') {
                options.push({ id: menu.id, text: menu.name, url: menu.link });
            }
            if (menu.subMenus?.length) {
                recurse(menu.subMenus);
            }
        });
    };

    recurse(menus);
    return options;
}
function setupMenuAutocomplete(options) {
    return new Promise((resolve) => {
        const $input = $('#menu-search');

        $input.autocomplete({
            source: (request, response) => {
                const term = request.term.toLowerCase();
                const filtered = options
                    .filter(menu => menu.text.toLowerCase().includes(term))
                    .map(menu => ({
                        label: menu.text,
                        value: menu.text,
                        url: menu.url
                    }));
                response(filtered);
            },
            open: function () {
                $(this).autocomplete("widget").css({
                    left: 0,
                    "max-height": "50vh",
                    "overflow-y": "auto"
                });
            },
            select: (event, ui) => {
                const url = `${_baseUrl}${ui.item.url}`;
                const existingTab = findExistingTab(url);

                if (existingTab && !existingTab.closed) {
                    existingTab.focus();
                } else {
                    const newTab = window.open(url, "_blank");
                    storeTabReference(url, newTab);
                }
            }
        });

        resolve(true);
    });
}
function renderFloatingMenus(menus) {
    return new Promise((resolve, reject) => {
        try {
            const menuSKfloat = document.querySelector("#menuSK-float");
            if (menus) {
                menuSKfloat.classList.add("d-none");
            }

            const $nav_fullterminal = $("#nav_fullterminal");
            const $floatingDiv2 = $("#floatingDiv2 ul");
            const $floatingDiv3 = $("#floatingDiv3 ul");

            $nav_fullterminal.empty();
            $floatingDiv2.empty();
            $floatingDiv3.empty();

            const createMenuItem = (menu, level = 0) => {
                const $menuItem = $('<li>').addClass('nav-item');
                const $menuLink = $('<a>')
                    .addClass('nav-link d-flex justify-content-between align-items-center mx-2 my-1 side-nav-link custom-link');

                const $menuIcon = $('<i>').addClass(menu.type === "DD" ? 'bx bx-archive-in me-2' : 'bx bx-navigation me-2');
                if (menu.type !== "DD") $menuLink.addClass('navigation');

                const $menuTitle = $('<span>')
                    .addClass('d-flex align-items-center')
                    .css('padding-inline-start', `${1 * level}em`)
                    .append($menuIcon)
                    .append(menu.name);

                $menuLink.append($menuTitle);

                // Handle submenus
                if (Array.isArray(menu.subMenus) && menu.subMenus.length > 0) {
                    $menuItem.addClass('has-submenu');
                    $menuLink.append($('<i>').addClass('fa fa-chevron-right submenu-toggle-icon'));
                    $menuLink.data('submenus', menu.subMenus);
                }

                // Link handling
                let url = '';
                if (menu.type === "LINK" && menu.link !== "#") {
                    url = menu.link;
                } else if (menu.link && menu.link !== "#") {
                    url = _baseUrl + menu.link;
                }

                $menuLink.attr('href', url || '#').removeAttr('target');
                $menuItem.append($menuLink);
                return $menuItem;
            };

            // Render first-level menus
            menus.forEach(menu => {
                const $item = createMenuItem(menu);
                $nav_fullterminal.append($item);
            });

            // Handle navigation click (new tab / focus logic)
            $(document).off('click', '.custom-link').on('click', '.custom-link', function (e) {
                const url = $(this).attr('href');
                const $navItem = $(this).closest('.nav-item');

                if (url === '#') {
                    e.preventDefault();
                    return;
                }

                const displayUrl = formatUrlForDisplay(url);

                if (e.ctrlKey || e.metaKey || e.shiftKey || e.which === 2) {
                    e.preventDefault();
                    const newTabUrl = url.includes('?') ?
                        `${url}&displayTitle=${encodeURIComponent(displayUrl)}` :
                        `${url}?displayTitle=${encodeURIComponent(displayUrl)}`;

                    const newTab = window.open(newTabUrl, '_blank');
                    if (newTab) newTab.focus();
                } else {
                    if ($navItem.length) {
                        loopActiveSetFloat($navItem, true);
                    }
                }
            });

            // Handle nav container clicks (expand/collapse)
            [$nav_fullterminal, $floatingDiv2, $floatingDiv3].forEach($container => {
                $container.off('click').on('click', '.nav-link', function (e) {
                    const $navItem = $(this).closest('.nav-item');
                    const href = $(this).attr('href');

                    if (href === "#") {
                        e.preventDefault();
                        loopActiveSetFloat($navItem, !$navItem.hasClass('active-item'));
                    }
                });
            });

            // Floating hover: first level
            $nav_fullterminal.off('mouseenter').on('mouseenter', '.nav-link', function () {
                const submenus = $(this).data('submenus');
                if (submenus) {
                    $("#floatingDiv2").removeClass('d-none').css({ 'min-height': "200px", 'max-height': '100%', 'overflow-y': 'auto' });
                    $floatingDiv2.empty();
                    submenus.forEach(sm => $floatingDiv2.append(createMenuItem(sm)));
                    $("#floatingDiv3").addClass('d-none');
                } else {
                    $("#floatingDiv2, #floatingDiv3").addClass('d-none');
                }
            });

            // Floating hover: second level
            $floatingDiv2.off('mouseenter').on('mouseenter', '.nav-link', function () {
                const submenus = $(this).data('submenus');
                if (submenus) {
                    $("#floatingDiv3").removeClass('d-none').css({ 'min-height': "100px", 'max-height': '300px', 'overflow-y': 'auto' });
                    $floatingDiv3.empty();
                    submenus.forEach(sm => $floatingDiv3.append(createMenuItem(sm)));
                } else {
                    $("#floatingDiv3").addClass('d-none');
                }
            });

            resolve(true);
        } catch (err) {
            reject(err);
        }
    });
}
function setActiveMenuItem() {
    return new Promise((resolve) => {
        const currentPath = new URL(window.location.href).pathname;

        const promises = [];

        $('.nav-link').each(function () {
            const $link = $(this);
            const href = $link.attr('href');

            if (!href || href === '#') return;

            const linkPath = new URL(href, window.location.origin).pathname;
            const $menuItem = $link.closest('.nav-item');

            promises.push(loopActiveSet($menuItem, linkPath === currentPath));
        });

        Promise.all(promises).then(() => resolve(true));
    });
}
function loopActiveSet(item, isActive) {
    return new Promise((resolve) => {
        if (!item || item.length === 0) {
            resolve(false);
            return;
        }

        const $submenu = item.children('.submenu');
        const $icon = item.find('.submenu-toggle-icon');

        if (isActive) {
            item.addClass('active-item');

            if ($submenu.length > 0) {
                item.addClass('open');
                $submenu.addClass('show');
                $icon.removeClass('fa-chevron-up rotate-down').addClass('fa-chevron-down eye-icon');
            }

            // Recursively activate parent
            const $parentNavItem = item.parent().closest('.nav-item');
            if ($parentNavItem.length > 0) {
                loopActiveSet($parentNavItem, true).then(resolve);
                return;
            }
        } else {
            item.removeClass('active-item open');

            if ($submenu.length > 0) {
                $submenu.removeClass('show');
                $icon.removeClass('fa-chevron-down eye-icon').addClass('fa-chevron-up rotate-down');
            }
        }

        resolve(true);
    });
}
function activateSidebarLink() {
    const pathName = window.location.pathname;
    const pathList = pathName.split("/").filter(item => item.trim());
    let path = pathList.length === 1
        ? `${window.origin}/${pathList[0]}/Index`
        : window.location.href;

    $('.sidebar-link').each(function () {
        const href = $(this).attr('href');
        if (path.includes(href)) {
            $('.sidebar-link, .sidebar-link-header').removeClass('active');
            $(this).addClass('active')
                .closest('.sidebar-dropdown').addClass('show')
                .end().closest('.sidebar-item').addClass('active')
                .end().closest('.sidebar-link-header').addClass('active');
        }
    });
}
async function handleMenuLoadError(jqXHR) {
    if (jqXHR.status === 401 && !isRedirecting) {
        const currentUrl = window.location.pathname.toLowerCase();

        if (currentUrl !== "/account/login") {
            const isLoggedIn = await getCookieAsync('isLoggedIn') === "true";

            if (isLoggedIn) {
                try {
                    const response = await refreshToken();
                    if (response.statusCode === 1) {
                        await setCookieAsync('jwtToken', response.jwtToken);
                        await setCookieAsync('refreshToken', response.refreshToken);
                        window.location.href = "/Home/Index";
                        return;
                    }
                } catch (error) {
                    console.error("Error refreshing token:", error);
                }
            }
        }

        handleSessionExpired();
    } else {
        const errorMessage = jqXHR.responseJSON?.message || 'An unexpected error occurred. Please try again.';
        toastr.error(errorMessage);
        console.error("Error fetching menus:", jqXHR);
    }
}
function handleSessionExpired() {
    isRedirecting = true;
    toastr.error('Session expired. Please login again.');
    await clearAllCookies(); // This will clear all cookies for the current domain
    window.location.href = "/Account/Login";
}
function storeTabReference(url, tabRef) {
    if (!window.openTabs) {
        window.openTabs = {};
    }
    window.openTabs[url] = tabRef;

    // Clean up reference when tab is closed
    tabRef.addEventListener('beforeunload', function () {
        delete window.openTabs[url];
    });
}
function formatUrlForDisplay(url) {
    try {
        // Try to parse the URL to extract just the pathname for display
        const urlObj = new URL(url, window.location.origin);
        let urlPath = urlObj.pathname;

        // Remove leading slash and format for display
        urlPath = urlPath.replace(/^\//, '').replace(/\//g, ' - ');

        // If empty, use the full path
        if (!urlPath) {
            urlPath = url;
        }

        // Capitalize first letters for better readability
        urlPath = urlPath.split(' > ').map(function (part) {
            return part.charAt(0).toUpperCase() + part.slice(1);
        }).join(' > ');

        return urlPath;
    } catch (e) {
        // If URL parsing fails, use the raw URL
        return url;
    }
}
function loopActiveSetFloat(item, isActive) {
    if (isActive) {
        // Remove active state from siblings
        item.siblings('.nav-item').removeClass('active-item open');
        item.siblings('.nav-item').find('.submenu-toggle-icon')
            .removeClass('fa-chevron-down eye-icon')
            .addClass('fa-chevron-right');

        // Add active state to current item
        item.addClass('active-item');

        // Handle submenu icon
        const $submenuIcon = item.find('.submenu-toggle-icon');
        if ($submenuIcon.length > 0) {
            $submenuIcon
                .removeClass('fa-chevron-right')
                .addClass('fa-chevron-down eye-icon');
        }

        // Handle parent items
        const $parentNavItem = item.parent().closest('.nav-item');
        if ($parentNavItem.length > 0) {
            loopActiveSetFloat($parentNavItem, true);
        }
    } else {
        // Remove active state from current item and its children
        item.removeClass('active-item open')
            .find('.nav-item').removeClass('active-item open');

        // Reset submenu icons
        item.find('.submenu-toggle-icon')
            .removeClass('fa-chevron-down eye-icon')
            .addClass('fa-chevron-right');
    }
}

