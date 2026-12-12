import { Prisma } from '@prisma/client';
export function engineerAnalyticsQuery(since?: Date) {
    return Prisma.sql`
        SELECT u.username AS name,
            COUNT(c.id)::int AS "totalAssigned",
            COUNT(c.id) FILTER (WHERE c.status = 'COMPLETED')::int AS completed,
            COALESCE(AVG(EXTRACT(EPOCH FROM (c."completedAt" - c."assignedAt")) / 3600.0)
                FILTER (WHERE c.status = 'COMPLETED' AND c."assignedAt" IS NOT NULL AND c."completedAt" IS NOT NULL), 0)::float8 AS "avgResolutionTime"
        FROM "User" u
        LEFT JOIN "Call" c ON c."assignedTo" = u.username
            ${since ? Prisma.sql`AND c."createdAt" >= ${since}` : Prisma.empty}
        WHERE u.role IN ('ENGINEER', 'ADMIN')
        GROUP BY u.id, u.username
        ORDER BY u.username`;
}
export function salesEntriesQuery(range: { gte?: Date; lt?: Date }) {
    const filters: Prisma.Sql[] = [];
    if (range.gte) filters.push(Prisma.sql`se."createdAt" >= ${range.gte}`);
    if (range.lt) filters.push(Prisma.sql`se."createdAt" < ${range.lt}`);
    return Prisma.sql`
        WITH entries AS (
            SELECT se.* FROM "SalesEntry" se
            ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
        ), stats AS (
            SELECT sl."salesEntryId",
                COUNT(*) FILTER (WHERE sl."logType" = 'VISIT')::int AS "visitCount",
                COUNT(*) FILTER (WHERE sl."logType" = 'CALL')::int AS "callCount",
                MAX(sl."loggedAt") FILTER (WHERE sl."logType" = 'VISIT') AS "lastVisitDate",
                MAX(sl."loggedAt") FILTER (WHERE sl."logType" = 'CALL') AS "lastCallDate"
            FROM "SalesLog" sl JOIN entries e ON e.id = sl."salesEntryId"
            GROUP BY sl."salesEntryId"
        )
        SELECT e.*, COALESCE(s."visitCount", 0) AS "visitCount", COALESCE(s."callCount", 0) AS "callCount",
            s."lastVisitDate", s."lastCallDate", latest."loggedAt" AS "lastLoggedAt", latest."logType" AS "lastLogType"
        FROM entries e
        LEFT JOIN stats s ON s."salesEntryId" = e.id
        LEFT JOIN LATERAL (
            SELECT sl."loggedAt", sl."logType" FROM "SalesLog" sl
            WHERE sl."salesEntryId" = e.id ORDER BY sl."loggedAt" DESC, sl.id DESC LIMIT 1
        ) latest ON true
        ORDER BY e."createdAt" DESC, e.id DESC`;
}
