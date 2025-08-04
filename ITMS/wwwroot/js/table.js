// Enhanced Reusable Table Manager with Async Operations and Performance Optimizations
class ReusableTableManager {
    constructor(tableId, options = {}) {
        this.tableId = tableId;
        this.table = document.getElementById(tableId);

        if (!this.table) {
            throw new Error(`Table with ID '${tableId}' not found`);
        }

        this.tbody = this.table.querySelector('tbody');

        // Configuration options with improved defaults
        this.options = {
            ajaxUrl: options.ajaxUrl || '/api/data',
            pageSize: options.pageSize || 10,
            pageSizeOptions: options.pageSizeOptions || [5, 10, 25, 50, 100],
            sortable: options.sortable !== false,
            searchable: options.searchable !== false,
            showEntries: options.showEntries !== false,
            filterIntegration: options.filterIntegration !== false,
            columns: options.columns || [],
            actionButtons: options.actionButtons || [],
            rowRenderer: options.rowRenderer || null,
            emptyMessage: options.emptyMessage || 'No records found',
            loadingMessage: options.loadingMessage || 'Loading...',
            badgeClasses: options.badgeClasses || {},
            dateColumns: options.dateColumns || [],
            numberColumns: options.numberColumns || [],
            booleanColumns: options.booleanColumns || {},
            requestTransformer: options.requestTransformer || null,
            responseTransformer: options.responseTransformer || null,
            debounceDelay: options.debounceDelay || 300,
            enableCache: options.enableCache !== false,
            cacheTimeout: options.cacheTimeout || 30000, // 30 seconds
            ...options
        };

        // State management
        this.currentPage = 1;
        this.pageSize = this.options.pageSize;
        this.totalRecords = 0;
        this.totalPages = 0;
        this.sortColumn = null;
        this.sortDirection = 'asc';
        this.searchTerm = '';
        this.isLoading = false;

        // Performance optimizations
        this.searchTimeout = null;
        this.requestController = null;
        this.cache = new Map();
        this.lastRequestTime = 0;

        // Data storage
        this.originalData = [];
        this.filteredData = [];
        this.currentPageData = [];

        // Initialize
        this.init();
    }

    async init() {
        try {
            await this.extractColumnsFromTable();
            await this.initializeComponents();
            this.setupEventListeners();
            await this.loadData();
        } catch (error) {
            console.error('Failed to initialize table:', error);
            this.showError('Failed to initialize table');
        }
    }

    async extractColumnsFromTable() {
        return new Promise((resolve) => {
            if (this.options.columns.length === 0) {
                const headers = this.table.querySelectorAll('thead th[data-column]');
                this.options.columns = Array.from(headers).map(th => ({
                    key: th.getAttribute('data-column'),
                    label: th.textContent.trim(),
                    type: th.getAttribute('data-type') || 'text',
                    sortable: th.getAttribute('data-sortable') !== 'false',
                    searchable: th.getAttribute('data-searchable') !== 'false'
                }));
            }
            resolve();
        });
    }

    async initializeComponents() {
        return new Promise((resolve) => {
            requestAnimationFrame(() => {
                this.createControlsHTML();
                this.setupSortableHeaders();
                resolve();
            });
        });
    }

