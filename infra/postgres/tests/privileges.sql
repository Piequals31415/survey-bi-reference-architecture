-- Verifies the zone privilege matrix (see docs/DATENBANK.md).
-- Runs as superuser inside a transaction that is rolled back at the end.
-- Exits with an error if any access deviates from the expected matrix.

\set ON_ERROR_STOP on
\set VERBOSITY terse

BEGIN;

-- Fixture: a throwaway tenant with one probe table per schema.
\o /dev/null
SELECT control.provision_tenant('privtest');
\o

SET ROLE schema_owner;
CREATE TABLE control.privtest_probe (v text);
CREATE TABLE privtest__zone_a.probe (v text);
CREATE TABLE privtest__zone_b.probe (v text);
CREATE TABLE privtest__zone_c_inbox.probe (v text);
CREATE TABLE privtest__zone_c.probe (v text);
CREATE TABLE privtest__zone_d.probe (v text);
RESET ROLE;

CREATE TEMP TABLE expected (role_name text, schema_name text, allowed text) ON COMMIT DROP;
-- allowed: S = SELECT, I = INSERT, U = UPDATE, D = DELETE; empty = no access
INSERT INTO expected VALUES
  ('control_plane', 'control',                'SIUD'),
  ('control_plane', 'privtest__zone_a',       ''),
  ('control_plane', 'privtest__zone_b',       ''),
  ('control_plane', 'privtest__zone_c_inbox', ''),
  ('control_plane', 'privtest__zone_c',       ''),
  ('control_plane', 'privtest__zone_d',       ''),
  ('zone_a',        'control',                ''),
  ('zone_a',        'privtest__zone_a',       'SIUD'),
  ('zone_a',        'privtest__zone_b',       ''),
  ('zone_a',        'privtest__zone_c_inbox', 'I'),
  ('zone_a',        'privtest__zone_c',       ''),
  ('zone_a',        'privtest__zone_d',       ''),
  ('zone_b',        'control',                ''),
  ('zone_b',        'privtest__zone_a',       ''),
  ('zone_b',        'privtest__zone_b',       'SIUD'),
  ('zone_b',        'privtest__zone_c_inbox', 'I'),
  ('zone_b',        'privtest__zone_c',       ''),
  ('zone_b',        'privtest__zone_d',       ''),
  ('zone_c',        'control',                ''),
  ('zone_c',        'privtest__zone_a',       ''),
  ('zone_c',        'privtest__zone_b',       ''),
  ('zone_c',        'privtest__zone_c_inbox', 'SD'),
  ('zone_c',        'privtest__zone_c',       'SIUD'),
  ('zone_c',        'privtest__zone_d',       'I'),
  ('zone_d',        'control',                ''),
  ('zone_d',        'privtest__zone_a',       ''),
  ('zone_d',        'privtest__zone_b',       ''),
  ('zone_d',        'privtest__zone_c_inbox', ''),
  ('zone_d',        'privtest__zone_c',       ''),
  ('zone_d',        'privtest__zone_d',       'SIUD');

-- Runs a statement as the given role. Returns true if it succeeded and false
-- if it failed with a privilege error; any other error is raised.
CREATE FUNCTION pg_temp.try_as(role_name text, statement text) RETURNS boolean
  LANGUAGE plpgsql
AS $$
BEGIN
  BEGIN
    EXECUTE format('SET ROLE %I', role_name);
    EXECUTE statement;
    RESET ROLE;
    RETURN true;
  EXCEPTION WHEN insufficient_privilege THEN
    RESET ROLE;
    RETURN false;
  END;
END
$$;

DO $$
DECLARE
  e record;
  op record;
  table_name text;
  actual boolean;
  should boolean;
  checks int := 0;
  failures int := 0;
