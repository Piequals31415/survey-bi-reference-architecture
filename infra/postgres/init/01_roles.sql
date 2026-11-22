-- Roles per trust zone (see docs/DATENBANK.md).
-- All roles are NOLOGIN group roles; service login roles become members later.

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY[
    'schema_owner', 'control_plane', 'zone_a', 'zone_b', 'zone_c', 'zone_d'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', role_name);
    END IF;
  END LOOP;
END
$$;

COMMENT ON ROLE schema_owner IS 'Owns all schemas and objects; the only role allowed to run DDL';
COMMENT ON ROLE control_plane IS 'Platform service: read/write access to the control schema';
COMMENT ON ROLE zone_a IS 'Zone A (company): own schemas, push into zone C inbox';
COMMENT ON ROLE zone_b IS 'Zone B (research): own schemas, push into zone C inbox';
COMMENT ON ROLE zone_c IS 'Zone C (trustee): consume inbox, own schemas, push into zone D';
COMMENT ON ROLE zone_d IS 'Zone D (BI): own schemas only';

-- Database level: nobody gets access implicitly.
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format(
    'GRANT CONNECT ON DATABASE %I TO schema_owner, control_plane, zone_a, zone_b, zone_c, zone_d',
    current_database()
  );
  EXECUTE format('GRANT CREATE ON DATABASE %I TO schema_owner', current_database());
END
$$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Functions are executable by PUBLIC by default; require explicit grants instead.
ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