    createControlsHTML() {
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'table-controls mb-3';
        controlsContainer.innerHTML = `
            <div class="row align-items-center">
                <div class="col-md-6">
                    <div class="d-flex align-items-center gap-3">
                        ${this.options.showEntries ? `
                        <div class="show-entries">
                            <label class="form-label mb-0 me-2">Show</label>
                            <select class="form-select form-select-sm" id="pageSizeSelect_${this.tableId}" style="width: auto; display: inline-block;">
                                ${this.options.pageSizeOptions.map(size =>
            `<option value="${size}" ${size === this.pageSize ? 'selected' : ''}>${size}</option>`
        ).join('')}
                            </select>
                            <span class="ms-2">entries</span>
                        </div>
                        ` : ''}
                        <div class="table-info">
                            <span id="tableInfo_${this.tableId}" class="text-muted small">${this.options.loadingMessage}</span>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="d-flex justify-content-end gap-2">
                        ${this.options.searchable ? `
                        <div class="search-box">
                            <div class="position-relative">
                                <input type="text" class="form-control form-control-sm" 
                                       id="tableSearch_${this.tableId}" placeholder="Search..." style="width: 200px;">
                                <div class="search-spinner position-absolute top-50 end-0 translate-middle-y me-2" 
                                     id="searchSpinner_${this.tableId}" style="display: none;">
                                    <i class="fa fa-spinner fa-spin"></i>
                                </div>
                            </div>
                        </div>
                        ` : ''}
                        <button class="btn btn-sm btn-outline-secondary" id="refreshTable_${this.tableId}" title="Refresh">
                            <i class="fa fa-refresh"></i>
                        </button>
                        ${this.options.enableCache ? `
                        <button class="btn btn-sm btn-outline-info" id="clearCache_${this.tableId}" title="Clear Cache">
                            <i class="fa fa-eraser"></i>
                        </button>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;

        this.table.parentNode.insertBefore(controlsContainer, this.table);

        // Create pagination container
        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'table-pagination mt-3';
        paginationContainer.innerHTML = `
            <div class="row align-items-center">
                <div class="col-md-6">
                    <span id="paginationInfo_${this.tableId}" class="text-muted small"></span>
                </div>
                <div class="col-md-6">
                    <nav aria-label="Table pagination">
                        <ul class="pagination pagination-sm justify-content-end mb-0" id="paginationControls_${this.tableId}">
                        </ul>
                    </nav>
                </div>
            </div>
        `;

        this.table.parentNode.insertBefore(paginationContainer, this.table.nextSibling);
    }

    setupSortableHeaders() {
        if (!this.options.sortable) return;

        const headers = this.table.querySelectorAll('thead th[data-column]');
        headers.forEach(header => {
            const column = this.options.columns.find(col => col.key === header.getAttribute('data-column'));
            if (column && column.sortable !== false) {
                header.style.cursor = 'pointer';
                header.style.userSelect = 'none';
                header.style.position = 'relative';

                const sortIndicator = document.createElement('span');
                sortIndicator.className = 'sort-indicator ms-1';
                sortIndicator.innerHTML = '<i class="fa fa-sort text-muted"></i>';
                header.appendChild(sortIndicator);

                header.addEventListener('click', () => {
                    this.handleSort(header.getAttribute('data-column'));
                });
            }
        });
    }

