import { Prisma } from '@prisma/client';

export type EngineerAnalyticsRow = {
    name: string;
    totalAssigned: number;
    completed: number;
    avgResolutionTime: number;
    timedCompletions: number;
    meanResolutionHours: number | null;
    medianResolutionHours: number | null;
    p90ResolutionHours: number | null;
    closedUnder24h: number;
    closed24To72h: number;
    closed72To168h: number;
    closed168hPlus: number;
    weeklyActivity: Array<{ week: string; assigned: number; closed: number }>;
    openNow: number;
    visitedOpen: number;
    openUnder3Days: number;
    open3To6Days: number;
    open7To13Days: number;
    open14PlusDays: number;
    oldestOpenDays: number | null;
};

export function engineerAnalyticsQuery(since?: Date, workspaceId?: number) {
    return Prisma.sql`
        WITH period AS (
            SELECT ${since ? Prisma.sql`(${since}::timestamptz AT TIME ZONE 'UTC')` : Prisma.sql`NULL::timestamp`} AS since,
                CURRENT_TIMESTAMP AT TIME ZONE 'UTC' AS now_utc,
                DATE_TRUNC('week', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AS current_week
        ), work AS (
            SELECT u.username, c.id AS call_id, c.status,
                period.since IS NULL OR c."createdAt" >= period.since AS in_period,
                EXTRACT(EPOCH FROM (period.now_utc - c."createdAt")) / 86400.0 AS age_days,
                c."assignedAt" AS assigned_at, c."completedAt" AS completed_at,
                EXTRACT(EPOCH FROM (c."completedAt" - c."assignedAt")) / 3600.0 AS resolution_hours
            FROM "User" u
            CROSS JOIN period
            LEFT JOIN "Call" c ON c."assignedTo" = u.username
                AND (period.since IS NULL OR c."createdAt" >= period.since OR c.status <> 'COMPLETED'
                    OR c."assignedAt" >= period.current_week - INTERVAL '7 weeks 5 hours 30 minutes'
                    OR c."completedAt" >= period.current_week - INTERVAL '7 weeks 5 hours 30 minutes')
            WHERE u.role IN ('ENGINEER', 'ADMIN')
                ${workspaceId === undefined ? Prisma.empty : Prisma.sql`AND u."workspaceId" = ${workspaceId}`}
        ), totals AS (
        SELECT username AS name,
            COUNT(call_id) FILTER (WHERE in_period)::int AS "totalAssigned",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED')::int AS completed,
            COALESCE(AVG(resolution_hours) FILTER (WHERE in_period AND status = 'COMPLETED'), 0)::float8 AS "avgResolutionTime",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 0)::int AS "timedCompletions",
            (AVG(resolution_hours) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 0))::float8 AS "meanResolutionHours",
            (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY resolution_hours::float8)
                FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 0)) AS "medianResolutionHours",
            (PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY resolution_hours::float8)
                FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 0)) AS "p90ResolutionHours",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 0 AND resolution_hours < 24)::int AS "closedUnder24h",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 24 AND resolution_hours < 72)::int AS "closed24To72h",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 72 AND resolution_hours < 168)::int AS "closed72To168h",
            COUNT(call_id) FILTER (WHERE in_period AND status = 'COMPLETED' AND resolution_hours >= 168)::int AS "closed168hPlus",
            COUNT(call_id) FILTER (WHERE status <> 'COMPLETED')::int AS "openNow",
            COUNT(call_id) FILTER (WHERE status = 'VISITED')::int AS "visitedOpen",
            COUNT(call_id) FILTER (WHERE status <> 'COMPLETED' AND age_days < 3)::int AS "openUnder3Days",
            COUNT(call_id) FILTER (WHERE status <> 'COMPLETED' AND age_days >= 3 AND age_days < 7)::int AS "open3To6Days",
            COUNT(call_id) FILTER (WHERE status <> 'COMPLETED' AND age_days >= 7 AND age_days < 14)::int AS "open7To13Days",
            COUNT(call_id) FILTER (WHERE status <> 'COMPLETED' AND age_days >= 14)::int AS "open14PlusDays",
            FLOOR(MAX(GREATEST(0, age_days)) FILTER (WHERE status <> 'COMPLETED'))::int AS "oldestOpenDays"
        FROM work
        GROUP BY username
        ), weekly_events AS (
            SELECT work.username AS name, DATE_TRUNC('week', event.at + INTERVAL '5 hours 30 minutes') AS week,
                COUNT(*) FILTER (WHERE event.kind = 'assignment')::int AS assigned,
                COUNT(*) FILTER (WHERE event.kind = 'closure')::int AS closed
            FROM work
            CROSS JOIN period
            CROSS JOIN LATERAL (VALUES
                (work.assigned_at, 'assignment'),
                (CASE WHEN work.status = 'COMPLETED' THEN work.completed_at END, 'closure')
            ) AS event(at, kind)
            WHERE event.at >= period.current_week - INTERVAL '7 weeks 5 hours 30 minutes'
                AND event.at <= period.now_utc
            GROUP BY work.username, 2
        ), weekly_series AS (
            SELECT totals.name, JSON_AGG(JSON_BUILD_OBJECT(
                'week', TO_CHAR(buckets.week, 'YYYY-MM-DD'),
                'assigned', COALESCE(weekly_events.assigned, 0),
                'closed', COALESCE(weekly_events.closed, 0)
            ) ORDER BY buckets.week) AS "weeklyActivity"
            FROM totals
            CROSS JOIN period
            CROSS JOIN LATERAL GENERATE_SERIES(period.current_week - INTERVAL '7 weeks', period.current_week, INTERVAL '1 week') AS buckets(week)
            LEFT JOIN weekly_events ON weekly_events.name = totals.name AND weekly_events.week = buckets.week
            GROUP BY totals.name
        )
        SELECT totals.*, weekly_series."weeklyActivity"
        FROM totals JOIN weekly_series USING (name)
        ORDER BY totals.name`;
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
