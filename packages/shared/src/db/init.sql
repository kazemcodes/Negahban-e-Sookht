-- Database initialization script
-- This script should be run once to set up the database

-- Create database (if running as superuser)
-- CREATE DATABASE fuelshield;

-- Connect to the database
\c fuelshield

-- Run the main schema
\i schema.sql

-- Create scheduled jobs for data retention (using pg_cron if available)
-- Note: pg_cron must be installed and configured separately
-- Uncomment if pg_cron is available:

-- CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule cleanup job to run daily at 2 AM
-- SELECT cron.schedule('cleanup-incidents', '0 2 * * *', 'SELECT cleanup_expired_incidents()');

-- Schedule blacklist expiry check to run every hour
-- SELECT cron.schedule('expire-blacklist', '0 * * * *', 'SELECT expire_blacklist_entries()');

-- Grant permissions (adjust as needed for your deployment)
-- GRANT CONNECT ON DATABASE fuelshield TO fuelshield;
-- GRANT USAGE ON SCHEMA public TO fuelshield;
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO fuelshield;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO fuelshield;
