// Enhanced Universal Table Filter with Async Operations and Performance Optimizations
class UniversalTableFilter {
    constructor(tableId, options = {}) {
        this.tableId = tableId;
        this.table = document.getElementById(tableId);

        if (!this.table) {
            throw new Error(`Table with ID '${tableId}' not found`);
        }

        // State management
        this.originalData = [];
        this.filteredData = [];
        this.conditions = [];
        this.groups = [];
        this.conditionCounter = 0;
        this.groupCounter = 0;

        // Configuration options
        this.options = {
            dropdownColumns: [],
            customColumns: [],
            autoDetectDropdowns: true,
            dropdownThreshold: 10,
            enableGrouping: true,
            debounceDelay: 300,
            enableVirtualization: options.enableVirtualization !== false,
            maxCacheSize: options.maxCacheSize || 100,
            ...options
        };

        // Performance optimizations
        this.renderTimeout = null;
        this.filterTimeout = null;
        this.uniqueValuesCache = new Map();
        this.autocompleteInstances = new Map();

        this.columns = [];
        this.uniqueValues = {};

        // Initialize
        this.init();
    }

    async init() {
        try {
            await this.extractColumns();
            await this.storeOriginalData();
            await this.extractUniqueValues();
            this.initializeAutocomplete();
        } catch (error) {
            console.error('Error initializing filter:', error);
            throw error;
        }
    }

    async extractColumns() {
        return new Promise((resolve) => {
            if (this.options.customColumns && this.options.customColumns.length > 0) {
                this.columns = this.options.customColumns.map(col => ({
                    name: col.name || col.column,
                    label: col.label || col.name || col.column,
                    type: col.type || 'text',
                    isDropdown: col.isDropdown || false,
                    dropdownOptions: col.dropdownOptions || []
                }));
            } else {
                const headers = this.table.querySelectorAll('thead th[data-column]');
                this.columns = Array.from(headers).map(th => ({
                    name: th.getAttribute('data-column'),
                    label: th.textContent.trim(),
                    type: th.getAttribute('data-type') || 'text',
                    isDropdown: this.options.dropdownColumns.includes(th.getAttribute('data-column')),
                    dropdownOptions: []
                }));
            }
            resolve();
        });
    }

    async updateColumns(newColumns) {
        this.options.customColumns = newColumns;
        await this.extractColumns();
        await this.storeOriginalData();
        await this.extractUniqueValues();

        if (this.conditions.length > 0) {
            await this.renderAllConditions();
        }
    }

    async extractUniqueValues() {
        return new Promise((resolve) => {
            // Use requestIdleCallback for better performance
            const processColumns = (deadline) => {
                let columnIndex = 0;

                while (columnIndex < this.columns.length && deadline.timeRemaining() > 0) {
                    const column = this.columns[columnIndex];

                    if (!this.uniqueValuesCache.has(column.name)) {
                        const values = new Set();

                        this.originalData.forEach(row => {
                            const value = row[column.name];
                            if (value !== null && value !== undefined && value !== '') {
                                values.add(String(value));
                            }
                        });

                        const uniqueValues = Array.from(values).sort();
                        this.uniqueValues[column.name] = uniqueValues;
                        this.uniqueValuesCache.set(column.name, uniqueValues);

                        // Auto-detect dropdowns
                        if (this.options.autoDetectDropdowns &&
                            uniqueValues.length <= this.options.dropdownThreshold &&
                            uniqueValues.length > 1 &&
                            column.type === 'text') {
                            column.isDropdown = true;
                            column.dropdownOptions = uniqueValues;
                        }

                        if (column.isDropdown && column.dropdownOptions.length === 0) {
                            column.dropdownOptions = uniqueValues;
                        }
                    }

                    columnIndex++;
                }

                if (columnIndex < this.columns.length) {
                    requestIdleCallback(processColumns);
                } else {
                    resolve();
                }
            };

            if (window.requestIdleCallback) {
                requestIdleCallback(processColumns);
            } else {
                // Fallback for browsers that don't support requestIdleCallback
                setTimeout(() => {
                    this.columns.forEach(column => {
                        const values = new Set();
                        this.originalData.forEach(row => {
                            const value = row[column.name];
                            if (value !== null && value !== undefined && value !== '') {
                                values.add(String(value));
                            }
                        });

                        const uniqueValues = Array.from(values).sort();
                        this.uniqueValues[column.name] = uniqueValues;

                        if (this.options.autoDetectDropdowns &&
                            uniqueValues.length <= this.options.dropdownThreshold &&
                            uniqueValues.length > 1 &&
                            column.type === 'text') {
                            column.isDropdown = true;
                            column.dropdownOptions = uniqueValues;
                        }

                        if (column.isDropdown && column.dropdownOptions.length === 0) {
                            column.dropdownOptions = uniqueValues;
                        }
                    });
                    resolve();
                }, 0);
            }
        });
    }

