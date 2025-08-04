/**
 * Layout Initialization and Menu Management System
 * Handles user authentication, menu loading, and UI setup
 */

// Global state management
const LayoutState = {
    isRedirecting: false,
    openTabs: new Map(),
    initialized: false
};

// Configuration constants
const CONFIG = {
    SELECTORS: {
        footerLoginIp: '#footerLoginIp',
        footerLoginMachineName: '#footerLoginMachineName',
        footerLoginProjectName: '#footerLoginProjectName',
        footerLoginCompanyName: '#footerLoginCompanyName',
        headerLoginUserName: '#headerLoginUserName',
        headerLoginUserEmail: '#headerLoginUserEmail',
        navAccordion: '#nav_accordion',
        menuSearch: '#menu-search',
        quickMenu: '#ddlQuickMenu',
        navFullTerminal: '#nav_fullterminal',
        floatingDiv2: '#floatingDiv2 ul',
        floatingDiv3: '#floatingDiv3 ul'
    },
    COOKIE_KEYS: {
        isLoggedIn: 'isLoggedIn',
        projectCode: 'projectCode',
        role: 'role',
        jwtToken: 'jwtToken',
        ipAddress: 'ipAddress',
        machineName: 'machineName',
        projectName: 'projectName',
        userName: 'userName',
        companyName: 'companyName',
        userEmail: 'userEmail'
    },
    CLASSES: {
        menuSkeleton: 'menuSK',
        floatMenuSkeleton: 'menuSK-float',
        navItem: 'nav-item',
        navLink: 'nav-link',
        customLink: 'custom-link',
        activeItem: 'active-item',
        hasSubmenu: 'has-submenu',
        submenu: 'submenu',
        submenuIcon: 'submenu-toggle-icon'
    }
};

/**
 * Main Layout Manager Class
 */
class LayoutManager {
    constructor() {
        this.userSession = new UserSessionManager();
        this.menuManager = new MenuManager();
        this.uiManager = new UIManager();
    }

