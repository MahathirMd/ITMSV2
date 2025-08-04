// Optimized User Master with Async Operations and Error Handling
let userTableFilter;
let userTableManager;

$(document).ready(async function () {
    try {
        // Initialize components asynchronously
        await initializeComponents();

        // Setup event listeners
        await setupEventListeners();

        console.log('User Master initialized successfully');
    } catch (error) {
        console.error('Failed to initialize User Master:', error);
        showError('Failed to initialize the page. Please refresh and try again.');
    }
});

async function initializeComponents() {
    try {
        // Initialize table manager first
        userTableManager = await initializeUserTable();

        // Then initialize filter
        await initializeUserFilter();

        // Setup integration between table and filter
        await setupFilterIntegration();

    } catch (error) {
        console.error('Error initializing components:', error);
        throw error;
    }
}

async function initializeUserTable() {
    return new Promise((resolve, reject) => {
        try {
            const userTableManager = new ReusableTableManager('user_master_list_table', {
                ajaxUrl: `${apiBaseUrl}GetAllUsers`,
                pageSize: 10,
                columns: [
                    { key: 'user_code', label: 'Code', type: 'text' },
                    { key: 'user_user_name', label: 'User Name', type: 'text' },
                    { key: 'user_email', label: 'Email', type: 'text' },
                    { key: 'user_other_name', label: 'Name', type: 'text' },
                    { key: 'user_role', label: 'Role', type: 'text' },
                    { key: 'user_is_active', label: 'Status', type: 'text' }
                ],
                actionButtons: [
                    {
                        label: 'Edit',
                        icon: 'fa fa-edit',
                        class: 'btn-primary',
                        onclick: 'editUser({id})',
                        title: 'Edit User'
                    },
                    {
                        label: 'Delete',
                        icon: 'fa fa-trash',
                        class: 'btn-danger',
                        onclick: 'deleteUser({id})',
                        title: 'Delete User'
                    }
                ],
                badgeClasses: {
                    user_role: {
                        'Admin': 'bg-danger',
                        'Manager': 'bg-warning',
                        'Editor': 'bg-info',
                        'User': 'bg-primary'
                    },
                    user_is_active: {
                        'Active': 'bg-success',
                        'Inactive': 'bg-secondary'
                    }
                },
                filterIntegration: true,
                enableCache: true,
                cacheTimeout: 60000, // 1 minute cache
                debounceDelay: 300,
                requestTransformer: (params) => {
                    // Add any custom request parameters
                    params.moduleType = 'user_master';
                    return params;
                },
                responseTransformer: (data) => {
                    // Transform response data if needed
                    if (data.users) {
                        data.records = data.users;
                        delete data.users;
                    }
                    return data;
                }
            });

            // Wait for table initialization
            setTimeout(() => {
                resolve(userTableManager);
            }, 100);

        } catch (error) {
            reject(error);
        }
    });
}

async function initializeUserFilter() {
    return new Promise((resolve, reject) => {
        try {
            const userFilterOptions = {
                dropdownColumns: ['user_role', 'user_is_active'],
                autoDetectDropdowns: true,
                dropdownThreshold: 8,
                enableGrouping: true,
                debounceDelay: 300,
                enableVirtualization: true
            };

            tableFilter = new UniversalTableFilter('user_master_list_table', userFilterOptions);
            userTableFilter = tableFilter;

            // Enhanced integration with table manager
            const originalRenderAllConditions = tableFilter.renderAllConditions.bind(tableFilter);
            tableFilter.renderAllConditions = async function () {
                await originalRenderAllConditions();
                updateEmptyState();
            };

            const originalClearFilter = tableFilter.clearFilter.bind(tableFilter);
            tableFilter.clearFilter = async function () {
                await originalClearFilter();
                updateEmptyState();
                await showFilterResults();
            };

            const originalApplyFilter = tableFilter.applyFilter.bind(tableFilter);
            tableFilter.applyFilter = async function () {
                showFilterLoading(true);
                try {
                    await originalApplyFilter();
                    await showFilterResults();
                } finally {
                    showFilterLoading(false);
                }
            };

            updateEmptyState();
            resolve();

        } catch (error) {
            reject(error);
        }
    });
}

