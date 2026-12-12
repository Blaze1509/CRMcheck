import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSalesActivityIndex } from '../src/utils/salesActivity.js';
const logs = [
  { salesEntryId: 1, logType: 'VISIT', loggedBy: 'Alice', loggedAt: '2026-12-12T12:00:00Z' },
  { salesEntryId: 1, logType: 'CALL', loggedBy: 'Bob', loggedAt: '2026-12-13T12:00:00Z' },
  { salesEntryId: 1, logType: 'VISIT', loggedBy: 'Bob', loggedAt: '2026-12-13T12:00:00Z' },
  { salesEntryId: 2, logType: 'CALL', loggedBy: 'Alice', loggedAt: '2026-12-12T12:00:00Z' },
];
function inRange(value, startDate, endDate) {
  const date = new Date(value);
  if (startDate) { const start = new Date(startDate); start.setHours(0,0,0,0); if (date < start) return false; }
  if (endDate) { const end = new Date(endDate); end.setHours(23,59,59,999); if (date > end) return false; }
  return true;
}
test('activity index preserves all existing user/date count and visit/call filter combinations', () => {
  for (const entryFilter of ['ALL','CREATED_BY','VISITED_BY','CALLED_BY']) {
    for (const salesExecutiveFilter of ['ALL','Alice','Bob','Nobody']) {
      for (const [startDate,endDate] of [['',''],['2026-12-12',''],['','2026-12-12'],['2026-12-12','2026-12-12']]) {
        const index=buildSalesActivityIndex(logs,{entryFilter,salesExecutiveFilter,startDate,endDate});
        for (const id of [1,2,3]) {
          for (const type of ['VISIT','CALL']) {
            const expected=logs.filter(l=>l.salesEntryId===id&&l.logType===type&&(entryFilter==='CREATED_BY'||salesExecutiveFilter==='ALL'||l.loggedBy===salesExecutiveFilter)&&inRange(l.loggedAt,startDate,endDate)).length;
            assert.equal(index.get(id)?.[type==='VISIT'?'visitCount':'callCount']||0,expected);
            const matches=logs.some(l=>l.salesEntryId===id&&l.logType===type&&(salesExecutiveFilter==='ALL'||l.loggedBy===salesExecutiveFilter)&&inRange(l.loggedAt,startDate,endDate));
            assert.equal(index.get(id)?.[type==='VISIT'?'visitMatches':'callMatches']||false,matches);
          }
        }
      }
    }
  }
});
test('empty activity stays empty and ignores unsupported log types',()=>{
  assert.equal(buildSalesActivityIndex([]).size,0);
  assert.equal(buildSalesActivityIndex([{salesEntryId:1,logType:'OTHER'}]).size,0);
});