    setupEventListeners() {
        // Page size change
        const pageSizeSelect = document.getElementById(`pageSizeSelect_${this.tableId}`);
        if (pageSizeSelect) {
            pageSizeSelect.addEventListener('change', async (e) => {
                this.pageSize = parseInt(e.target.value);
                this.currentPage = 1;
                await this.loadData();
            });
        }

        // Search functionality with debouncing
        const searchInput = document.getElementById(`tableSearch_${this.tableId}`);
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.debouncedSearch(e.target.value);
            });
        }

        // Refresh button
        const refreshButton = document.getElementById(`refreshTable_${this.tableId}`);
        if (refreshButton) {
            refreshButton.addEventListener('click', async () => {
                await this.refresh();
            });
        }

        // Clear cache button
        const clearCacheButton = document.getElementById(`clearCache_${this.tableId}`);
        if (clearCacheButton) {
            clearCacheButton.addEventListener('click', () => {
                this.clearCache();
                this.showSuccess('Cache cleared successfully');
            });
        }
    }

    debouncedSearch(value) {
        // Show search spinner
        const spinner = document.getElementById(`searchSpinner_${this.tableId}`);
        if (spinner) spinner.style.display = 'block';

        // Clear previous timeout
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }

        // Set new timeout
        this.searchTimeout = setTimeout(async () => {
            this.searchTerm = value;
            this.currentPage = 1;
            await this.loadData();

            // Hide search spinner
            if (spinner) spinner.style.display = 'none';
        }, this.options.debounceDelay);
    }

    async handleSort(column) {
        if (this.sortColumn === column) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortColumn = column;
            this.sortDirection = 'asc';
        }

        this.updateSortIndicators();
        this.currentPage = 1;
        await this.loadData();
    }

    updateSortIndicators() {
        const headers = this.table.querySelectorAll('thead th[data-column]');
        headers.forEach(header => {
            const indicator = header.querySelector('.sort-indicator i');
            const column = header.getAttribute('data-column');

            if (indicator) {
                if (column === this.sortColumn) {
                    indicator.className = this.sortDirection === 'asc'
                        ? 'fa fa-sort-up text-primary'
                        : 'fa fa-sort-down text-primary';
                } else {
                    indicator.className = 'fa fa-sort text-muted';
                }
            }
        });
    }

    async loadData(bypassCache = false) {
        if (this.isLoading) return;

        try {
            this.isLoading = true;
            this.showLoading();

            // Cancel previous request
            if (this.requestController) {
                this.requestController.abort();
            }

            const params = this.buildRequestParams();
            const cacheKey = JSON.stringify(params);

            // Check cache first
            if (!bypassCache && this.options.enableCache && this.cache.has(cacheKey)) {
                const cachedData = this.cache.get(cacheKey);
                if (Date.now() - cachedData.timestamp < this.options.cacheTimeout) {
                    await this.processData(cachedData.data);
                    this.updateUI();
                    return;
                }
            }

            const response = await this.fetchData(params);

            if (response.success) {
                // Cache the response
                if (this.options.enableCache) {
                    this.cache.set(cacheKey, {
                        data: response.data,
                        timestamp: Date.now()
                    });
                }

                await this.processData(response.data);
                this.updateUI();
            } else {
                throw new Error(response.message || 'Failed to load data');
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error('Error loading data:', error);
                this.showError(error.message || 'Network error occurred while loading data');
            }
        } finally {
            this.isLoading = false;
            this.hideLoading();
        }
    }

    buildRequestParams() {
        let params = {
            page: this.currentPage,
            pageSize: this.pageSize,
            search: this.searchTerm
        };

        if (this.sortColumn) {
            params.sortBy = this.sortColumn;
            params.sortDir = this.sortDirection;
        }

        // Add filter conditions if filter integration is enabled
        if (this.options.filterIntegration && window.tableFilter) {
            params.filters = this.buildFilterParams();
        }

        // Apply custom request transformer
        if (this.options.requestTransformer && typeof this.options.requestTransformer === 'function') {
            params = this.options.requestTransformer(params);
        }

        return params;
    }

    buildFilterParams() {
        if (!window.tableFilter || !window.tableFilter.groups) return null;

        return {
            groups: window.tableFilter.groups.map(group => ({
                logicalOperator: group.logicalOperator,
                conditions: group.conditions.map(condition => ({
                    column: condition.column,
                    operator: condition.operator,
                    value: condition.value,
                    value2: condition.value2
                }))
            }))
        };
    }

    //async fetchData(params) {
    //    this.requestController = new AbortController();

    //    const response = await fetch(this.options.ajaxUrl, {
    //        method: 'POST',
    //        headers: {
    //            'Content-Type': 'application/json',
    //            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''
    //        },
    //        body: JSON.stringify(params),
    //        signal: this.requestController.signal
    //    });

    //    if (!response.ok) {
    //        throw new Error(`HTTP error! status: ${response.status}`);
    //    }

    //    return await response.json();
    //}

    async fetchData(params) {
        if (this.requestController) {
            this.requestController.abort(); // cancel previous request
        }

        const controller = new AbortController();
        this.requestController = controller;

        try {
            const headers = await getAjaxHeaders(); // Your JWT + content-type

            const response = await $.ajax({
                url: this.options.ajaxUrl,
                type: 'POST',
                contentType: 'application/json',
                data: JSON.stringify(params),
                headers: headers,
                signal: controller.signal // allows abort
            });

            return response; // jQuery already parses JSON when content-type is application/json
        } catch (xhr) {
            if (xhr.statusText === "abort") {
                console.warn('Request canceled');
                throw new Error('Request canceled');
            } else {
                const message = xhr.responseJSON?.message || `HTTP error! status: ${xhr.status}`;
                throw new Error(message);
            }
        }
    }

    async processData(data) {
        return new Promise((resolve) => {
            let processedData = data;

            // Apply custom response transformer
            if (this.options.responseTransformer && typeof this.options.responseTransformer === 'function') {
                processedData = this.options.responseTransformer(data);
            }

            this.originalData = processedData.records || [];
            this.filteredData = [...this.originalData];
            this.currentPageData = [...this.originalData];
            this.totalRecords = processedData.totalRecords || 0;
            this.totalPages = processedData.totalPages || 0;
            this.currentPage = processedData.currentPage || 1;

            resolve();
        });
    }

    updateUI() {
        requestAnimationFrame(() => {
            this.renderTable();
            this.updateTableInfo();
            this.updatePagination();

            // Update filter system if integrated
            if (this.options.filterIntegration && window.tableFilter) {
                window.tableFilter.originalData = this.originalData;
                window.tableFilter.filteredData = this.filteredData;
            }
        });
    }

    renderTable() {
        if (!this.tbody) return;

        // Use DocumentFragment for better performance
        const fragment = document.createDocumentFragment();

        if (this.currentPageData.length === 0) {
            const colSpan = this.options.columns.length + (this.options.actionButtons.length > 0 ? 2 : 1);
            const emptyRow = document.createElement('tr');
            emptyRow.innerHTML = `
                <td colspan="${colSpan}" class="text-center py-4">
                    <div class="empty-state">
                        <i class="fa fa-inbox fa-2x text-muted mb-2"></i>
                        <p class="text-muted mb-0">${this.options.emptyMessage}</p>
                    </div>
                </td>
            `;
            fragment.appendChild(emptyRow);
        } else {
            this.currentPageData.forEach((row, index) => {
                const tr = document.createElement('tr');
                const globalIndex = (this.currentPage - 1) * this.pageSize + index + 1;

                if (this.options.rowRenderer && typeof this.options.rowRenderer === 'function') {
                    tr.innerHTML = this.options.rowRenderer(row, globalIndex, this.options);
                } else {
                    tr.innerHTML = this.renderDefaultRow(row, globalIndex);
                }

                fragment.appendChild(tr);
            });
        }

        // Clear and append all at once
        this.tbody.innerHTML = '';
        this.tbody.appendChild(fragment);
    }

    renderDefaultRow(row, globalIndex) {
        let html = `<td>${globalIndex}</td>`;

        // Render data columns
        this.options.columns.forEach(column => {
            const value = row[column.key];
            html += `<td>${this.formatCellValue(value, column, row)}</td>`;
        });

        // Render action buttons
        if (this.options.actionButtons.length > 0) {
            html += '<td>';
            html += '<div class="btn-group" role="group">';
            this.options.actionButtons.forEach(button => {
                const btnClass = button.class || 'btn-primary';
                const btnTitle = button.title || button.label;
                const btnIcon = button.icon ? `<i class="${button.icon}"></i>` : '';
                const btnText = button.showText ? ` ${button.label}` : '';
                const onclick = button.onclick ? button.onclick.replace('{id}', row.id || row[button.idField || 'id']) : '';

                html += `<button class="btn btn-sm ${btnClass}" onclick="${onclick}" title="${btnTitle}">
                    ${btnIcon}${btnText}
                </button>`;
            });
            html += '</div>';
            html += '</td>';
        }

        return html;
    }

    formatCellValue(value, column, row) {
        if (value === null || value === undefined) return '';

        // Handle boolean columns
        if (this.options.booleanColumns[column.key]) {
            const mapping = this.options.booleanColumns[column.key];
            const displayValue = mapping[value] || value;
            const badgeClass = this.getBadgeClass(column.key, value);
            return `<span class="badge ${badgeClass}">${displayValue}</span>`;
        }

        // Handle badge columns
        if (this.options.badgeClasses[column.key]) {
            const badgeClass = this.getBadgeClass(column.key, value);
            return `<span class="badge ${badgeClass}">${value}</span>`;
        }

        // Handle date columns
        if (this.options.dateColumns.includes(column.key)) {
            return this.formatDate(value);
        }

        // Handle number columns
        if (this.options.numberColumns.includes(column.key)) {
            return this.formatNumber(value);
        }

        return String(value);
    }

    getBadgeClass(columnKey, value) {
        const badgeConfig = this.options.badgeClasses[columnKey];
        if (typeof badgeConfig === 'object') {
            return badgeConfig[value] || 'bg-secondary';
        }
        return badgeConfig || 'bg-secondary';
    }

    formatDate(value) {
        try {
            const date = new Date(value);
            return date.toLocaleDateString();
        } catch (e) {
            return value;
        }
    }

    formatNumber(value) {
        try {
            return Number(value).toLocaleString();
        } catch (e) {
            return value;
        }
    }

    updateTableInfo() {
        const tableInfo = document.getElementById(`tableInfo_${this.tableId}`);
        if (tableInfo) {
            const start = this.totalRecords === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
            const end = Math.min(this.currentPage * this.pageSize, this.totalRecords);
            tableInfo.textContent = `Showing ${start} to ${end} of ${this.totalRecords} entries`;
        }

        const paginationInfo = document.getElementById(`paginationInfo_${this.tableId}`);
        if (paginationInfo) {
            paginationInfo.textContent = `Page ${this.currentPage} of ${this.totalPages}`;
        }
    }

    updatePagination() {
        const paginationControls = document.getElementById(`paginationControls_${this.tableId}`);
        if (!paginationControls) return;

        paginationControls.innerHTML = '';

        if (this.totalPages <= 1) return;

        // Use DocumentFragment for better performance
        const fragment = document.createDocumentFragment();

        // Previous button
        const prevLi = document.createElement('li');
        prevLi.className = `page-item ${this.currentPage === 1 ? 'disabled' : ''}`;
        prevLi.innerHTML = `
            <a class="page-link" href="#" data-page="${this.currentPage - 1}">
                <i class="fa fa-chevron-left"></i>
            </a>
        `;
        fragment.appendChild(prevLi);

        // Page numbers
        const startPage = Math.max(1, this.currentPage - 2);
        const endPage = Math.min(this.totalPages, this.currentPage + 2);

        if (startPage > 1) {
            this.addPageButton(fragment, 1);
            if (startPage > 2) {
                this.addEllipsis(fragment);
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            this.addPageButton(fragment, i, i === this.currentPage);
        }

        if (endPage < this.totalPages) {
            if (endPage < this.totalPages - 1) {
                this.addEllipsis(fragment);
            }
            this.addPageButton(fragment, this.totalPages);
        }

        // Next button
        const nextLi = document.createElement('li');
        nextLi.className = `page-item ${this.currentPage === this.totalPages ? 'disabled' : ''}`;
        nextLi.innerHTML = `
            <a class="page-link" href="#" data-page="${this.currentPage + 1}">
                <i class="fa fa-chevron-right"></i>
            </a>
        `;
        fragment.appendChild(nextLi);

        paginationControls.appendChild(fragment);

        // Add click event listeners
        paginationControls.addEventListener('click', async (e) => {
            e.preventDefault();
            const pageLink = e.target.closest('.page-link');
            if (pageLink && !pageLink.parentElement.classList.contains('disabled')) {
                const page = parseInt(pageLink.getAttribute('data-page'));
                if (page && page !== this.currentPage) {
                    this.currentPage = page;
                    await this.loadData();
                }
            }
        });
    }

    addPageButton(container, pageNumber, isActive = false) {
        const li = document.createElement('li');
        li.className = `page-item ${isActive ? 'active' : ''}`;
        li.innerHTML = `<a class="page-link" href="#" data-page="${pageNumber}">${pageNumber}</a>`;
        container.appendChild(li);
    }

    addEllipsis(container) {
        const li = document.createElement('li');
        li.className = 'page-item disabled';
        li.innerHTML = '<span class="page-link">...</span>';
        container.appendChild(li);
    }

    showLoading() {
        const refreshButton = document.getElementById(`refreshTable_${this.tableId}`);
        if (refreshButton) {
            const icon = refreshButton.querySelector('i');
            if (icon) {
                icon.className = 'fa fa-spinner fa-spin';
            }
        }

        if (!this.table.querySelector('.table-loading-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'table-loading-overlay';
            overlay.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(255, 255, 255, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10;
                backdrop-filter: blur(2px);
            `;
            overlay.innerHTML = `
                <div class="text-center">
                    <i class="fa fa-spinner fa-spin fa-2x text-primary mb-2"></i>
                    <div class="small text-muted">Loading data...</div>
                </div>
            `;

            this.table.style.position = 'relative';
            this.table.appendChild(overlay);
        }
    }

    hideLoading() {
        const refreshButton = document.getElementById(`refreshTable_${this.tableId}`);
        if (refreshButton) {
            const icon = refreshButton.querySelector('i');
            if (icon) {
                icon.className = 'fa fa-refresh';
            }
        }

        const overlay = this.table.querySelector('.table-loading-overlay');
        if (overlay) {
            overlay.remove();
        }
    }

    showError(message) {
        console.error('Table Error:', message);

        if (typeof toastr !== 'undefined') {
            toastr.error(message);
        } else {
            // Create a simple error notification
            const errorDiv = document.createElement('div');
            errorDiv.className = 'alert alert-danger alert-dismissible fade show position-fixed';
            errorDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; max-width: 400px;';
            errorDiv.innerHTML = `
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            `;
            document.body.appendChild(errorDiv);

            setTimeout(() => {
                if (errorDiv.parentNode) {
                    errorDiv.parentNode.removeChild(errorDiv);
                }
            }, 5000);
        }
    }

    showSuccess(message) {
        if (typeof toastr !== 'undefined') {
            toastr.success(message);
        } else {
            const successDiv = document.createElement('div');
            successDiv.className = 'alert alert-success alert-dismissible fade show position-fixed';
            successDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; max-width: 400px;';
            successDiv.innerHTML = `
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            `;
            document.body.appendChild(successDiv);

            setTimeout(() => {
                if (successDiv.parentNode) {
                    successDiv.parentNode.removeChild(successDiv);
                }
            }, 3000);
        }
    }

    clearCache() {
        this.cache.clear();
    }

    // Public async methods
    async refresh() {
        await this.loadData(true); // Bypass cache
    }

    async goToPage(page) {
        if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
            this.currentPage = page;
            await this.loadData();
        }
    }

    async setPageSize(size) {
        if (this.options.pageSizeOptions.includes(size)) {
            this.pageSize = size;
            this.currentPage = 1;
            await this.loadData();
        }
    }

    async search(term) {
        this.searchTerm = term;
        this.currentPage = 1;
        await this.loadData();
    }

    async sort(column, direction = null) {
        if (direction) {
            this.sortColumn = column;
            this.sortDirection = direction;
        } else {
            await this.handleSort(column);
        }
    }

    async updateOptions(newOptions) {
        this.options = { ...this.options, ...newOptions };
        await this.loadData();
    }

    getData() {
        return {
            originalData: this.originalData,
            filteredData: this.filteredData,
            currentPageData: this.currentPageData,
            totalRecords: this.totalRecords,
            currentPage: this.currentPage,
            pageSize: this.pageSize,
            isLoading: this.isLoading
        };
    }

    // Cleanup method
    destroy() {
        // Cancel any pending requests
        if (this.requestController) {
            this.requestController.abort();
        }

        // Clear timeouts
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }

        // Clear cache
        this.clearCache();

        // Remove event listeners and DOM elements created by this instance
        const controls = this.table.parentNode.querySelector('.table-controls');
        const pagination = this.table.parentNode.querySelector('.table-pagination');

        if (controls) controls.remove();
        if (pagination) pagination.remove();
    }
}