async function setupFilterIntegration() {
    // Create bidirectional communication between filter and table
    if (userTableManager && userTableFilter) {
        // When filter is applied, refresh table data
        userTableFilter.onFilterApplied = async () => {
            await userTableManager.refresh();
        };

        // When table data is loaded, update filter data
        const originalLoadData = userTableManager.loadData.bind(userTableManager);
        userTableManager.loadData = async function (bypassCache = false) {
            await originalLoadData(bypassCache);

            // Update filter with new data
            if (userTableFilter && this.originalData) {
                userTableFilter.originalData = this.originalData;
                userTableFilter.filteredData = this.filteredData;
                await userTableFilter.extractUniqueValues();
            }
        };
    }
}

async function setupEventListeners() {
    try {
        // Filter toggle button
        $("#btnFilter").on("click", async function () {
            const modal = document.getElementById('filterModal');
            if (modal) {
                // Show modal using Bootstrap
                const bsModal = new bootstrap.Modal(modal);
                bsModal.show();
            } else {
                // Fallback to div toggle
                $("#filterDiv").toggle();
                updateEmptyState();
            }
        });

        // Apply and Clear button events with async handling
        $("#btnApplyFilter").on("click", async function () {
            await applyFilter();
        });

        $("#btnClearFilter").on("click", async function () {
            await clearFilter();
        });

        // Add new user button
        $("#btnAddNew").on("click", function () {
            // Implement add new user functionality
            openUserForm();
        });

        // Setup global filter event listeners
        await setupFilterEventListeners();

        // Setup keyboard shortcuts
        setupKeyboardShortcuts();

    } catch (error) {
        console.error('Error setting up event listeners:', error);
        throw error;
    }
}

async function setupFilterEventListeners() {
    // Make filter functions globally available
    window.tableFilter = tableFilter;
    window.userTableFilter = userTableFilter;

    // Setup modal event listeners
    const filterModal = document.getElementById('filterModal');
    if (filterModal) {
        filterModal.addEventListener('shown.bs.modal', function () {
            // Focus on first input when modal opens
            const firstInput = filterModal.querySelector('input, select');
            if (firstInput) {
                firstInput.focus();
            }
        });

        filterModal.addEventListener('hidden.bs.modal', function () {
            // Optional: Auto-apply filter when modal closes
            // await applyFilter();
        });
    }
}

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', async function (e) {
        // Ctrl/Cmd + F to open filter
        if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
            e.preventDefault();
            $("#btnFilter").click();
        }

        // Escape to clear filters
        if (e.key === 'Escape' && (tableFilter && tableFilter.conditions.length > 0)) {
            await clearFilter();
        }

        // Ctrl/Cmd + R to refresh
        if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
            e.preventDefault();
            if (userTableManager) {
                await userTableManager.refresh();
            }
        }
    });
}

function updateEmptyState() {
    const emptyState = document.getElementById('filterEmptyState');
    if (!emptyState) return;

    const hasConditions = tableFilter && tableFilter.conditions && tableFilter.conditions.length > 0;
    emptyState.style.display = hasConditions ? 'none' : 'block';
}

// Enhanced filter operations with async support and error handling
async function addCondition() {
    try {
        if (tableFilter) {
            await tableFilter.addCondition();
            updateEmptyState();
        }
    } catch (error) {
        console.error('Error adding condition:', error);
        showError('Failed to add filter condition');
    }
}

async function addGroup() {
    try {
        if (tableFilter) {
            await tableFilter.addGroup();
            updateEmptyState();
        }
    } catch (error) {
        console.error('Error adding group:', error);
        showError('Failed to add filter group');
    }
}

async function addConditionToGroup(groupId) {
    try {
        if (tableFilter) {
            await tableFilter.addConditionToGroup(groupId);
            updateEmptyState();
        }
    } catch (error) {
        console.error('Error adding condition to group:', error);
        showError('Failed to add condition to group');
    }
}

async function removeCondition(conditionId) {
    try {
        if (tableFilter) {
            await tableFilter.removeCondition(conditionId);
            updateEmptyState();
        }
    } catch (error) {
        console.error('Error removing condition:', error);
        showError('Failed to remove filter condition');
    }
}