    /**
     * Initialize the entire layout system
     */
    async initialize() {
        if (LayoutState.initialized) {
            console.warn('Layout already initialized');
            return;
        }

        try {
            console.log('🚀 Starting layout initialization...');

            // Step 1: Validate user session
            await this.userSession.validateAndSetup();

            // Step 2: Load and render menus
            await this.menuManager.initialize();

            // Step 3: Setup UI components
            await this.uiManager.initialize();

            // Step 4: Activate current page menu item
            await this.menuManager.setActiveMenuItem();

            LayoutState.initialized = true;
            console.log('✅ Layout initialization completed successfully');

        } catch (error) {
            console.error('🔥 Layout initialization failed:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Handle initialization errors
     */
    handleInitializationError(error) {
        if (error.name === 'SessionExpiredError') {
            this.userSession.handleSessionExpired();
        } else {
            toastr.error(Labels.FailedToLoadLayout || 'Failed to load layout');
        }
    }

    /**
     * Update sidebar collapsed/expanded state
     */
    updateSidebarState(isCollapsed) {
        const sidebar = document.querySelector("#sidebar");
        if (!sidebar) return;

        const sidebarNav = document.querySelector(".sidebar-nav");
        const navSearch = document.querySelector(".nav-search");
        const menuicons = document.querySelector("#menuicons");
        const navAccordion = document.querySelector("#nav_accordion");
        const sidebarLogoImg = document.querySelector(".sidebar-logo-img");
        const menuSK = document.querySelector(".menuSK");
        const toggler = document.querySelector(".nav-toggle");
        const arrowIcon = toggler ? toggler.querySelector("i") : null;
        const menus = document.querySelectorAll(".nav-link");
        const isRTL = document.documentElement.getAttribute("dir") === "rtl";

        // Store the state as string in cookie
        setCookieAsync("sidebarCollapsed", isCollapsed ? "true" : "false");
        

        if (isCollapsed) {
            sidebar.classList.add("collapsed");
            sidebar.style.width = "0px";
            if (sidebarLogoImg) sidebarLogoImg.classList.add("d-none");
            if (navSearch) navSearch.classList.add("d-none");
            if (navAccordion) navAccordion.classList.add("d-none");

            if (menuicons) {
                menuicons.classList.remove("d-none");
                menuicons.classList.add("d-flex");
                menuicons.style.width = "50px";
                menuicons.style.marginLeft = "280px";
            }

            //if (menuSK) menuSK.classList.add("d-none");

            if (arrowIcon) {
                arrowIcon.classList.remove("fa-arrow-left", "fa-arrow-right");
                arrowIcon.classList.add(isRTL ? "fa-arrow-left" : "fa-arrow-right");
            }
        } else {
            sidebar.classList.remove("collapsed");
            sidebar.style.width = "264px";

            if (sidebarNav) {
                sidebarNav.style.display = "";
                sidebarNav.style.justifyContent = "";
            }

            if (menuicons) {
                menuicons.classList.remove("d-flex");
                menuicons.classList.add("d-none");
            }

            if (menus.length > 0) {
                //if (menuSK) menuSK.classList.replace("d-row", "d-none");
                if (navAccordion) navAccordion.classList.replace("d-none", "d-row");
            } else {
                //if (menuSK) menuSK.classList.replace("d-none", "d-row");
            }

            if (sidebarLogoImg) sidebarLogoImg.classList.replace("d-none", "d-row");
            if (navSearch) navSearch.classList.replace("d-none", "d-row");

            if (arrowIcon) {
                arrowIcon.classList.remove("fa-arrow-left", "fa-arrow-right");
                arrowIcon.classList.add(isRTL ? "fa-arrow-right" : "fa-arrow-left");
            }
        }
    }
}

/**
 * User Session Management
 */
class UserSessionManager {
    /**
     * Validate login and setup user session data
     */
    async validateAndSetup() {
        // Check if user is logged in
        const isLoggedIn = await this.getCookieAsync(CONFIG.COOKIE_KEYS.isLoggedIn);
        if (isLoggedIn === "false") {
            window.location.href = "/Account/Login";
            throw new Error('User not logged in');
        }

        // Fetch all required session data
        await this.fetchSessionData();

        // Ensure system info is available
        await this.ensureSystemInfo();

        // Update UI with session data
        await this.updateSessionUI();
    }

    /**
     * Fetch all session cookies in parallel
     */
    async fetchSessionData() {
        const cookiePromises = Object.entries(CONFIG.COOKIE_KEYS).map(async ([key, cookieName]) => {
            const value = await this.getCookieAsync(cookieName);
            return [key, value];
        });

        const cookieResults = await Promise.all(cookiePromises);
        this.sessionData = Object.fromEntries(cookieResults);

        return this.sessionData;
    }

    /**
     * Ensure system info (IP and machine name) is available
     */
    async ensureSystemInfo() {
        const { ipAddress, machineName } = this.sessionData;

        if (!ipAddress || !machineName) {
            console.log('Fetching missing system info...');
            await fetchSystemInfo();

            // Refetch the system info cookies
            this.sessionData.ipAddress = await this.getCookieAsync(CONFIG.COOKIE_KEYS.ipAddress);
            this.sessionData.machineName = await this.getCookieAsync(CONFIG.COOKIE_KEYS.machineName);
        }
    }

    /**
     * Update UI elements with session data
     */
    async updateSessionUI() {
        const {
            ipAddress, machineName, projectName, projectCode,
            companyName, userName, userEmail
        } = this.sessionData;

        // Update footer information
        $(CONFIG.SELECTORS.footerLoginIp).text(ipAddress || '');
        $(CONFIG.SELECTORS.footerLoginMachineName).text(machineName || '');
        $(CONFIG.SELECTORS.footerLoginProjectName).text(projectName || projectCode || '');
        $(CONFIG.SELECTORS.footerLoginCompanyName).text(companyName || '');

        // Update header information
        $(CONFIG.SELECTORS.headerLoginUserName).text(userName || '');
        $(CONFIG.SELECTORS.headerLoginUserEmail).text(userEmail || '');
    }

    /**
     * Handle session expiration
     */
    async handleSessionExpired() {
        if (LayoutState.isRedirecting) return;

        LayoutState.isRedirecting = true;
        toastr.error('Session expired. Please login again.');

        try {
            await this.clearAllCookies();
        } catch (error) {
            console.error('Error clearing cookies:', error);
        }

        window.location.href = "/Account/Login";
    }

    /**
     * Attempt to refresh expired token
     */
    async attemptTokenRefresh() {
        try {
            const response = await refreshToken();
            if (response.statusCode === 1) {
                await setCookieAsync(CONFIG.COOKIE_KEYS.jwtToken, response.jwtToken);
                await setCookieAsync('refreshToken', response.refreshToken);
                window.location.href = "/Home/Index";
                return true;
            }
        } catch (error) {
            console.error("Token refresh failed:", error);
        }
        return false;
    }

    /**
     * Get session data
     */
    getSessionData() {
        return this.sessionData;
    }

    // Utility methods
    async getCookieAsync(name) {
        return getCookieAsync(name);
    }

    async clearAllCookies() {
        return clearAllCookies();
    }
}

/**
 * Menu Management System
 */
class MenuManager {
    constructor() {
        this.menus = [];
        this.searchOptions = [];
    }

    /**
     * Initialize menu system
     */
    async initialize() {
        const sessionData = new UserSessionManager().sessionData ||
            await new UserSessionManager().fetchSessionData();

        const { projectCode, role: roleCode, jwtToken } = sessionData;

        // Load menus from API
        await this.loadMenus(projectCode, roleCode, jwtToken);

        // Render all menu types first
        await Promise.all([
            this.renderMainMenu(),
            this.renderFloatingMenus()
        ]);

        // Setup search functionality AFTER input components are initialized
        await this.setupSearchAutocomplete();
    }

    /**
     * Load menus from API
     */
    async loadMenus(projectCode, roleCode, jwtToken) {
        try {
            const headers = await getAjaxHeaders();
            const response = await $.ajax({
                url: `${apiBaseUrl}GetLayoutMenus/${projectCode}/${roleCode}`,
                method: 'GET',
                headers,
                noLoader: true
            });

            this.menus = response.data || [];
            this.searchOptions = this.extractSearchOptions(this.menus);

            console.log(`📋 Loaded ${this.menus.length} menu items`);

        } catch (jqXHR) {
            await this.handleMenuLoadError(jqXHR);
            throw new Error('Failed to load menus');
        }
    }

    /**
     * Render main navigation menu
     */
    async renderMainMenu() {
        const $container = $(CONFIG.SELECTORS.navAccordion);
        const $quickMenu = $(CONFIG.SELECTORS.quickMenu);

        // Hide skeleton loader
        document.getElementById(CONFIG.CLASSES.menuSkeleton)?.classList.add("d-none");

        // Clear containers
        $container.empty();
        $quickMenu.empty();

        if (!Array.isArray(this.menus) || this.menus.length === 0) {
            this.renderEmptyQuickMenu($quickMenu);
            return;
        }

        // Sort menus recursively
        const sortedMenus = await this.sortMenusRecursively(this.menus);

        // Render menu items
        let hasQuickMenuItems = false;
        for (const menu of sortedMenus) {
            $container.append(this.createMenuItem(menu));
            if (this.addToQuickMenu(menu, $quickMenu)) {
                hasQuickMenuItems = true;
            }
        }

        // Handle empty quick menu
        if (!hasQuickMenuItems) {
            this.renderEmptyQuickMenu($quickMenu);
        }

        // Bind event handlers
        this.bindMenuEvents($container);
    }

    /**
     * Render floating menus
     */
    async renderFloatingMenus() {
        try {
            // Hide skeleton loader
            document.getElementById(CONFIG.CLASSES.floatMenuSkeleton)?.classList.add("d-none");

            const $containers = [
                $(CONFIG.SELECTORS.navFullTerminal),
                $(CONFIG.SELECTORS.floatingDiv2),
                $(CONFIG.SELECTORS.floatingDiv3)
            ];

            // Clear all containers
            $containers.forEach($container => $container.empty());

            if (!Array.isArray(this.menus) || this.menus.length === 0) return;

            // Render first-level menus
            const sortedMenus = await this.sortMenusRecursively(this.menus);
            const $mainContainer = $containers[0];

            for (const menu of sortedMenus) {
                $mainContainer.append(this.createFloatingMenuItem(menu));
            }

            // Bind floating menu events
            this.bindFloatingMenuEvents($containers);

        } catch (error) {
            console.error('Error rendering floating menus:', error);
        }
    }

    /**
     * Sort menus recursively by orderBy property
     */
    async sortMenusRecursively(menuArray) {
        if (!Array.isArray(menuArray)) return [];

        // Sort current level
        const sorted = [...menuArray].sort((a, b) => {
            const aOrder = a.orderBy != null ? parseInt(a.orderBy) : Infinity;
            const bOrder = b.orderBy != null ? parseInt(b.orderBy) : Infinity;
            return aOrder - bOrder;
        });

        // Sort submenus recursively
        const sortedWithSubmenus = await Promise.all(
            sorted.map(async (menu) => {
                if (Array.isArray(menu.subMenus) && menu.subMenus.length > 0) {
                    menu.subMenus = await this.sortMenusRecursively(menu.subMenus);
                }
                return menu;
            })
        );

        return sortedWithSubmenus;
    }

    /**
     * Create menu item element
     */
    createMenuItem(menu, level = 0) {
        const $menuItem = $('<li>').addClass(CONFIG.CLASSES.navItem);
        const hasSubMenus = Array.isArray(menu.subMenus) && menu.subMenus.length > 0;

        const $link = $('<a>')
            .addClass(`${CONFIG.CLASSES.navLink} d-flex justify-content-between align-items-center mx-2 my-1 side-nav-link`)
            .attr('href', '#');

        // Create menu content
        const iconClass = menu.type === "DD" ? 'bx bx-archive-in' : 'bx bx-navigation';
        const $icon = $('<i>').addClass(`${iconClass} me-2`);
        const padding = `${1 * level}em`;

        const $title = $('<span>')
            .addClass('nav-name d-flex align-items-center')
            .css('padding-inline-start', padding)
            .append(
                $icon,
                langCode === 'ar' ? (menu.otherName || menu.name) : menu.name
            );

        $link.append($title);

        if (hasSubMenus) {
            // Add submenu functionality
            const $submenuIcon = $('<i>').addClass('fa fa-chevron-up rotate-down submenu-toggle-icon');
            const submenuId = `submenu-${menu.id}-${Date.now()}`;

            $link.attr({
                'data-bs-toggle': 'collapse',
                'data-bs-target': `#${submenuId}`
            }).append($submenuIcon);

            const $subMenuList = $('<ul>')
                .addClass(`${CONFIG.CLASSES.submenu} collapse`)
                .attr('id', submenuId);

            // Add submenu items
            menu.subMenus.forEach(subMenu => {
                $subMenuList.append(this.createMenuItem(subMenu, level + 1));
            });

            $menuItem.addClass(CONFIG.CLASSES.hasSubmenu).append($link, $subMenuList);
        } else {
            // Add navigation functionality
            const url = this.buildMenuUrl(menu);
            const navigationClass = menu.type === "DD" ? '' : 'navigation';

            if (url && url !== "#") {

                $link.attr({
                    href: url,
                    'data-url': url,
                    'target': menu.openMethod,
                }).addClass(`${CONFIG.CLASSES.customLink} ${navigationClass}`);
            }

            $menuItem.append($link);
        }

        return $menuItem;
    }

    /**
     * Create floating menu item
     */
    createFloatingMenuItem(menu, level = 0) {
        const $menuItem = $('<li>').addClass(CONFIG.CLASSES.navItem);
        const $menuLink = $('<a>')
            .addClass(`${CONFIG.CLASSES.navLink} d-flex justify-content-between align-items-center mx-2 my-1 side-nav-link ${CONFIG.CLASSES.customLink}`);

        const $menuIcon = $('<i>').addClass(menu.type === "DD" ? 'bx bx-archive-in me-2' : 'bx bx-navigation me-2');
        if (menu.type !== "DD") $menuLink.addClass('navigation');

        const $menuTitle = $('<span>')
            .addClass('nav-name d-flex align-items-center')
            .css('padding-inline-start', `${1 * level}em`)
            .append($menuIcon, menu.name);

        $menuLink.append($menuTitle);

        // Handle submenus for floating
        if (Array.isArray(menu.subMenus) && menu.subMenus.length > 0) {
            $menuItem.addClass(CONFIG.CLASSES.hasSubmenu);
            $menuLink.append($('<i>').addClass('fa fa-chevron-right submenu-toggle-icon'));
            $menuLink.data('submenus', menu.subMenus);
        }

        // Set URL
        const url = this.buildMenuUrl(menu);
        $menuLink.attr('href', url || '#');
        $menuItem.append($menuLink);

        return $menuItem;
    }

    /**
     * Build menu URL based on type and link
     */
    buildMenuUrl(menu) {
        if (menu.type === "LINK" && menu.link !== "#") {
            return menu.link;
        } else if (menu.link && menu.link !== "#") {
            return _baseUrl + menu.link;
        }
        return '#';
    }

    /**
     * Add menu to quick menu if applicable
     */
    addToQuickMenu(menu, $quickMenu) {
        let added = false;

        if (menu.isQuickMenu === 1 && menu.type === "NAV") {
            const url = this.buildMenuUrl(menu);
            const $link = $('<a>')
                .addClass(`dropdown-item ${CONFIG.CLASSES.customLink}`)
                .attr('href', url)
                .attr('data-url', url)
                .text(menu.name);

            $quickMenu.append($('<li>').append($link));
            added = true;
        }

        // Check submenus
        if (Array.isArray(menu.subMenus)) {
            menu.subMenus.forEach(sub => {
                if (this.addToQuickMenu(sub, $quickMenu)) added = true;
            });
        }

        return added;
    }

    /**
     * Render empty quick menu
     */
    renderEmptyQuickMenu($quickMenu) {
        $quickMenu.append(
            $('<li>').append(
                $('<a>').addClass('dropdown-item disabled').text('No data')
            )
        );
    }

    /**
     * Extract search options from menus
     */
    extractSearchOptions(menus) {
        const options = [];

        const extractFromMenu = (menuItems) => {
            menuItems.forEach(menu => {
                if (menu.type === 'NAV') {
                    options.push({
                        id: menu.id,
                        text: menu.name,
                        url: menu.link
                    });
                }
                if (Array.isArray(menu.subMenus) && menu.subMenus.length > 0) {
                    extractFromMenu(menu.subMenus);
                }
            });
        };

        extractFromMenu(menus);
        return options;
    }

    /**
     * Setup search autocomplete
     */
    async setupSearchAutocomplete() {
        // Wait for input components to be initialized first
        await new Promise(resolve => setTimeout(resolve, 100));

        // Target the actual input element created by ITMSInput component
        const $input = $('#menu-search');

        // Check if the input exists and is properly initialized
        if ($input.length === 0) {
            console.warn('Menu search input not found');
            return;
        }

        $input.autocomplete({
            source: (request, response) => {
                const term = request.term.toLowerCase();
                const filtered = this.searchOptions
                    .filter(menu => menu.text.toLowerCase().includes(term))
                    .map(menu => ({
                        label: menu.text,
                        value: menu.text,
                        url: menu.url
                    }));
                response(filtered);
            },
            minLength: 1, // Add minimum length
            open: function () {
                $(this).autocomplete("widget").css({
                    left: 0,
                    "max-height": "50vh",
                    "overflow-y": "auto"
                });
            },
            select: (event, ui) => {
                const url = `${apiBaseUrl}${ui.item.url}`;
                TabManager.openOrFocusTab(url);
                return false; // Prevent the input value from being set
            }
        });
    }

    /**
     * Bind main menu events
     */
    bindMenuEvents($container) {
        // Submenu toggle
        $container.off('click', '.has-submenu > .nav-link').on('click', '.has-submenu > .nav-link', (e) => {
            e.preventDefault();
            const $icon = $(e.currentTarget).find('.submenu-toggle-icon');
            const isCollapsed = $(e.currentTarget).hasClass('collapsed');

            if (isCollapsed) {
                $icon.removeClass('fa-chevron-down eye-icon').addClass('fa-chevron-up rotate-down');
            } else {
                $icon.removeClass('fa-chevron-up rotate-down').addClass('fa-chevron-down eye-icon');
            }
        });

        // Custom navigation
        this.bindCustomNavigation();
    }

    /**
     * Bind floating menu events
     */
    bindFloatingMenuEvents([$mainContainer, $secondContainer, $thirdContainer]) {
        // Handle navigation clicks
        [$mainContainer, $secondContainer, $thirdContainer].forEach($container => {
            $container.off('click').on('click', '.nav-link', (e) => {
                const $navItem = $(e.currentTarget).closest('.nav-item');
                const href = $(e.currentTarget).attr('href');

                if (href === "#") {
                    e.preventDefault();
                    this.setFloatingActiveState($navItem, !$navItem.hasClass(CONFIG.CLASSES.activeItem));
                }
            });
        });

        // Floating hover effects
        this.bindFloatingHoverEffects($mainContainer, $secondContainer, $thirdContainer);

        // Custom navigation for floating menus
        this.bindCustomNavigation();
    }

    /**
     * Bind floating hover effects
     */
    bindFloatingHoverEffects($mainContainer, $secondContainer, $thirdContainer) {
        // First level hover
        $mainContainer.off('mouseenter').on('mouseenter', '.nav-link', (e) => {
            const submenus = $(e.currentTarget).data('submenus');
            if (submenus) {
                $("#floatingDiv2").removeClass('d-none').css({
                    'min-height': "200px",
                    'max-height': '100%',
                    'overflow-y': 'auto'
                });
                $secondContainer.empty();
                submenus.forEach(sm => $secondContainer.append(this.createFloatingMenuItem(sm)));
                $("#floatingDiv3").addClass('d-none');
            } else {
                $("#floatingDiv2, #floatingDiv3").addClass('d-none');
            }
        });

        // Second level hover
        $secondContainer.off('mouseenter').on('mouseenter', '.nav-link', (e) => {
            const submenus = $(e.currentTarget).data('submenus');
            if (submenus) {
                $("#floatingDiv3").removeClass('d-none').css({
                    'min-height': "100px",
                    'max-height': '300px',
                    'overflow-y': 'auto'
                });
                $thirdContainer.empty();
                submenus.forEach(sm => $thirdContainer.append(this.createFloatingMenuItem(sm)));
            } else {
                $("#floatingDiv3").addClass('d-none');
            }
        });
    }

    /**
     * Bind custom navigation events
     */
    bindCustomNavigation() {
        $(document).off('click', '.custom-link').on('click', '.custom-link', (e) => {
            const url = $(e.currentTarget).attr('href');
            const $navItem = $(e.currentTarget).closest('.nav-item');

            if (url === '#') {
                e.preventDefault();
                return;
            }

            if (e.ctrlKey || e.metaKey || e.shiftKey || e.which === 2) {
                e.preventDefault();
                TabManager.openInNewTab(url);
            } else if ($navItem.length) {
                this.setActiveState($navItem, true);
            }
        });
    }

    /**
     * Set active menu item based on current URL
     */
    async setActiveMenuItem() {
        const currentPath = new URL(window.location.href).pathname;
        const promises = [];

        $('.nav-link').each((index, element) => {
            const $link = $(element);
            const href = $link.attr('href');

            if (!href || href === '#') return;

            try {
                const linkPath = new URL(href, window.location.origin).pathname;
                const $menuItem = $link.closest('.nav-item');
                const isActive = linkPath === currentPath;

                promises.push(this.setActiveState($menuItem, isActive));
            } catch (error) {
                console.warn('Invalid URL:', href);
            }
        });

        await Promise.all(promises);
    }

    /**
     * Set active state for menu item
     */
    async setActiveState(item, isActive) {
        if (!item || item.length === 0) return false;

        const $submenu = item.children('.submenu');
        const $icon = item.find('.submenu-toggle-icon');

        if (isActive) {
            item.addClass(CONFIG.CLASSES.activeItem);

            if ($submenu.length > 0) {
                item.addClass('open');
                $submenu.addClass('show');
                $icon.removeClass('fa-chevron-up rotate-down').addClass('fa-chevron-down eye-icon');
            }

            // Recursively activate parent
            const $parentNavItem = item.parent().closest('.nav-item');
            if ($parentNavItem.length > 0) {
                await this.setActiveState($parentNavItem, true);
            }
        } else {
            item.removeClass(`${CONFIG.CLASSES.activeItem} open`);

            if ($submenu.length > 0) {
                $submenu.removeClass('show');
                $icon.removeClass('fa-chevron-down eye-icon').addClass('fa-chevron-up rotate-down');
            }
        }

        return true;
    }

    /**
     * Set active state for floating menu items
     */
    setFloatingActiveState(item, isActive) {
        if (isActive) {
            // Remove active state from siblings
            item.siblings('.nav-item').removeClass(`${CONFIG.CLASSES.activeItem} open`);
            item.siblings('.nav-item').find('.submenu-toggle-icon')
                .removeClass('fa-chevron-down eye-icon')
                .addClass('fa-chevron-right');

            // Add active state to current item
            item.addClass(CONFIG.CLASSES.activeItem);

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
                this.setFloatingActiveState($parentNavItem, true);
            }
        } else {
            // Remove active state
            item.removeClass(`${CONFIG.CLASSES.activeItem} open`)
                .find('.nav-item').removeClass(`${CONFIG.CLASSES.activeItem} open`);

            // Reset submenu icons
            item.find('.submenu-toggle-icon')
                .removeClass('fa-chevron-down eye-icon')
                .addClass('fa-chevron-right');
        }
    }

    /**
     * Handle menu loading errors
     */
    async handleMenuLoadError(jqXHR) {
        if (jqXHR.status === 401 && !LayoutState.isRedirecting) {
            const userSession = new UserSessionManager();
            const currentUrl = window.location.pathname.toLowerCase();

            if (currentUrl !== "/account/login") {
                const isLoggedIn = await userSession.getCookieAsync(CONFIG.COOKIE_KEYS.isLoggedIn) === "true";

                if (isLoggedIn) {
                    const refreshSuccess = await userSession.attemptTokenRefresh();
                    if (refreshSuccess) return;
                }
            }

            await userSession.handleSessionExpired();
        } else {
            const errorMessage = jqXHR.responseJSON?.message || 'An unexpected error occurred. Please try again.';
            toastr.error(errorMessage);
            console.error("Error fetching menus:", jqXHR);
        }
    }
}

/**
 * UI Manager for additional UI components
 */
class UIManager {
    /**
     * Initialize UI components
     */
    async initialize() {
        await Promise.all([
            this.initializeInputComponents(),
            this.initializeHandlers(),
            this.injectDateStyles(),
            this.activateSidebarLink()
        ]);
    }

    /**
     * Initialize input components
     */
    async initializeInputComponents() {
        if (typeof initializeInputComponents === 'function') {
            await initializeInputComponents();
        }
    }

    /**
     * Initialize event handlers
     */
    async initializeHandlers() {
        if (typeof initializeHandlers === 'function') {
            await initializeHandlers();
        }
    }

    /**
     * Inject date styles
     */
    async injectDateStyles() {
        if (typeof injectDateStyles === 'function') {
            await injectDateStyles();
        }
    }

    /**
     * Activate sidebar link based on current URL
     */
    async activateSidebarLink() {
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
}

/**
 * Tab Management Utility
 */
class TabManager {
    /**
     * Open URL in new tab or focus existing tab
     */
    static openOrFocusTab(url) {
        const existingTab = this.findExistingTab(url);

        if (existingTab && !existingTab.closed) {
            existingTab.focus();
        } else {
            const newTab = window.open(url, "_blank");
            this.storeTabReference(url, newTab);
        }
    }

    /**
     * Open URL in new tab with display title
     */
    static openInNewTab(url) {
        const displayUrl = this.formatUrlForDisplay(url);
        const newTabUrl = url.includes('?')
            ? `${url}&displayTitle=${encodeURIComponent(displayUrl)}`
            : `${url}?displayTitle=${encodeURIComponent(displayUrl)}`;

        const newTab = window.open(newTabUrl, '_blank');
        if (newTab) {
            newTab.focus();
            this.storeTabReference(url, newTab);
        }
    }

    /**
     * Store tab reference for management
     */
    static storeTabReference(url, tabRef) {
        LayoutState.openTabs.set(url, tabRef);

        // Clean up reference when tab is closed
        if (tabRef.addEventListener) {
            tabRef.addEventListener('beforeunload', () => {
                LayoutState.openTabs.delete(url);
            });
        }
    }

    /**
     * Find existing tab by URL
     */
    static findExistingTab(url) {
        return LayoutState.openTabs.get(url);
    }

    /**
     * Format URL for display
     */
    static formatUrlForDisplay(url) {
        try {
            const urlObj = new URL(url, window.location.origin);
            let urlPath = urlObj.pathname;

            // Remove leading slash and format for display
            urlPath = urlPath.replace(/^\//, '').replace(/\//g, ' - ');

            // If empty, use the full path
            if (!urlPath) {
                urlPath = url;
            }

            // Capitalize first letters for better readability
            urlPath = urlPath.split(' > ').map(part => {
                return part.charAt(0).toUpperCase() + part.slice(1);
            }).join(' > ');

            return urlPath;
        } catch (e) {
            return url;
        }
    }
}

/**
 * Initialize layout when document is ready
 */
$(document).ready(async () => {
    const $navToggle = $('.nav-toggle');
    const $sidebar = $('#sidebar');
    const $icon = $navToggle.find('i');
    const layoutManager = new LayoutManager();

    // Get sidebar state and convert to boolean
    let sidebarCollapsed = await getCookieAsync("sidebarCollapsed");
    sidebarCollapsed = (sidebarCollapsed === "true");
    layoutManager.updateSidebarState(sidebarCollapsed);

    // Sidebar toggle handler
    $navToggle.off("click").on("click", function () {
        const isCollapsed = $sidebar.hasClass("collapsed");
        layoutManager.updateSidebarState(!isCollapsed);
    });

    // Set initial icon based on page direction
    const isRTL = $('html').attr('dir') === 'rtl';
    $icon.toggleClass('fa-arrow-left', !isRTL)
        .toggleClass('fa-arrow-right', isRTL);

    // Initialize the layout system
    await layoutManager.initialize();
});

// Export for external use if needed
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LayoutManager, MenuManager, UIManager, TabManager };
}