BEGIN
  -- 1. Privilege matrix: roles x schemas x DML operations.
  FOR e IN SELECT * FROM expected ORDER BY role_name, schema_name LOOP
    table_name := CASE e.schema_name
                    WHEN 'control' THEN 'control.privtest_probe'
                    ELSE quote_ident(e.schema_name) || '.probe'
                  END;
    FOR op IN
      SELECT *
      FROM (VALUES
        ('S', 'SELECT', 'SELECT 1 FROM %s'),
        ('I', 'INSERT', 'INSERT INTO %s (v) VALUES (''x'')'),
        ('U', 'UPDATE', 'UPDATE %s SET v = ''y'''),
        ('D', 'DELETE', 'DELETE FROM %s')
      ) AS o(code, label, template)
    LOOP
      should := strpos(e.allowed, op.code) > 0;
      actual := pg_temp.try_as(e.role_name, format(op.template, table_name));
      checks := checks + 1;
      IF actual IS DISTINCT FROM should THEN
        failures := failures + 1;
        RAISE WARNING 'FAIL % % on %: expected %, got %', e.role_name, op.label, e.schema_name,
          CASE WHEN should THEN 'allowed' ELSE 'denied' END,
          CASE WHEN actual THEN 'allowed' ELSE 'denied' END;
      END IF;
    END LOOP;
  END LOOP;

  -- 2. No zone role may run DDL, not even in its own schemas.
  FOR e IN SELECT DISTINCT role_name, schema_name FROM expected WHERE allowed <> '' LOOP
    checks := checks + 1;
    IF pg_temp.try_as(e.role_name, format('CREATE TABLE %I.ddl_probe (v text)', e.schema_name)) THEN
      failures := failures + 1;
      RAISE WARNING 'FAIL % CREATE TABLE in %: expected denied, got allowed', e.role_name, e.schema_name;
    END IF;
  END LOOP;

  -- 3. Only control_plane may provision tenants (silence "schema already exists").
  PERFORM set_config('client_min_messages', 'warning', true);
  FOR e IN SELECT DISTINCT role_name FROM expected LOOP
    should := e.role_name = 'control_plane';
    actual := pg_temp.try_as(e.role_name, 'SELECT control.provision_tenant(''privtest'')');
    checks := checks + 1;
    IF actual IS DISTINCT FROM should THEN
      failures := failures + 1;
      RAISE WARNING 'FAIL % EXECUTE control.provision_tenant: expected %, got %', e.role_name,
        CASE WHEN should THEN 'allowed' ELSE 'denied' END,
        CASE WHEN actual THEN 'allowed' ELSE 'denied' END;
    END IF;
  END LOOP;

  PERFORM set_config('client_min_messages', 'notice', true);

  -- 4. Invalid tenant slugs are rejected.
  FOR table_name IN SELECT unnest(ARRAY['Privtest', 'priv__test', '1privtest', 'priv-test', 'x; DROP', repeat('a', 41)]) LOOP
    checks := checks + 1;
    BEGIN
      PERFORM control.provision_tenant(table_name);
      failures := failures + 1;
      RAISE WARNING 'FAIL provision_tenant accepted invalid slug %', table_name;
    EXCEPTION WHEN invalid_parameter_value THEN
      NULL;
    END;
  END LOOP;

  -- 5. A role without grants (PUBLIC only) cannot connect.
  checks := checks + 1;
  IF has_database_privilege('public', current_database(), 'CONNECT') THEN
    failures := failures + 1;
    RAISE WARNING 'FAIL PUBLIC has CONNECT on database %', current_database();
  END IF;

  -- 6. Demo tenants were provisioned by the init scripts.
  FOR table_name IN
    SELECT t || '__' || z
    FROM unnest(ARRAY['stadtwerke_musterstadt', 'online_shop']) AS t,
         unnest(ARRAY['zone_a', 'zone_b', 'zone_c_inbox', 'zone_c', 'zone_d']) AS z
  LOOP
    checks := checks + 1;
    IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = table_name) THEN
      failures := failures + 1;
      RAISE WARNING 'FAIL schema % is missing', table_name;
    END IF;
  END LOOP;

  IF failures > 0 THEN
    RAISE EXCEPTION '% of % privilege checks failed', failures, checks;
  END IF;
  RAISE NOTICE 'OK: all % privilege checks passed', checks;
END
$$;

-- Example from the issue, shown explicitly: zone D must not read zone A.
\echo 'Example: zone_d reads zone A (a permission error is expected):'
SET ROLE zone_d;
SAVEPOINT zone_d_reads_zone_a;
\set ON_ERROR_STOP off
SELECT * FROM privtest__zone_a.probe;
\set ON_ERROR_STOP on
ROLLBACK TO SAVEPOINT zone_d_reads_zone_a;
RESET ROLE;

ROLLBACK;
