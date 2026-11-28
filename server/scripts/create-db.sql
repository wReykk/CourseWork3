-- Creates the application role and the two databases (run as the postgres superuser).
-- Usage: psql -U postgres -v pw="<DB_PASSWORD from .env.local>" -f scripts/create-db.sql
SELECT format('CREATE ROLE resonance LOGIN PASSWORD %L', :'pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'resonance') \gexec
-- Keep the password in sync with .env.local if the role already existed.
ALTER ROLE resonance WITH PASSWORD :'pw';
SELECT 'CREATE DATABASE resonance OWNER resonance ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'resonance') \gexec
SELECT 'CREATE DATABASE resonance_test OWNER resonance ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'resonance_test') \gexec
-- pg_trgm is not a "trusted" extension, so the superuser installs it once per database.
\c resonance
CREATE EXTENSION IF NOT EXISTS pg_trgm;
\c resonance_test
CREATE EXTENSION IF NOT EXISTS pg_trgm;
