function postWithAuth(url, payload) {
    return new Promise((resolve, reject) => {
        $.ajax({
            url,
            method: "POST",
            data: JSON.stringify(payload),
            headers: {
                'Authorization': 'Bearer ' + jwtToken,
                'Content-Type': 'application/json'
            },
            noLoader: true,
            success: resolve,
            error: function (xhr) {
                toastr.error("Failed to load data.");
                reject(xhr);
            }
        });
    });
}

async function initializeAutocompleteWithAjaxPromise(inputSelector, tableName, fieldName, isShow = false) {
    const url = apiBaseUrl + "GetDropdownList";
    const payload = { TableName: tableName, FieldName: fieldName };
    const $input = $(inputSelector);

    try {
        const dataArray = await postWithAuth(url, payload);

        $input.autocomplete({
            source: function (request, response) {
                const term = request.term.trim();
                $input.data('autocomplete-raw-data', dataArray);
                $input.data('autocomplete-isshow', isShow);

                const items = term.includes("  ")
                    ? dataArray
                    : dataArray.filter(item => searchInAutocompleteItem(item, term, isShow));

                const formatted = items.length
                    ? items.map(item => formatItem(item, isShow))
                    : [{ label: "No records found", value: "", code: "", originalItem: null }];

                $input.data('autocomplete-formatted-data', formatted);
                response(formatted);
            },
            minLength: 1,
            select: onAutocompleteSelect,
            open: setAutocompleteMaxHeight,
            change: onAutocompleteChange
        });

        $input.on('keydown', function (event) {
            handleAutocompleteTabSelection(event, this);
        });

    } catch (err) {
        console.error("Autocomplete init failed:", err);
    }
}

async function initializeTableAutocompleteWithAjaxPromise(
    inputSelector, tableName, fieldName, fieldShortName, fieldId,
    statusName, searchTerm, filterQuery, joins, isShow = false
) {
    const url = apiBaseUrl + "GetDropdownTableList";
    const payload = {
        TableName: tableName,
        FieldName: fieldName,
        SearchTerm: searchTerm,
        fieldId,
        StatusName: statusName,
        FilterQuery: filterQuery || null,
        Joins: joins || null,
        ...(isShow && { FieldShortName: fieldShortName })
    };

    const $input = $(inputSelector);

    try {
        const dataArray = await postWithAuth(url, payload);

        $input.autocomplete({
            source: function (request, response) {
                const term = request.term.trim();
                $input.data('autocomplete-raw-data', dataArray);
                $input.data('autocomplete-isshow', isShow);

                const items = term.includes("  ")
                    ? dataArray
                    : dataArray.filter(item => searchInItem(item, term, isShow));

                const formatted = items.length
                    ? items.map(item => formatItem(item, isShow))
                    : [{ label: "No records found", value: "", code: "", originalItem: null }];

                $input.data('autocomplete-formatted-data', formatted);
                response(formatted);
            },
            minLength: 1,
            select: onAutocompleteSelect,
            open: setAutocompleteMaxHeight,
            change: onAutocompleteChange
        });

        $input.on('keydown', function (event) {
            handleAutocompleteTabSelection(event, this);
        });

    } catch (err) {
        console.error("Table Autocomplete init failed:", err);
    }
}
