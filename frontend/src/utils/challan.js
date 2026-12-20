/** Delivery challan state of a completed call, worded the same in the table, cards and details. Null when none is needed. */
export function challanState(call) {
  if (call.status !== 'COMPLETED' || !call.dcRequired) return null;
  return call.dcStatus === 'COMPLETED'
    ? { label: 'Challan completed', done: true }
    : { label: 'Challan pending', done: false };
}
