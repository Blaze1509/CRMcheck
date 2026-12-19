CREATE TABLE "WorkspaceConfiguration" (
  "id" INTEGER PRIMARY KEY DEFAULT 1,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "settings" JSONB NOT NULL DEFAULT '{}'
);
INSERT INTO "WorkspaceConfiguration" DEFAULT VALUES;