    async storeOriginalData() {
        return new Promise((resolve) => {
            const tbody = this.table.querySelector('tbody');
            if (!tbody) {
                console.warn('Table body not found');
                resolve();
                return;
            }

            // Process data in chunks for better performance
            const rows = Array.from(tbody.querySelectorAll('tr'));
            const chunkSize = 100;
            let processedRows = 0;

            const processChunk = () => {
                const chunk = rows.slice(processedRows, processedRows + chunkSize);

                chunk.forEach((row, index) => {
                    const cells = row.querySelectorAll('td');
                    const rowData = { _rowElement: row, _index: processedRows + index };

                    this.columns.forEach((col, colIndex) => {
                        const dataColumnIndex = colIndex + 1;
                        if (cells[dataColumnIndex]) {
                            let value = cells[dataColumnIndex].textContent.trim();

                            if (col.type === 'integer') {
                                value = parseInt(value) || 0;
                            } else if (col.type === 'date') {
                                value = new Date(value);
                            }

                            rowData[col.name] = value;
                        }
                    });

                    this.originalData.push(rowData);
                });

                processedRows += chunkSize;

                if (processedRows < rows.length) {
                    // Use setTimeout to prevent blocking the UI
                    setTimeout(processChunk, 0);
                } else {
                    this.filteredData = [...this.originalData];
                    resolve();
                }
            };

            processChunk();
        });
    }

    initializeAutocomplete() {
        // Clean up existing instances
        this.autocompleteInstances.clear();
    }

    // Create new group
    async addGroup() {
        this.groupCounter++;
        const groupId = `group_${this.groupCounter}`;

        const group = {
            id: groupId,
            conditions: [],
            logicalOperator: 'AND'
        };

        this.groups.push(group);
        await this.renderAllConditions();
        return groupId;
    }

    // Add condition with async rendering
    async addCondition(groupId = null, operator = 'AND') {
        this.conditionCounter++;
        const conditionId = `condition_${this.conditionCounter}`;

        const condition = {
            id: conditionId,
            column: '',
            operator: 'equal',
            value: '',
            value2: '',
            logicalOperator: operator,
            groupId: groupId
        };

        if (groupId) {
            const group = this.groups.find(g => g.id === groupId);
            if (group) {
                group.conditions.push(condition);
            }
        } else {
            if (this.groups.length === 0) {
                groupId = await this.addGroup();
                condition.groupId = groupId;
                const group = this.groups.find(g => g.id === groupId);
                group.conditions.push(condition);
            } else {
                const firstGroup = this.groups[0];
                condition.groupId = firstGroup.id;
                firstGroup.conditions.push(condition);
            }
        }

        this.conditions.push(condition);
        await this.renderAllConditions();
    }

