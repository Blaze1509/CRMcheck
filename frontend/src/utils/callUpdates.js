// PUT /calls/:id/increment changes only callCount (+1) and lastCalledAt. Apply exactly those fields, and only
// to a call already in this user's list: inserting would show an engineer a call outside their scope, and
// replacing the whole row could undo a newer status change delivered by a socket event in the meantime.
// callCount only grows, so an older response (or a duplicate of the call_updated event) never wins.
export function applyCallIncrement(calls, updated) {
  let changed = false;
  const next = calls.map(call => {
    if (call.id !== updated.id || !(updated.callCount >= call.callCount)) return call;
    if (call.callCount === updated.callCount && call.lastCalledAt === updated.lastCalledAt) return call;
    changed = true;
    return { ...call, callCount: updated.callCount, lastCalledAt: updated.lastCalledAt };
  });
  return changed ? next : calls;
}
