interface AuditRole {
    id: string;
    name: string;
    permissions: Record<string, unknown>;
}

export interface WorkspaceSettings {
    name?: string;
    logo?: string;
    roles?: AuditRole[];
}

function actions(value: unknown): string[] {
    return Array.isArray(value) ? [...new Set(value.filter(action => typeof action === 'string'))].sort() : [];
}

function permissionChanges(before: AuditRole | undefined, after: AuditRole | undefined) {
    const previous = before?.permissions || {};
    const next = after?.permissions || {};
    const pages = new Set([...Object.keys(previous), ...Object.keys(next)]);
    return [...pages].sort().flatMap(page => {
        const beforeActions = actions(previous[page]);
        const afterActions = actions(next[page]);
        const granted = afterActions.filter(action => !beforeActions.includes(action));
        const revoked = beforeActions.filter(action => !afterActions.includes(action));
        return granted.length || revoked.length
            ? [{ page, before: beforeActions, after: afterActions, granted, revoked }]
            : [];
    });
}

export function describeConfigurationChanges(before: WorkspaceSettings, after: WorkspaceSettings) {
    const previousRoles = new Map((before.roles || []).map(role => [role.id, role]));
    const nextRoles = new Map((after.roles || []).map(role => [role.id, role]));
    const roleIds = new Set([...previousRoles.keys(), ...nextRoles.keys()]);
    const roles = [...roleIds].flatMap(id => {
        const previous = previousRoles.get(id);
        const next = nextRoles.get(id);
        const permissions = permissionChanges(previous, next);
        if (previous && next && previous.name === next.name && !permissions.length) return [];
        return [{ id, beforeName: previous?.name ?? null, afterName: next?.name ?? null, permissions }];
    });

    const beforeName = before.name || 'My Organisation';
    const afterName = after.name || 'My Organisation';
    const beforeLogo = before.logo || '';
    const afterLogo = after.logo || '';

    return {
        name: beforeName === afterName ? null : { before: beforeName, after: afterName },
        logo: beforeLogo === afterLogo ? null : !afterLogo ? 'removed' : beforeLogo ? 'replaced' : 'added',
        roles,
    };
}
