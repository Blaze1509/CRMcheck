BEGIN;
CREATE TABLE "WorkspaceRole" (
    "workspaceId" INTEGER NOT NULL REFERENCES "WorkspaceConfiguration"(id) ON DELETE RESTRICT,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    permissions JSONB NOT NULL,
    PRIMARY KEY ("workspaceId", id)
);
UPDATE "WorkspaceConfiguration" w
SET settings = jsonb_set(settings, '{roles}', COALESCE((
    SELECT jsonb_agg(role || jsonb_build_object('id', 'custom:' || gen_random_uuid()::text))
    FROM jsonb_array_elements(w.settings->'roles') role
    WHERE jsonb_typeof(role->'name') = 'string'
), '[]'));
INSERT INTO "WorkspaceRole" ("workspaceId", id, name, permissions)
SELECT w.id, role->>'id', role->>'name', COALESCE(role->'permissions', '{}')
FROM "WorkspaceConfiguration" w CROSS JOIN LATERAL jsonb_array_elements(w.settings->'roles') role;
UPDATE "User" u SET role = r.id
FROM "WorkspaceRole" r
WHERE r."workspaceId" = u."workspaceId" AND r.name = u.role
AND u.role NOT IN ('HOST','ADMIN','ENGINEER','SALES_EXECUTIVE','ACCOUNTANT','COMPANY_PAYROLL','TALLY_CALLER','SALES_ADMIN','COMPANY_BASED_ACCESS','SPECIAL_ADMIN');

ALTER TABLE "User" ADD COLUMN "customRoleId" TEXT GENERATED ALWAYS AS
    (CASE WHEN role LIKE 'custom:%' THEN role ELSE NULL END) STORED;
ALTER TABLE "User" ADD CONSTRAINT user_custom_role_fk FOREIGN KEY ("workspaceId", "customRoleId")
    REFERENCES "WorkspaceRole" ("workspaceId", id) ON DELETE NO ACTION;

CREATE FUNCTION sync_workspace_roles() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO "WorkspaceRole" ("workspaceId", id, name, permissions)
    SELECT NEW.id, role->>'id', role->>'name', role->'permissions'
    FROM jsonb_array_elements(NEW.settings->'roles') role
    ON CONFLICT ("workspaceId", id) DO UPDATE SET name = EXCLUDED.name, permissions = EXCLUDED.permissions;
    DELETE FROM "WorkspaceRole" r WHERE r."workspaceId" = NEW.id
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.settings->'roles') role WHERE role->>'id' = r.id);
    RETURN NEW;
END;
$$;
CREATE TRIGGER workspace_roles_sync AFTER UPDATE OF settings ON "WorkspaceConfiguration"
FOR EACH ROW EXECUTE FUNCTION sync_workspace_roles();
COMMIT;
