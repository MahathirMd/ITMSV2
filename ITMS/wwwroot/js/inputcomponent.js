// Utilities to create components
const createInputGroup = (
    id, customClass, type, placeholder, isRequired, isMandatory, autocomplete,
    maxlength, isReadonly, isDisabled, isMinDisabled, isMinDateRequired,
    min, max, showLabel = true, isBordered = true, iconClass = ''
) => {
    const requiredAttr = isRequired ? 'required' : '';
    const mandatorySpan = isMandatory ? '<span style="color:red;"> &nbsp; * </span>' : '';
    const autocompleteAttr = autocomplete ? 'on' : 'off';
    const selectStyleClass = autocomplete ? 'select-style' : '';
    const dropdownArrow = autocomplete ? '<div class="select-arrow"></div>' : '';

    let readonlyAttr = isReadonly ? 'readonly' : '';
    let disabledAttr = isDisabled ? 'disabled' : '';
    let additionalStyles = '';

    if (type === 'date' && (isReadonly || isDisabled)) {
        additionalStyles = 'pointer-events: none; background-color: #e9ecef; cursor: not-allowed;' + (isDisabled ? ' opacity: 0.6;' : '');
        customClass += isReadonly ? ' date-readonly' : '';
        customClass += isDisabled ? ' date-disabled' : '';
        readonlyAttr = '';
        disabledAttr = '';
    }

    let minDateAttr = '';
    if (type === 'date' && (isMinDisabled || isMinDateRequired)) {
        const today = new Date().toISOString().split('T')[0];
        minDateAttr = `min="${today}"`;
    }

    let extras = '';
    if (type === 'number') {
        if (min != null && min !== 0) extras += ` min="${min}"`;
        if (max != null && max !== 0) extras += ` max="${max}"`;
    } else {
        extras += maxlength ? ` maxlength="${maxlength}"` : '';
    }

    let eventHandlers = '';
    if (autocomplete) {
        eventHandlers = `onclick="handleAutocompleteClick(this)" onkeydown="handleAutocompleteKeydown(event, this)" onfocus="handleAutocompleteFocus(this)"`;
    } else if (type === 'date' && !isReadonly && !isDisabled) {
        eventHandlers = `onclick="handleDateClick(this)" onfocus="handleDateClick(this)" onchange="handleDateChange(this)" onkeydown="handleDateKeydown(event, this)"`;
    }

    const styleAttr = additionalStyles ? `style="${additionalStyles}"` : '';
    const borderedClass = isBordered ? 'itms-input' : 'itms-input-no-border';
    const borderedGroupClass = isBordered ? 'itms-input-group' : 'itms-input-no-border-group';
    const inputPlaceholder = showLabel ? '' : placeholder;

    // Icon HTML for label
    const iconHtml = iconClass ? `<i class="${iconClass}" style="margin-right: 5px;" aria-hidden="true"></i>` : '';
    const labelHtml = showLabel ? `<label ${id ? `for="${id}"` : ''} class="itms-label">${iconHtml}${placeholder} ${mandatorySpan}</label>` : '';
    const inputIconClass = iconClass ? 'input-with-icon' : '';

    // Icon inside input (for placeholder area)
    const inputIconHtml = showLabel?'':(iconClass ? `<i class="input-placeholder-icon ${iconClass}" aria-hidden="true"></i>` : '');

    return `
    <div class="form-group ${borderedGroupClass} ${inputIconClass}">
      ${inputIconHtml}
      <input ${id ? `id="${id}"` : ''} class="form-control ${borderedClass} ${customClass} ${selectStyleClass}"
             type="${type}" ${extras} placeholder="${inputPlaceholder}"
             data-code="" ${requiredAttr} ${readonlyAttr} ${disabledAttr}
             autocomplete="${autocompleteAttr}" ${minDateAttr} ${styleAttr} ${eventHandlers}>
      ${labelHtml}
      ${dropdownArrow}
    </div>
  `;
};

const createTextareaGroup = (
    id, customClass = '', placeholder = '', isRequired = false,
    isMandatory = false, rows = 3, defaultValue = ''
) => {
    const requiredAttr = isRequired ? 'required' : '';
    const mandatorySpan = isMandatory ? '<span class="gl-form-asterisk">*</span>' : '';
    const safePlaceholder = placeholder || '';

    return `
    <div class="form-group itms-input-group">
      <textarea id="${id}" class="form-control itms-input ${customClass}" rows="${rows}" ${requiredAttr}>${defaultValue}</textarea>
      <label for="${id}" class="itms-label">${safePlaceholder} ${mandatorySpan}</label>
    </div>
  `;
};

