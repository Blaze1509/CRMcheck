// The browser caches successful modules; rejected downloads can be retried on the next action.
let excelJSPromise;
let xlsxPromise;

export function loadExcelJS() {
  if (!excelJSPromise) {
    excelJSPromise = import('exceljs').then(module => module.default || module).catch(error => {
      excelJSPromise = undefined;
      throw error;
    });
  }
  return excelJSPromise;
}

export function loadXLSX() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx').catch(error => {
      xlsxPromise = undefined;
      throw error;
    });
  }
  return xlsxPromise;
}