    async renderAllConditions() {
        return new Promise((resolve) => {
            // Debounce rendering for better performance
            if (this.renderTimeout) {
                clearTimeout(this.renderTimeout);
            }

            this.renderTimeout = setTimeout(async () => {
                const conditionsContainer = document.getElementById('filterConditions');
                if (!conditionsContainer) {
                    resolve();
                    return;
                }

                // Use DocumentFragment for better performance
                const fragment = document.createDocumentFragment();

                for (let groupIndex = 0; groupIndex < this.groups.length; groupIndex++) {
                    const group = this.groups[groupIndex];

                    // Add group separator if not first group
                    if (groupIndex > 0) {
                        const groupOperatorDiv = document.createElement('div');
                        groupOperatorDiv.className = 'group-operator';
                        groupOperatorDiv.innerHTML = `
                            <div class="group-separator">
                                <select class="form-select form-select-sm group-logical-operator" onchange="window.tableFilter.updateGroupOperator('${group.id}', this.value)">
                                    <option value="AND" ${group.logicalOperator === 'AND' ? 'selected' : ''}>AND</option>
                                    <option value="OR" ${group.logicalOperator === 'OR' ? 'selected' : ''}>OR</option>
                                </select>
                            </div>
                        `;
                        fragment.appendChild(groupOperatorDiv);
                    }

                    // Render group
                    const groupDiv = document.createElement('div');
                    groupDiv.className = 'condition-group';
                    groupDiv.id = group.id;
                    groupDiv.innerHTML = `
                        <div class="group-header">
                            <span class="group-title">Group ${groupIndex + 1}</span>
                            <div class="group-actions">
                                <button class="btn btn-sm btn-outline-primary" onclick="window.tableFilter.addConditionToGroup('${group.id}')" title="Add Condition">
                                    <i class="fa fa-plus"></i>
                                </button>
                                ${this.groups.length > 1 ? `<button class="btn btn-sm btn-outline-danger" onclick="window.tableFilter.removeGroup('${group.id}')" title="Delete Group">
                                    <i class="fa fa-trash"></i>
                                </button>` : ''}
                            </div>
                        </div>
                        <div class="group-conditions" id="groupConditions_${group.id}">
                            <!-- Conditions will be rendered here -->
                        </div>
                    `;
                    fragment.appendChild(groupDiv);
                }

                // Clear and append all at once
                conditionsContainer.innerHTML = '';
                conditionsContainer.appendChild(fragment);

                // Render conditions for each group
                for (const group of this.groups) {
                    await this.renderGroupConditions(group);
                }

                resolve();
            }, this.options.debounceDelay);
        });
    }

    async renderGroupConditions(group) {
        return new Promise((resolve) => {
            const groupConditionsContainer = document.getElementById(`groupConditions_${group.id}`);
            if (!groupConditionsContainer) {
                resolve();
                return;
            }

            const fragment = document.createDocumentFragment();

            group.conditions.forEach((condition, conditionIndex) => {
                if (conditionIndex > 0) {
                    const operatorDiv = document.createElement('div');
                    operatorDiv.className = 'condition-operator';
                    operatorDiv.innerHTML = `
                        <select class="form-select form-select-sm condition-logical-operator" onchange="window.tableFilter.updateLogicalOperator('${condition.id}', this.value)">
                            <option value="AND" ${condition.logicalOperator === 'AND' ? 'selected' : ''}>AND</option>
                            <option value="OR" ${condition.logicalOperator === 'OR' ? 'selected' : ''}>OR</option>
                        </select>
                    `;
                    fragment.appendChild(operatorDiv);
                }

                this.renderCondition(condition, fragment);
            });

            groupConditionsContainer.innerHTML = '';
            groupConditionsContainer.appendChild(fragment);

            // Restore values asynchronously
            setTimeout(() => {
                group.conditions.forEach(condition => {
                    this.restoreConditionValues(condition);
                });
                resolve();
            }, 100);
        });
    }