const createdropdownGroup = (
    id, customClass, placeholder, isRequired, isMandatory,
    isMultiple, options = [], selected = null, onchange = '', hasnone = false
) => {
    const requiredAttr = isRequired ? 'required' : '';
    const multipleAttr = isMultiple ? 'multiple' : '';
    const mandatorySpan = isMandatory ? '<span style="color:red;"> &nbsp; * </span>' : '';
    const onchangeAttr = onchange ? `onchange="${onchange}"` : '';

    let optionsHtml = [];

    if (hasnone) {
        const noneSelectedAttr = selected === null || selected === '' ? 'selected' : '';
        optionsHtml.push(`<option value="" disabled ${noneSelectedAttr}>None</option>`);
    }

    const optionItems = options.map(opt => {
        const selectedAttr = selected == opt.value ? 'selected' : '';
        return `<option value="${opt.value}" ${selectedAttr}>${opt.text}</option>`;
    });

    optionsHtml = [...optionsHtml, ...optionItems];
    const hasValueClass = optionsHtml.length > 0 ? 'has-value' : '';

    return `
    <div class="form-group itms-input-group">
      <select id="${id}" class="form-control itms-input ${customClass} ${hasValueClass} styled-dropdown" ${requiredAttr} ${multipleAttr} ${onchangeAttr}
          onfocus="this.classList.add('has-value')" 
          onblur="if (!this.value && this.options.length > 1) this.classList.remove('has-value')">
        ${optionsHtml.join('\n')}
      </select>
      <label for="${id}" class="itms-label" onclick="document.getElementById('${id}').focus(); document.getElementById('${id}').click();">
        ${placeholder} ${mandatorySpan}
      </label>
    </div>
  `;
};

// Initialize components dynamically
const initializeInputComponents = async (context = document) => {
    const promises = [];

    $(context).find('.ITMSInput').each(function () {
        const el = $(this);
        if (el.data('initialized')) return;

        const inputHtml = createInputGroup(
            el.data('id'),
            el.data('class'),
            el.data('type'),
            el.data('placeholder'),
            el.data('required') === true || el.data('required') === 'true',
            el.attr('data-mandatory') === 'true',
            el.data('autocomplete'),
            el.data('maxlength'),
            el.attr('data-readonly') === 'true',
            el.attr('data-disabled') === 'true',
            el.data('mindisabled') === true || el.data('mindisabled') === 'true',
            el.data('mindaterequired') === true || el.data('mindaterequired') === 'true',
            el.data('min'),
            el.data('max'),
            el.data('showlabel') === true || el.data('showlabel') === 'true',
            el.data('isbordered') === true || el.data('isbordered') === 'true',
            el.data('iconclass')
        );

        el.append(inputHtml);
        el.data('initialized', true);
    });

    $(context).find('.ITMSTextarea').each(function () {
        const el = $(this);
        if (el.data('initialized')) return;

        const textareaHtml = createTextareaGroup(
            el.data('id'), el.data('class') || '', el.data('placeholder') || '',
            el.data('required') === true || el.data('required') === 'true',
            el.data('mandatory') === true || el.data('mandatory') === 'true',
            el.data('rows') || 3, el.data('default') || ''
        );

        el.append(textareaHtml);
        el.data('initialized', true);
    });

    $(context).find('.ITMSDropdown').each(function () {
        const el = $(this);
        if (el.data('initialized')) return;

        let options = el.data('options');
        if (typeof options === 'string') {
            try {
                options = JSON.parse(options);
            } catch (e) {
                console.warn('Invalid JSON in data-options for', el.data('id'));
                options = [];
            }
        }

        const dropdownHtml = createdropdownGroup(
            el.data('id'), el.data('class'), el.data('placeholder'),
            el.data('required') === true || el.data('required') === 'true',
            el.data('mandatory') === true || el.data('mandatory') === 'true',
            el.data('multiple') === true || el.data('multiple') === 'true',
            options || [], el.data('selected'), el.data('onchange'),
            el.data('hasnone') === true || el.data('hasnone') === 'true'
        );

        el.append(dropdownHtml);
        el.data('initialized', true);
    });

    await Promise.all(promises);
    inputComponentDeferredResolve();
};

// Replace $.Deferred with native Promise
let inputComponentDeferredPromise;
let inputComponentDeferredResolve;
{
    const d = new Promise((resolve) => {
        inputComponentDeferredResolve = resolve;
    });
    inputComponentDeferredPromise = d;
}
window.inputComponentDeferred = inputComponentDeferredPromise;

// Init handlers
const initializeHandlers = () => {
    $(document).on('click', '.select-style', e => handleAutocompleteClick(e.currentTarget));
    $(document).on('focus', '.select-style', e => handleAutocompleteFocus(e.currentTarget));
    $(document).on('keydown', '.select-style', e => handleAutocompleteKeydown(e, e.currentTarget));
    $(document).on('change', 'input[type="date"]', e => handleDateChange(e.currentTarget));
    $(document).on('keydown', 'input[type="date"]', e => handleDateKeydown(e, e.currentTarget));
    $(document).on('click', e => {
        if (!$(e.target).is('input[type="date"]')) $('input[type="date"]').blur();
    });
    $(document).on('click', 'input[type="date"]', e => e.stopPropagation());

    $(document).on('input change', '.itms-input', function () {
        $(this).toggleClass('has-value', !!$(this).val());
    });

    $('.itms-input').each(function () {
        if ($(this).val()) $(this).addClass('has-value');
    });
};

