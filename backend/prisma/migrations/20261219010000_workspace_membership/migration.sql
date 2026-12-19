ALTER TABLE "User" ADD COLUMN "workspaceId" INTEGER NOT NULL DEFAULT 1
  REFERENCES "WorkspaceConfiguration"(id) ON DELETE RESTRICT;
CREATE INDEX "User_workspaceId_idx" ON "User" ("workspaceId");
ALTER TABLE "WorkspaceConfiguration" ADD COLUMN history JSONB NOT NULL DEFAULT '[]';

CREATE FUNCTION protect_workspace_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.role = 'HOST' THEN
    IF TG_OP = 'UPDATE' THEN
      IF NEW.role = 'HOST' AND NEW."workspaceId" = OLD."workspaceId" THEN RETURN NEW; END IF;
    END IF;
    PERFORM id FROM "WorkspaceConfiguration" WHERE id = OLD."workspaceId" FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM "User" WHERE "workspaceId" = OLD."workspaceId" AND role = 'HOST' AND id <> OLD.id) THEN
      RAISE EXCEPTION 'Assign another owner before removing the last organisation owner';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER workspace_owner_guard BEFORE DELETE OR UPDATE OF role, "workspaceId" ON "User"
FOR EACH ROW EXECUTE FUNCTION protect_workspace_owner();