    renderCondition(condition, container) {
        const conditionDiv = document.createElement('div');
        conditionDiv.className = 'filter-condition';
        conditionDiv.id = condition.id;

        conditionDiv.innerHTML = `
            <button class="delete-condition" onclick="window.tableFilter.removeCondition('${condition.id}')" title="Delete Condition">
                <i class="fa fa-times"></i>
            </button>
            
            <div class="row g-2">
                <div class="col-md-3">
                    <label class="form-label">Column</label>
                    <select class="form-select form-select-sm" onchange="window.tableFilter.updateCondition('${condition.id}', 'column', this.value)">
                        <option value="">Select Column</option>
                        ${this.columns.map(col =>
            `<option value="${col.name}" data-type="${col.type}">${col.label}</option>`
        ).join('')}
                    </select>
                </div>
                
                <div class="col-md-3">
                    <label class="form-label">Operator</label>
                    <select class="form-select form-select-sm" id="operator_${condition.id}" onchange="window.tableFilter.updateCondition('${condition.id}', 'operator', this.value)">
                        <option value="equal">Equal</option>
                        <option value="contains">Contains</option>
                        <option value="greater">Greater Than</option>
                        <option value="less">Less Than</option>
                        <option value="between">Between</option>
                    </select>
                </div>
                
                <div class="col-md-6">
                    <label class="form-label">Value</label>
                    <div id="valueContainer_${condition.id}">
                        <input type="text" class="form-control form-control-sm" id="value_${condition.id}" 
                               onchange="window.tableFilter.updateCondition('${condition.id}', 'value', this.value)" placeholder="Enter value">
                    </div>
                </div>
            </div>
        `;

        container.appendChild(conditionDiv);
    }

    async restoreConditionValues(condition) {
        const columnSelect = document.querySelector(`#${condition.id} select`);
        if (columnSelect) {
            columnSelect.value = condition.column;
            const column = this.columns.find(col => col.name === condition.column);
            if (column) {
                await this.updateOperatorOptions(condition.id, column);

                const operatorSelect = document.getElementById(`operator_${condition.id}`);
                if (operatorSelect) {
                    operatorSelect.value = condition.operator;
                }

                await this.updateValueInput(condition.id, column, condition.operator);

                // Restore value after input is created
                setTimeout(() => {
                    const valueInput = document.getElementById(`value_${condition.id}`);
                    if (valueInput && !Array.isArray(condition.value)) {
                        valueInput.value = condition.value;
                    }

                    const value2Input = document.getElementById(`value2_${condition.id}`);
                    if (value2Input) value2Input.value = condition.value2;
                }, 50);
            }
        }
    }

    async updateCondition(conditionId, field, value) {
        const condition = this.conditions.find(c => c.id === conditionId);
        if (!condition) return;

        condition[field] = value;

        if (field === 'column') {
            const column = this.columns.find(col => col.name === value);
            await this.updateOperatorOptions(conditionId, column);
            await this.updateValueInput(conditionId, column, condition.operator);
        }

        if (field === 'operator') {
            const column = this.columns.find(col => col.name === condition.column);
            await this.updateValueInput(conditionId, column, value);
        }
    }

    updateLogicalOperator(conditionId, operator) {
        const condition = this.conditions.find(c => c.id === conditionId);
        if (condition) {
            condition.logicalOperator = operator;
        }
    }

    updateGroupOperator(groupId, operator) {
        const group = this.groups.find(g => g.id === groupId);
        if (group) {
            group.logicalOperator = operator;
        }
    }

    async addConditionToGroup(groupId) {
        await this.addCondition(groupId, 'AND');
    }