async function removeGroup(groupId) {
    try {
        if (tableFilter) {
            await tableFilter.removeGroup(groupId);
            updateEmptyState();
        }
    } catch (error) {
        console.error('Error removing group:', error);
        showError('Failed to remove filter group');
    }
}

async function applyFilter() {
    if (!tableFilter) return;

    try {
        showFilterLoading(true);

        // Apply filter
        await tableFilter.applyFilter();

        // Refresh table with filter applied
        if (userTableManager) {
            await userTableManager.refresh();
        }

        // Show results
        await showFilterResults();

        // Close modal if open
        const filterModal = document.getElementById('filterModal');
        if (filterModal) {
            const bsModal = bootstrap.Modal.getInstance(filterModal);
            if (bsModal) {
                bsModal.hide();
            }
        }

    } catch (error) {
        console.error('Error applying filter:', error);
        showError('Failed to apply filter');
    } finally {
        showFilterLoading(false);
    }
}

async function clearFilter() {
    if (!tableFilter) return;

    try {
        showFilterLoading(true);

        await tableFilter.clearFilter();

        if (userTableManager) {
            await userTableManager.refresh();
        }

        updateEmptyState();
        await showFilterResults();

        showSuccess('Filter cleared successfully');

    } catch (error) {
        console.error('Error clearing filter:', error);
        showError('Failed to clear filter');
    } finally {
        showFilterLoading(false);
    }
}

function showFilterLoading(show) {
    const filterContainer = document.getElementById('filterContainer');
    const applyBtn = document.querySelector('#btnApplyFilter, .apply-filter-btn');
    const clearBtn = document.querySelector('#btnClearFilter, .reset-filter');

    if (show) {
        filterContainer?.classList.add('filter-loading');
        if (applyBtn) {
            applyBtn.disabled = true;
            const icon = applyBtn.querySelector('i');
            if (icon) {
                icon.className = 'fa fa-spinner fa-spin';
            }
        }
        if (clearBtn) {
            clearBtn.disabled = true;
        }
    } else {
        filterContainer?.classList.remove('filter-loading');
        if (applyBtn) {
            applyBtn.disabled = false;
            const icon = applyBtn.querySelector('i');
            if (icon) {
                icon.className = 'fa fa-filter';
            }
        }
        if (clearBtn) {
            clearBtn.disabled = false;
        }
    }
}

async function showFilterResults() {
    return new Promise((resolve) => {
        if (!tableFilter) {
            resolve();
            return;
        }

        const totalRows = tableFilter.originalData.length;
        const filteredRows = tableFilter.filteredData.length;

        // Update filter result count
        const resultCount = document.getElementById("filterResultCount");
        if (resultCount) {
            resultCount.textContent = `Showing ${filteredRows} of ${totalRows} records`;
        }

        // Show notification
        if (typeof toastr !== 'undefined') {
            if (filteredRows === totalRows) {
                toastr.info('All records are shown (no filter applied)', 'Filter Results');
            } else {
                toastr.success(`Filter applied: Showing ${filteredRows} of ${totalRows} records`, 'Filter Results');
            }
        }

        // Update UI indicators
        updateFilterIndicators(filteredRows !== totalRows);

        resolve();
    });
}

function updateFilterIndicators(hasActiveFilter) {
    const filterBtn = document.getElementById("btnFilter");
    if (filterBtn) {
        if (hasActiveFilter) {
            filterBtn.classList.add('btn-warning');
            filterBtn.classList.remove('itms-primarybtn');

            // Add badge if not exists
            if (!filterBtn.querySelector('.filter-badge')) {
                const badge = document.createElement('span');
                badge.className = 'badge bg-danger ms-1 filter-badge';
                badge.textContent = tableFilter.conditions.length;
                filterBtn.appendChild(badge);
            }
        } else {
            filterBtn.classList.remove('btn-warning');
            filterBtn.classList.add('itms-primarybtn');

            // Remove badge
            const badge = filterBtn.querySelector('.filter-badge');
            if (badge) {
                badge.remove();
            }
        }
    }
}

