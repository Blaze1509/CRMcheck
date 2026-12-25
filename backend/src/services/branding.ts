import type { PrismaClient } from '@prisma/client';

export type Branding = { name: string; logo: string };
type VersionRow = { id: number; revision: number };
type BrandingRow = VersionRow & { name: string | null; logo: string | null };

/**
 * Organisation name and logo, kept in memory per workspace. The logo is an inline image of up to 256 KB and pages ask
 * for it often, so each read first fetches only the row's revision (every save increments it, from any server) and
 * loads the image again only when that number moved. Nothing stale is served and no invalidation call is needed.
 */
export function createBrandingReader(prisma: Pick<PrismaClient, '$queryRaw'>) {
    const cache = new Map<number, { revision: number; branding: Branding }>();

    async function read(version: VersionRow | undefined): Promise<Branding> {
        if (!version) return { name: 'My Organisation', logo: '' };
        const cached = cache.get(version.id);
        if (cached?.revision === version.revision) return cached.branding;
        // The revision is read again with the content, so a save between the two reads cannot mislabel it.
        const [row] = await prisma.$queryRaw<BrandingRow[]>`SELECT id, revision, settings->>'name' AS name, settings->>'logo' AS logo FROM "WorkspaceConfiguration" WHERE id = ${version.id}`;
        const branding = { name: row?.name || 'My Organisation', logo: row?.logo || '' };
        if (row) cache.set(row.id, { revision: row.revision, branding });
        return branding;
    }

    return {
        /** The current installation has one organisation; this is what sign-in screens show. */
        async forSignIn(): Promise<Branding> {
            const [version] = await prisma.$queryRaw<VersionRow[]>`SELECT id, revision FROM "WorkspaceConfiguration" WHERE id = 1`;
            return read(version);
        },
        async forUser(userId: number): Promise<Branding> {
            const [version] = await prisma.$queryRaw<VersionRow[]>`SELECT id, revision FROM "WorkspaceConfiguration" WHERE id = (SELECT "workspaceId" FROM "User" WHERE id = ${userId})`;
            return read(version);
        },
    };
}