    async updateOperatorOptions(conditionId, column) {
        return new Promise((resolve) => {
            const operatorSelect = document.getElementById(`operator_${conditionId}`);
            if (!operatorSelect) {
                resolve();
                return;
            }

            let options = '<option value="equal">Equal</option>';

            if (column && column.isDropdown) {
                options += '<option value="in">In (Multiple Select)</option>';
            } else {
                options += '<option value="contains">Contains</option>';

                if (column && (column.type === 'integer' || column.type === 'date')) {
                    options += '<option value="greater">Greater Than</option>';
                    options += '<option value="less">Less Than</option>';
                    options += '<option value="between">Between</option>';
                }
            }

            operatorSelect.innerHTML = options;
            resolve();
        });
    }

    async updateValueInput(conditionId, column, operator) {
        return new Promise((resolve) => {
            const valueContainer = document.getElementById(`valueContainer_${conditionId}`);
            if (!valueContainer) {
                resolve();
                return;
            }

            // Clean up existing autocomplete
            if (this.autocompleteInstances.has(conditionId)) {
                this.autocompleteInstances.get(conditionId).destroy();
                this.autocompleteInstances.delete(conditionId);
            }

            if (operator === 'between') {
                const inputType = this.getInputType(column);
                valueContainer.innerHTML = `
                    <div class="between-inputs">
                        <input type="${inputType}" class="form-control form-control-sm" id="value_${conditionId}" 
                               onchange="window.tableFilter.updateCondition('${conditionId}', 'value', this.value)" placeholder="From">
                        <span class="between-separator">to</span>
                        <input type="${inputType}" class="form-control form-control-sm" id="value2_${conditionId}" 
                               onchange="window.tableFilter.updateCondition('${conditionId}', 'value2', this.value)" placeholder="To">
                    </div>
                `;
            } else if (operator === 'in' && column && column.isDropdown) {
                valueContainer.innerHTML = `
                    <div class="autocomplete-container">
                        <input type="text" class="form-control form-control-sm" id="value_${conditionId}" 
                               placeholder="Type to search and select multiple..." readonly>
                        <div class="selected-values" id="selectedValues_${conditionId}"></div>
                        <div class="autocomplete-dropdown" id="dropdown_${conditionId}" style="display: none;">
                            ${column.dropdownOptions.map(option =>
                    `<div class="autocomplete-item" data-value="${option}">${option}</div>`
                ).join('')}
                        </div>
                    </div>
                `;
                this.initializeMultiSelectAutocomplete(conditionId, column.dropdownOptions);
            } else if (column && column.isDropdown) {
                valueContainer.innerHTML = `
                    <div class="autocomplete-container">
                        <input type="text" class="form-control form-control-sm" id="value_${conditionId}" 
                               placeholder="Type to search..." onchange="window.tableFilter.updateCondition('${conditionId}', 'value', this.value)">
                        <div class="autocomplete-dropdown" id="dropdown_${conditionId}" style="display: none;">
                            ${column.dropdownOptions.map(option =>
                    `<div class="autocomplete-item" data-value="${option}">${option}</div>`
                ).join('')}
                        </div>
                    </div>
                `;
                this.initializeSingleSelectAutocomplete(conditionId, column.dropdownOptions);
            } else {
                const inputType = this.getInputType(column);
                valueContainer.innerHTML = `
                    <input type="${inputType}" class="form-control form-control-sm" id="value_${conditionId}" 
                           onchange="window.tableFilter.updateCondition('${conditionId}', 'value', this.value)" placeholder="Enter value">
                `;
            }

            resolve();
        });
    }

