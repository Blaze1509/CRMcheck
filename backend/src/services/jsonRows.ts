import { Prisma } from '@prisma/client';

/**
 * Helpers for read-only list views whose rows PostgreSQL serializes (json_agg), so large lists do not create one
 * JavaScript object per row on the event loop. Used by the insight views of calls and customers.
 */

/** A timestamp(3) column (Prisma stores UTC) formatted exactly like Date#toJSON, e.g. 2026-01-01T00:00:00.000Z. */
export const isoTimestamp = (column: string) => Prisma.sql`to_char(${Prisma.raw(`"${column}"`)}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

/** The response body `{ fields, rows, ...extra }`, with `rows` already serialized by PostgreSQL. */
export function jsonWithRows(fields: readonly string[], rowsJson: string, extra: Record<string, unknown> = {}) {
    const rest = Object.keys(extra).length ? ',' + JSON.stringify(extra).slice(1, -1) : '';
    return `{"fields":${JSON.stringify(fields)},"rows":${rowsJson}${rest}}`;
}
