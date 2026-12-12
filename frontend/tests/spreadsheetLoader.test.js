import test from 'node:test';
import assert from 'node:assert/strict';
import { loadExcelJS, loadXLSX } from '../src/utils/spreadsheetLoader.js';

test('ExcelJS is shared by concurrent actions and preserves workbook values and formatting', async () => {
  const pending = loadExcelJS();
  assert.equal(pending, loadExcelJS());
  const ExcelJS = await pending;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Calls');
  sheet.addRow(['Customer', 'Count']);
  sheet.addRow(['Audit customer', 42]);
  sheet.getRow(1).font = { bold: true };
  const saved = await workbook.xlsx.writeBuffer();
  const restored = new ExcelJS.Workbook();
  await restored.xlsx.load(saved);
  assert.equal(restored.worksheets[0].getCell('A2').value, 'Audit customer');
  assert.equal(restored.worksheets[0].getCell('B2').value, 42);
  assert.equal(restored.worksheets[0].getRow(1).font.bold, true);
});

test('on-demand XLSX supports existing product export and import operations', async () => {
  const pending = loadXLSX();
  assert.equal(pending, loadXLSX());
  const XLSX = await pending;
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['code', 'configuration'], ['A1', 'Audit configuration'],
  ]), 'Products');
  const saved = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const restored = XLSX.read(saved, { type: 'buffer' });
  assert.deepEqual(XLSX.utils.sheet_to_json(restored.Sheets.Products, { header: 1 }), [
    ['code', 'configuration'], ['A1', 'Audit configuration'],
  ]);
});