    // Enhanced autocomplete with better performance
    initializeSingleSelectAutocomplete(conditionId, options) {
        const input = document.getElementById(`value_${conditionId}`);
        const dropdown = document.getElementById(`dropdown_${conditionId}`);

        if (!input || !dropdown) return;

        let filteredOptions = [...options];
        let selectedValue = '';

        const updateDropdown = (searchTerm = '') => {
            filteredOptions = options.filter(option =>
                option.toLowerCase().includes(searchTerm.toLowerCase())
            );

            // Use DocumentFragment for better performance
            const fragment = document.createDocumentFragment();
            filteredOptions.forEach(option => {
                const item = document.createElement('div');
                item.className = 'autocomplete-item';
                item.setAttribute('data-value', option);
                item.textContent = option;
                fragment.appendChild(item);
            });

            dropdown.innerHTML = '';
            dropdown.appendChild(fragment);
        };

        const showDropdown = () => {
            dropdown.style.display = 'block';
            updateDropdown(input.value);
        };

        const hideDropdown = () => {
            setTimeout(() => {
                dropdown.style.display = 'none';
            }, 150);
        };

        input.addEventListener('focus', showDropdown);
        input.addEventListener('blur', hideDropdown);
        input.addEventListener('input', (e) => {
            showDropdown();
            updateDropdown(e.target.value);
        });

        dropdown.addEventListener('click', (e) => {
            if (e.target.classList.contains('autocomplete-item')) {
                const value = e.target.getAttribute('data-value');
                input.value = value;
                selectedValue = value;
                this.updateCondition(conditionId, 'value', value);
                hideDropdown();
            }
        });

        this.autocompleteInstances.set(conditionId, {
            destroy: () => {
                input.removeEventListener('focus', showDropdown);
                input.removeEventListener('blur', hideDropdown);
                input.removeEventListener('input', updateDropdown);
            }
        });
    }