// User-specific functions
async function editUser(userId) {
    try {
        showLoading('Loading user details...');

        // Fetch user details
        const response = await fetch(`${apiBaseUrl}GetUser/${userId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch user details');
        }

        const userData = await response.json();

        if (userData.success) {
            openUserForm(userData.data);
        } else {
            throw new Error(userData.message || 'Failed to load user data');
        }

    } catch (error) {
        console.error('Error editing user:', error);
        showError('Failed to load user details: ' + error.message);
    } finally {
        hideLoading();
    }
}

async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
        return;
    }

    try {
        showLoading('Deleting user...');

        const response = await fetch(`${apiBaseUrl}DeleteUser/${userId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''
            }
        });

        if (!response.ok) {
            throw new Error('Failed to delete user');
        }

        const result = await response.json();

        if (result.success) {
            showSuccess('User deleted successfully');

            // Refresh the table
            if (userTableManager) {
                await userTableManager.refresh();
            }
        } else {
            throw new Error(result.message || 'Failed to delete user');
        }

    } catch (error) {
        console.error('Error deleting user:', error);
        showError('Failed to delete user: ' + error.message);
    } finally {
        hideLoading();
    }
}

function openUserForm(userData = null) {
    // Implement user form opening logic
    // This could open a modal, redirect to a form page, etc.
    console.log('Opening user form with data:', userData);

    // Example: Open a modal form
    // $('#userFormModal').modal('show');
    // if (userData) {
    //     populateUserForm(userData);
    // }
}

// Utility functions
function showLoading(message = 'Loading...') {
    // Show a loading indicator
    if (typeof toastr !== 'undefined') {
        toastr.info(message);
    }
}

function hideLoading() {
    // Hide loading indicator
    if (typeof toastr !== 'undefined') {
        toastr.clear();
    }
}

function showError(message) {
    console.error(message);
    if (typeof toastr !== 'undefined') {
        toastr.error(message);
    } else {
        alert('Error: ' + message);
    }
}

function showSuccess(message) {
    if (typeof toastr !== 'undefined') {
        toastr.success(message);
    }
}

// Debugging and monitoring
function checkFilterStatus() {
    console.log('=== ENHANCED FILTER STATUS DEBUG ===');
    console.log('Table Manager:', userTableManager?.getData());
    console.log('Filter Columns:', tableFilter?.columns);
    console.log('Original data count:', tableFilter?.originalData.length);
    console.log('Filtered data count:', tableFilter?.filteredData.length);
    console.log('Conditions:', tableFilter?.conditions);
    console.log('Groups:', tableFilter?.groups);
    console.log('Cache status:', {
        tableCache: userTableManager?.cache?.size || 0,
        filterCache: tableFilter?.uniqueValuesCache?.size || 0
    });
}

// Performance monitoring
function getPerformanceMetrics() {
    return {
        tableManager: {
            isLoading: userTableManager?.isLoading || false,
            cacheSize: userTableManager?.cache?.size || 0,
            currentPage: userTableManager?.currentPage || 1,
            totalRecords: userTableManager?.totalRecords || 0
        },
        filter: {
            conditionsCount: tableFilter?.conditions?.length || 0,
            groupsCount: tableFilter?.groups?.length || 0,
            autocompleteInstances: tableFilter?.autocompleteInstances?.size || 0
        }
    };
}

// Cleanup on page unload
window.addEventListener('beforeunload', function () {
    if (userTableManager && typeof userTableManager.destroy === 'function') {
        userTableManager.destroy();
    }
    if (tableFilter && typeof tableFilter.destroy === 'function') {
        tableFilter.destroy();
    }
});

// Export for external use
window.UserMaster = {
    tableManager: () => userTableManager,
    filter: () => userTableFilter,
    refresh: async () => {
        if (userTableManager) {
            await userTableManager.refresh();
        }
    },
    clearCache: () => {
        if (userTableManager) {
            userTableManager.clearCache();
        }
        if (tableFilter) {
            tableFilter.optimizeCache();
        }
    },
    getMetrics: getPerformanceMetrics
};