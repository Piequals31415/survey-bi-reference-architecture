-- Control plane schema and tenant provisioning (see docs/DATENBANK.md).

CREATE SCHEMA IF NOT EXISTS control AUTHORIZATION schema_owner;
COMMENT ON SCHEMA control IS 'Control plane: tenants, runs, audit log, consent register';

GRANT USAGE ON SCHEMA control TO control_plane;
ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA control
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO control_plane;
ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA control
  GRANT USAGE, SELECT ON SEQUENCES TO control_plane;

-- Creates the data plane schemas of one tenant and applies the privilege matrix.
-- Privileges are set as default privileges, so they apply to every table that
-- schema_owner creates in these schemas later on. Idempotent.
CREATE OR REPLACE FUNCTION control.provision_tenant(tenant_slug text)
  RETURNS SETOF text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = pg_catalog
AS $$
DECLARE
  -- schema suffix, role with full DML, roles that may only insert
  zone record;
  schema_name text;
  pusher text;
BEGIN
  IF tenant_slug IS NULL
     OR length(tenant_slug) > 40
     OR tenant_slug !~ '^[a-z][a-z0-9]*(_[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'invalid tenant slug: %', tenant_slug
      USING ERRCODE = 'invalid_parameter_value',
            HINT = 'Use lowercase letters, digits and single underscores, starting with a letter (max. 40 characters).';
  END IF;

  FOR zone IN
    SELECT *
    FROM (VALUES
      ('zone_a',       'zone_a', ARRAY[]::text[]),
      ('zone_b',       'zone_b', ARRAY[]::text[]),
      ('zone_c_inbox', NULL,     ARRAY['zone_a', 'zone_b']),
      ('zone_c',       'zone_c', ARRAY[]::text[]),
      ('zone_d',       'zone_d', ARRAY['zone_c'])
    ) AS z(suffix, owner_role, push_roles)
  LOOP
    schema_name := tenant_slug || '__' || zone.suffix;

    EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I AUTHORIZATION schema_owner', schema_name);

    IF zone.owner_role IS NOT NULL THEN
      EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', schema_name, zone.owner_role);
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA %I '
        'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', schema_name, zone.owner_role);
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA %I '
        'GRANT USAGE, SELECT ON SEQUENCES TO %I', schema_name, zone.owner_role);
    END IF;

    -- Push: upstream zones may insert, but never read.
    FOREACH pusher IN ARRAY zone.push_roles LOOP
      EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', schema_name, pusher);
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA %I '
        'GRANT INSERT ON TABLES TO %I', schema_name, pusher);
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA %I '
        'GRANT USAGE ON SEQUENCES TO %I', schema_name, pusher);
    END LOOP;

    -- The trustee consumes its inbox: read and remove processed exports.
    IF zone.suffix = 'zone_c_inbox' THEN
      EXECUTE format('GRANT USAGE ON SCHEMA %I TO zone_c', schema_name);
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE schema_owner IN SCHEMA %I '
        'GRANT SELECT, DELETE ON TABLES TO zone_c', schema_name);
    END IF;

    RETURN NEXT schema_name;
  END LOOP;
END
$$;

ALTER FUNCTION control.provision_tenant(text) OWNER TO schema_owner;
REVOKE ALL ON FUNCTION control.provision_tenant(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION control.provision_tenant(text) TO control_plane;

COMMENT ON FUNCTION control.provision_tenant(text) IS
  'Creates the schemas <tenant>__zone_a|zone_b|zone_c_inbox|zone_c|zone_d with zone privileges';