    initializeMultiSelectAutocomplete(conditionId, options) {
        const input = document.getElementById(`value_${conditionId}`);
        const dropdown = document.getElementById(`dropdown_${conditionId}`);
        const selectedContainer = document.getElementById(`selectedValues_${conditionId}`);

        if (!input || !dropdown || !selectedContainer) return;

        let selectedValues = [];
        let filteredOptions = [...options];

        const updateDropdown = (searchTerm = '') => {
            filteredOptions = options.filter(option =>
                option.toLowerCase().includes(searchTerm.toLowerCase()) &&
                !selectedValues.includes(option)
            );

            const fragment = document.createDocumentFragment();
            filteredOptions.forEach(option => {
                const item = document.createElement('div');
                item.className = 'autocomplete-item';
                item.setAttribute('data-value', option);
                item.textContent = option;
                fragment.appendChild(item);
            });

            dropdown.innerHTML = '';
            dropdown.appendChild(fragment);
        };

        const updateSelectedDisplay = () => {
            const fragment = document.createDocumentFragment();
            selectedValues.forEach(value => {
                const tag = document.createElement('span');
                tag.className = 'selected-tag';
                tag.innerHTML = `
                    ${value} 
                    <button type="button" class="remove-tag" data-value="${value}">×</button>
                `;
                fragment.appendChild(tag);
            });

            selectedContainer.innerHTML = '';
            selectedContainer.appendChild(fragment);

            this.updateCondition(conditionId, 'value', selectedValues);
        };

        const showDropdown = () => {
            dropdown.style.display = 'block';
            updateDropdown('');
        };

        const hideDropdown = () => {
            setTimeout(() => {
                dropdown.style.display = 'none';
            }, 150);
        };

        input.addEventListener('focus', showDropdown);
        input.addEventListener('blur', hideDropdown);
        input.addEventListener('input', (e) => {
            showDropdown();
            updateDropdown(e.target.value);
        });

        dropdown.addEventListener('click', (e) => {
            if (e.target.classList.contains('autocomplete-item')) {
                const value = e.target.getAttribute('data-value');
                if (!selectedValues.includes(value)) {
                    selectedValues.push(value);
                    updateSelectedDisplay();
                    input.value = '';
                    updateDropdown('');
                }
            }
        });

        selectedContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('remove-tag')) {
                const value = e.target.getAttribute('data-value');
                selectedValues = selectedValues.filter(v => v !== value);
                updateSelectedDisplay();
                updateDropdown('');
            }
        });

        this.autocompleteInstances.set(conditionId, {
            destroy: () => {
                input.removeEventListener('focus', showDropdown);
                input.removeEventListener('blur', hideDropdown);
                selectedContainer.innerHTML = '';
            }
        });
    }

    getInputType(column) {
        if (!column) return 'text';

        switch (column.type) {
            case 'integer':
                return 'number';
            case 'date':
                return 'datetime-local';
            default:
                return 'text';
        }
    }

    async removeCondition(conditionId) {
        const conditionIndex = this.conditions.findIndex(c => c.id === conditionId);
        if (conditionIndex === -1) return;

        const condition = this.conditions[conditionIndex];
        const group = this.groups.find(g => g.id === condition.groupId);

        if (group) {
            group.conditions = group.conditions.filter(c => c.id !== conditionId);

            if (group.conditions.length === 0) {
                await this.removeGroup(group.id);
                return;
            }
        }

        this.conditions.splice(conditionIndex, 1);

        // Clean up autocomplete
        if (this.autocompleteInstances.has(conditionId)) {
            this.autocompleteInstances.get(conditionId).destroy();
            this.autocompleteInstances.delete(conditionId);
        }

        await this.renderAllConditions();
    }

    async removeGroup(groupId) {
        const groupIndex = this.groups.findIndex(g => g.id === groupId);
        if (groupIndex === -1) return;

        const group = this.groups[groupIndex];

        // Remove all conditions in this group
        group.conditions.forEach(condition => {
            const conditionIndex = this.conditions.findIndex(c => c.id === condition.id);
            if (conditionIndex > -1) {
                this.conditions.splice(conditionIndex, 1);
            }

            // Clean up autocomplete
            if (this.autocompleteInstances.has(condition.id)) {
                this.autocompleteInstances.get(condition.id).destroy();
                this.autocompleteInstances.delete(condition.id);
            }
        });

        this.groups.splice(groupIndex, 1);
        await this.renderAllConditions();
    }

    async applyFilter() {
        return new Promise((resolve) => {
            // Debounce filter application
            if (this.filterTimeout) {
                clearTimeout(this.filterTimeout);
            }

            this.filterTimeout = setTimeout(() => {
                if (this.groups.length === 0) {
                    this.filteredData = [...this.originalData];
                } else {
                    this.filteredData = this.originalData.filter(row => {
                        return this.evaluateGroups(row);
                    });
                }

                this.renderTable();
                resolve();
            }, this.options.debounceDelay);
        });
    }

    evaluateGroups(row) {
        if (this.groups.length === 0) return true;

        let result = this.evaluateGroup(row, this.groups[0]);

        for (let i = 1; i < this.groups.length; i++) {
            const group = this.groups[i];
            const groupResult = this.evaluateGroup(row, group);

            if (group.logicalOperator === 'AND') {
                result = result && groupResult;
            } else {
                result = result || groupResult;
            }
        }

        return result;
    }

    evaluateGroup(row, group) {
        if (group.conditions.length === 0) return true;

        let result = this.evaluateCondition(row, group.conditions[0]);

        for (let i = 1; i < group.conditions.length; i++) {
            const condition = group.conditions[i];
            const conditionResult = this.evaluateCondition(row, condition);

            if (condition.logicalOperator === 'AND') {
                result = result && conditionResult;
            } else {
                result = result || conditionResult;
            }
        }

        return result;
    }

    evaluateCondition(row, condition) {
        if (!condition.column || (!condition.value && condition.operator !== 'in')) return true;

        const columnValue = row[condition.column];
        const filterValue = this.convertValue(condition.value, this.getColumnType(condition.column));
        const filterValue2 = condition.value2 ? this.convertValue(condition.value2, this.getColumnType(condition.column)) : null;

        switch (condition.operator) {
            case 'equal':
                return columnValue == filterValue;
            case 'contains':
                return String(columnValue).toLowerCase().includes(String(filterValue).toLowerCase());
            case 'greater':
                return columnValue > filterValue;
            case 'less':
                return columnValue < filterValue;
            case 'between':
                return filterValue2 !== null && columnValue >= filterValue && columnValue <= filterValue2;
            case 'in':
                if (Array.isArray(condition.value)) {
                    return condition.value.length > 0 && condition.value.includes(String(columnValue));
                }
                return String(columnValue) === String(condition.value);
            default:
                return true;
        }
    }

    getColumnType(columnName) {
        const column = this.columns.find(col => col.name === columnName);
        return column ? column.type : 'text';
    }

    convertValue(value, type) {
        switch (type) {
            case 'integer':
                return parseInt(value) || 0;
            case 'date':
                return new Date(value);
            default:
                return value;
        }
    }

    renderTable() {
        const tbody = this.table.querySelector('tbody');
        if (!tbody) return;

        // Use DocumentFragment for better performance
        const fragment = document.createDocumentFragment();

        this.filteredData.forEach((row, index) => {
            const newRow = row._rowElement.cloneNode(true);
            const firstCell = newRow.querySelector('td');
            if (firstCell) {
                firstCell.textContent = index + 1;
            }
            fragment.appendChild(newRow);
        });

        tbody.innerHTML = '';
        tbody.appendChild(fragment);
    }

    async clearFilter() {
        // Clean up all autocomplete instances
        this.autocompleteInstances.forEach(instance => {
            instance.destroy();
        });
        this.autocompleteInstances.clear();

        this.conditions = [];
        this.groups = [];
        this.conditionCounter = 0;
        this.groupCounter = 0;

        const conditionsContainer = document.getElementById('filterConditions');
        if (conditionsContainer) {
            conditionsContainer.innerHTML = '';
        }

        this.filteredData = [...this.originalData];
        this.renderTable();
    }

    // Performance optimization methods
    optimizeCache() {
        if (this.uniqueValuesCache.size > this.options.maxCacheSize) {
            // Remove oldest entries
            const entries = Array.from(this.uniqueValuesCache.entries());
            const toRemove = entries.slice(0, entries.length - this.options.maxCacheSize);
            toRemove.forEach(([key]) => {
                this.uniqueValuesCache.delete(key);
            });
        }
    }

    // Cleanup method
    destroy() {
        // Clear all timeouts
        if (this.renderTimeout) {
            clearTimeout(this.renderTimeout);
        }
        if (this.filterTimeout) {
            clearTimeout(this.filterTimeout);
        }

        // Clean up all autocomplete instances
        this.autocompleteInstances.forEach(instance => {
            instance.destroy();
        });
        this.autocompleteInstances.clear();

        // Clear caches
        this.uniqueValuesCache.clear();

        // Reset state
        this.conditions = [];
        this.groups = [];
        this.originalData = [];
        this.filteredData = [];
    }
}

// Global instance
let tableFilter;

// Enhanced global functions with async support
async function toggleFilter() {
    const filterDiv = document.getElementById('filterDiv');
    if (filterDiv) {
        const isVisible = filterDiv.style.display !== 'none';
        filterDiv.style.display = isVisible ? 'none' : 'block';
    }
}

async function addCondition() {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.addCondition();
}

async function addConditionToGroup(groupId) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.addConditionToGroup(groupId);
}

async function addGroup() {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.addGroup();
}

async function removeCondition(conditionId) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.removeCondition(conditionId);
}

async function removeGroup(groupId) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.removeGroup(groupId);
}

async function updateCondition(conditionId, field, value) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.updateCondition(conditionId, field, value);
}

function updateLogicalOperator(conditionId, operator) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    tableFilter.updateLogicalOperator(conditionId, operator);
}

function updateGroupOperator(groupId, operator) {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    tableFilter.updateGroupOperator(groupId, operator);
}

async function applyFilter() {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.applyFilter();
}

async function clearFilter() {
    if (!tableFilter) {
        console.error('Table filter not initialized');
        return;
    }
    await tableFilter.clearFilter();
}