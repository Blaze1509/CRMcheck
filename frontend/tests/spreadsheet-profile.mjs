// A11 profile: wall time and longest event-loop block of the real export/import utilities at representative sizes.
// Node runs the same V8 + library code as the browser main thread; the browser download step is stubbed.
// Usage (from frontend/): node tests/spreadsheet-profile.mjs [sizes=1000,5000]
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.window = { URL: { createObjectURL: () => 'blob:lab', revokeObjectURL() {} } };
globalThis.document = { createElement: () => ({ click() {}, remove() {}, set href(v) {}, set download(v) {} }), body: { appendChild() {}, removeChild() {} } };
const { exportCallsToExcel, exportOrdersToExcel, exportSalesEntriesToExcel } = await import('../src/utils/excelExport.js');
const { loadXLSX } = await import('../src/utils/spreadsheetLoader.js');
const { parseSalesEntryExcel } = await import('../src/utils/salesExcelUtil.js').catch(() => ({}));

const sizes = (process.argv[2] || '1000,5000').split(',').map(Number);
const iso = i => new Date(Date.UTC(2026, 10, 1) + i * 3600_000).toISOString();
const measure = async (label, fn) => {
  const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
  const start = performance.now(); await fn(); const ms = performance.now() - start;
  h.disable();
  return { label, wallMs: Math.round(ms), longestBlockMs: Math.round(h.max / 1e6) };
};
const results = [];
for (const n of sizes) {
  const calls = Array.from({ length: n }, (_, i) => ({ id: i, customerName: `Customer ${i}`, phone: `9${String(i).padStart(9, '0')}`, email: null, address: 'Addr', problem: 'Problem text', category: 'Laptop', status: 'COMPLETED', createdBy: 'host', createdAt: iso(i), assignedTo: 'eng', completedAt: iso(i), remark: 'done', engineerRemark: 'note', callCount: 1 }));
  const orders = Array.from({ length: n }, (_, i) => ({ id: i, orderRemark: `Order ${i}`, status: 'BILLED', createdBy: 'sales', createdAt: iso(i), calledBy: 'x', brandName: 'B', salesEntry: { firmName: `Firm ${i}`, city: 'Surat', area: 'A', gstNo: 'G', contactPerson1Name: 'C', contactPerson1Number: '9' }, holds: [{ heldBy: 'acct', heldAt: iso(i), remark: 'hold' }] }));
  const entries = Array.from({ length: n }, (_, i) => ({ id: i, firmName: `Firm ${i}`, gstNo: `G${i}`, contactPerson1Name: 'C', contactPerson1Number: '9', address: 'A', city: 'Surat', area: 'Z', pincode: '000000', createdBy: 'sales', createdAt: iso(i), visitCount: 2, callCount: 1 }));
  const logs = Array.from({ length: n * 3 }, (_, i) => ({ id: i, salesEntryId: i % n, logType: i % 2 ? 'CALL' : 'VISIT', loggedBy: 'sales', loggedAt: iso(i), remark: 'r', salesEntry: { firmName: `Firm ${i % n}`, city: 'Surat', area: 'Z', gstNo: `G${i % n}` } }));
  results.push({ rows: n, ...(await measure(`calls export`, () => exportCallsToExcel(calls))) });
  results.push({ rows: n, ...(await measure(`orders export`, () => exportOrdersToExcel(orders))) });
  results.push({ rows: n, ...(await measure(`sales export (+${n * 3} logs)`, () => exportSalesEntriesToExcel(entries, logs))) });
  if (parseSalesEntryExcel) {
    const XLSX = await loadXLSX();
    const sheet = XLSX.utils.json_to_sheet(entries.map(e => ({ 'Firm Name': e.firmName, 'GST No': `24ABCDE${String(e.id % 10000).padStart(4, '0')}F1Z5`, 'Contact Person 1 Name': 'C', 'Contact Person 1 Number': '9000000000', Address: 'A', City: 'Surat', Area: 'Z', Pincode: '395001' })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, sheet, 'Sheet1');
    const file = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'import.xlsx');
    results.push({ rows: n, ...(await measure('sales import parse', () => parseSalesEntryExcel(file))) });
  }
}
console.table(results);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'performance-audit', `spreadsheet-profile-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(out, JSON.stringify({ date: new Date().toISOString(), node: process.version, environment: 'Node (same V8/library code as the browser main thread; download stubbed); desktop CPU', results }, null, 2), { flag: 'wx' });
console.log('saved', out);
