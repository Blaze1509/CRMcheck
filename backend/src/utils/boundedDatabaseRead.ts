type Gate = { active: number; waiting: Array<() => void> };
const gates = new WeakMap<object, Gate>();

/** Share the call-list read budget across overlapping requests on the same client.
 * Leave capacity for authentication, writes and background jobs. */
export async function boundedDatabaseRead<T>(client: object, operation: () => PromiseLike<T>): Promise<T> {
    let gate = gates.get(client);
    if (!gate) { gate = { active: 0, waiting: [] }; gates.set(client, gate); }
    if (gate.active >= 3) await new Promise<void>(resolve => gate!.waiting.push(resolve));
    else gate.active++;
    try { return await operation(); }
    finally {
        const next = gate.waiting.shift();
        if (next) next();
        else gate.active--;
    }
}
