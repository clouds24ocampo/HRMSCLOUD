-- Authenticator for admin and payroll, plus row policies so a signed-in request only sees its own company.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpSecret" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpBackupHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "mfaVerified" BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrms_app') THEN
    CREATE ROLE hrms_app NOLOGIN;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO hrms_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hrms_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO hrms_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hrms_app;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.column_name = 'organizationId'
      AND c.table_name NOT IN ('Role', 'AuditLog')
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', r.table_name);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING ("organizationId" = current_setting(''app.organization_id'', true)) WITH CHECK ("organizationId" = current_setting(''app.organization_id'', true))',
      r.table_name
    );
  END LOOP;
END $$;

ALTER TABLE "Role" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS role_visibility ON "Role";
CREATE POLICY role_visibility ON "Role"
  USING ("organizationId" IS NULL OR "organizationId" = current_setting('app.organization_id', true))
  WITH CHECK ("organizationId" IS NOT NULL AND "organizationId" = current_setting('app.organization_id', true));

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_tenant ON "AuditLog";
CREATE POLICY audit_tenant ON "AuditLog"
  USING ("organizationId" = current_setting('app.organization_id', true))
  WITH CHECK ("organizationId" IS NULL OR "organizationId" = current_setting('app.organization_id', true));

ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_self ON "Organization";
CREATE POLICY org_self ON "Organization"
  USING (id = current_setting('app.organization_id', true))
  WITH CHECK (id = current_setting('app.organization_id', true));

ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS session_tenant ON "Session";
CREATE POLICY session_tenant ON "Session"
  USING (EXISTS (
    SELECT 1 FROM "User" u
    WHERE u.id = "Session"."userId"
      AND u."organizationId" = current_setting('app.organization_id', true)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "User" u
    WHERE u.id = "Session"."userId"
      AND u."organizationId" = current_setting('app.organization_id', true)
  ));