const injectDateStyles = () => {
    const style = document.createElement('style');
    style.textContent = `
    input[type="date"]:not(:focus):not(:valid) { color: transparent; }
    input[type="date"]:focus, input[type="date"]:valid { color: initial; }
    input[type="date"]::-webkit-calendar-picker-indicator {
      cursor: pointer; opacity: 0.6;
    }
    input[type="date"]:hover::-webkit-calendar-picker-indicator {
      opacity: 1;
    }
    input[type="date"]:focus {
      outline: none;
      border-color: #007bff;
      box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25);
    }
  `;
    document.head.appendChild(style);
};

// Autocomplete handlers
const handleAutocompleteClick = element => {
    const $input = $(element);
    const currentValue = $input.val().trim();

    if (!$input.data('ui-autocomplete')) {
        console.warn('Autocomplete is not initialized on this input!');
        return;
    }

    if (currentValue === '') {
        $input.val('  ').autocomplete('search', '  ');
        setTimeout(() => { if ($input.val() === '  ') $input.val(''); }, 100);
    } else {
        $input.autocomplete('search', currentValue);
    }
};

const handleAutocompleteFocus = element => {
    const input = $(element);
    const currentValue = input.val().trim();
    currentValue === '' ? handleAutocompleteClick(element) : input.autocomplete('search', currentValue);
};

const handleAutocompleteKeydown = (event, element) => {
    if (event.code === 'Space') {
        const currentValue = element.value.trim();

        if (!element.lastSpaceTime) {
            element.lastSpaceTime = Date.now();
        } else {
            const timeDiff = Date.now() - element.lastSpaceTime;
            if (timeDiff < 300) {
                event.preventDefault();
                const $input = $(element);

                if (currentValue === '') {
                    $input.val('  ').autocomplete('search', '  ');
                    setTimeout(() => { if ($input.val() === '  ') $input.val(''); }, 100);
                } else {
                    $input.autocomplete('search', currentValue);
                }

                element.lastSpaceTime = null;
            } else {
                element.lastSpaceTime = Date.now();
            }
        }
    } else {
        element.lastSpaceTime = null;
    }
};

// Date input handlers
const handleDateChange = input => {
    $(input).trigger('dateChanged');
    setTimeout(() => moveToNextInput(input), 100);
};

const handleDateKeydown = (event, input) => {
    if (event.key === 'Tab' || event.key === 'Enter') {
        event.preventDefault();
        event.shiftKey ? moveToPreviousInput(input) : moveToNextInput(input);
    } else if (event.key === 'Escape') {
        input.blur();
        setTimeout(() => moveToNextInput(input), 100);
    }
};

const moveToNextInput = currentInput => {
    const elements = getFocusableElements();
    const index = elements.indexOf(currentInput);
    if (index >= 0 && index < elements.length - 1) {
        const next = elements[index + 1];
        next.focus();
        if (next.type === 'date') handleDateClick(next);
    }
};

const moveToPreviousInput = currentInput => {
    const elements = getFocusableElements();
    const index = elements.indexOf(currentInput);
    if (index > 0) {
        const prev = elements[index - 1];
        prev.focus();
        if (prev.type === 'date') handleDateClick(prev);
    }
};

const handleDateClick = input => {
    $(input).off('blur.datepicker');
    input.focus();
    if (typeof input.showPicker === 'function') {
        try {
            input.showPicker();
        } catch {
            console.log('showPicker not supported or failed');
        }
    }
};

const getFocusableElements = () => {
    const selectors = [
        'input:not([disabled]):not([type="hidden"])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        'button:not([disabled])',
        'a[href]',
        '[tabindex]:not([tabindex="-1"])'
    ];
    return [...document.querySelectorAll(selectors.join(','))].filter(el =>
        el.offsetWidth > 0 && el.offsetHeight > 0
    );
};

const validateData = async () => {
    let isValid = true;

    $('.ITMSInput').each(function () {
        const container = $(this);
        const input = container.find('input');
        const value = input.val()?.trim() || '';

        const isRequired = container.data('required') === true || container.data('required') === 'true';
        const isEmail = container.data('isemail') === true || container.data('isemail') === 'true';
        const isPhone = container.data('isphone') === true || container.data('isphone') === 'true';
        const type = container.data('type');
        const name = container.data('placeholder');

        let error = '';

        // Required validation
        if (isRequired && !value) {
            error = name + ' is required.';
            
        }

        // Type-based validation
        else if (type === 'number' && value && isNaN(value)) {
            error = 'Only numeric values are allowed.';
        }

        // Email formatinitializeHandlers
        else if (isEmail && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            error = 'Invalid email address.';
        }

        // Phone format
        else if (isPhone && value && !/^\d{10}$/.test(value)) {
            error = 'Invalid phone number (10 digits only).';
        }

        // Set or clear error state
        if (error) {
            isValid = false;
            container.addClass('itms-error');
            input.attr('title', error); // Tooltip
            toastr.error(error);
        } else {
            container.removeClass('itms-error');
            input.removeAttr('title');
        }
    });

    return isValid;
};


