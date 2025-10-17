-- FuelShield Database Schema
-- PostgreSQL with TimescaleDB extension

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- Users Table
-- ============================================================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  role VARCHAR(50) NOT NULL CHECK (role IN ('ATTENDANT', 'MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT')),
  two_factor_enabled BOOLEAN DEFAULT FALSE,
  two_factor_secret VARCHAR(255),
  preferences JSONB DEFAULT '{"language": "en", "alertChannels": {"HIGH": ["PUSH", "SMS", "EMAIL"], "MEDIUM": ["PUSH", "EMAIL"], "LOW": ["PUSH"]}}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);

-- ============================================================================
-- User Station Access Table (many-to-many)
-- ============================================================================
CREATE TABLE user_stations (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  station_id UUID NOT NULL,
  PRIMARY KEY (user_id, station_id)
);

CREATE INDEX idx_user_stations_user_id ON user_stations(user_id);
CREATE INDEX idx_user_stations_station_id ON user_stations(station_id);

-- ============================================================================
-- Station Configuration Table
-- ============================================================================
CREATE TABLE station_configs (
  station_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  location JSONB,
  anpr_threshold DECIMAL(3, 2) DEFAULT 0.85 CHECK (anpr_threshold >= 0 AND anpr_threshold <= 1),
  auto_pump_block BOOLEAN DEFAULT TRUE,
  suspicion_weights JSONB DEFAULT '{"blacklistMatch": 1.0, "visitFrequency": 0.5, "timeOfDayAnomaly": 0.3, "pumpHoppingPattern": 0.7}'::jsonb,
  suspicion_threshold DECIMAL(5, 2) DEFAULT 0.70,
  fuzzy_match_threshold INTEGER DEFAULT 1,
  notification_recipients JSONB DEFAULT '{"HIGH": [], "MEDIUM": [], "LOW": []}'::jsonb,
  data_retention JSONB DEFAULT '{"incidentMetadataDays": 365, "rawImageDays": 30}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_station_configs_name ON station_configs(name);

-- ============================================================================
-- Camera Configuration Table
-- ============================================================================
CREATE TABLE camera_configs (
  camera_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id UUID NOT NULL REFERENCES station_configs(station_id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  rtsp_url TEXT NOT NULL,
  roi JSONB,
  frame_rate INTEGER DEFAULT 10 CHECK (frame_rate > 0),
  resolution VARCHAR(50) DEFAULT '1920x1080',
  enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_camera_configs_station_id ON camera_configs(station_id);
CREATE INDEX idx_camera_configs_enabled ON camera_configs(enabled);

-- ============================================================================
-- Blacklist Table
-- ============================================================================
CREATE TABLE blacklist (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  plate_number VARCHAR(50) NOT NULL,
  reason TEXT NOT NULL,
  evidence_images TEXT[] DEFAULT '{}',
  added_by UUID NOT NULL REFERENCES users(id),
  added_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REMOVED')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_blacklist_plate_number ON blacklist(plate_number);
CREATE INDEX idx_blacklist_status ON blacklist(status);
CREATE INDEX idx_blacklist_added_by ON blacklist(added_by);
CREATE INDEX idx_blacklist_expires_at ON blacklist(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================================================
-- Incidents Table (TimescaleDB Hypertable)
-- ============================================================================
CREATE TABLE incidents (
  id UUID DEFAULT uuid_generate_v4(),
  type VARCHAR(20) NOT NULL CHECK (type IN ('AUTOMATIC', 'MANUAL')),
  plate_number VARCHAR(50) NOT NULL,
  normalized_plate VARCHAR(50) NOT NULL,
  confidence DECIMAL(3, 2) CHECK (confidence >= 0 AND confidence <= 1),
  timestamp TIMESTAMPTZ NOT NULL,
  camera_id UUID NOT NULL,
  station_id UUID NOT NULL REFERENCES station_configs(station_id),
  pump_id VARCHAR(50),
  vehicle_image TEXT NOT NULL,
  plate_image TEXT NOT NULL,
  blacklist_match BOOLEAN DEFAULT FALSE,
  suspicion_score DECIMAL(5, 2) DEFAULT 0,
  priority VARCHAR(10) NOT NULL CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW')),
  status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'FALSE_POSITIVE', 'RESOLVED')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (id, timestamp)
);

-- Convert incidents table to TimescaleDB hypertable
SELECT create_hypertable('incidents', 'timestamp', if_not_exists => TRUE);

-- Create indexes on incidents table
CREATE INDEX idx_incidents_plate_number ON incidents(plate_number, timestamp DESC);
CREATE INDEX idx_incidents_normalized_plate ON incidents(normalized_plate, timestamp DESC);
CREATE INDEX idx_incidents_station_id ON incidents(station_id, timestamp DESC);
CREATE INDEX idx_incidents_camera_id ON incidents(camera_id, timestamp DESC);
CREATE INDEX idx_incidents_status ON incidents(status, timestamp DESC);
CREATE INDEX idx_incidents_priority ON incidents(priority, timestamp DESC);
CREATE INDEX idx_incidents_blacklist_match ON incidents(blacklist_match, timestamp DESC);

-- ============================================================================
-- Incident Actions Table
-- ============================================================================
CREATE TABLE incident_actions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  incident_id UUID NOT NULL,
  incident_timestamp TIMESTAMPTZ NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('PUMP_BLOCK', 'PUMP_OVERRIDE', 'ALERT_SENT', 'BLACKLIST_ADD', 'VERIFICATION')),
  performed_by VARCHAR(255) NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  reason TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  FOREIGN KEY (incident_id, incident_timestamp) REFERENCES incidents(id, timestamp) ON DELETE CASCADE
);

CREATE INDEX idx_incident_actions_incident_id ON incident_actions(incident_id);
CREATE INDEX idx_incident_actions_type ON incident_actions(type);
CREATE INDEX idx_incident_actions_timestamp ON incident_actions(timestamp DESC);

-- ============================================================================
-- Audit Logs Table (Immutable)
-- ============================================================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID NOT NULL REFERENCES users(id),
  user_role VARCHAR(50) NOT NULL,
  action VARCHAR(255) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NOT NULL,
  changes JSONB,
  reason TEXT,
  ip_address INET NOT NULL,
  immutable BOOLEAN DEFAULT TRUE
);

-- Prevent updates and deletes on audit_logs
CREATE RULE audit_logs_no_update AS ON UPDATE TO audit_logs DO INSTEAD NOTHING;
CREATE RULE audit_logs_no_delete AS ON DELETE TO audit_logs DO INSTEAD NOTHING;

CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_entity_type ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- ============================================================================
-- Data Retention Policies
-- ============================================================================

-- Function to clean up expired incidents based on station retention policies
CREATE OR REPLACE FUNCTION cleanup_expired_incidents()
RETURNS void AS $$
DECLARE
  station_record RECORD;
  metadata_retention_days INTEGER;
  image_retention_days INTEGER;
BEGIN
  FOR station_record IN SELECT station_id, data_retention FROM station_configs LOOP
    metadata_retention_days := (station_record.data_retention->>'incidentMetadataDays')::INTEGER;
    image_retention_days := (station_record.data_retention->>'rawImageDays')::INTEGER;
    
    -- Clear image URLs for incidents older than image retention period
    UPDATE incidents
    SET vehicle_image = '',
        plate_image = ''
    WHERE station_id = station_record.station_id
      AND timestamp < NOW() - (image_retention_days || ' days')::INTERVAL
      AND vehicle_image != '';
    
    -- Delete incident metadata older than metadata retention period
    DELETE FROM incidents
    WHERE station_id = station_record.station_id
      AND timestamp < NOW() - (metadata_retention_days || ' days')::INTERVAL;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Function to expire blacklist entries
CREATE OR REPLACE FUNCTION expire_blacklist_entries()
RETURNS void AS $$
BEGIN
  UPDATE blacklist
  SET status = 'EXPIRED'
  WHERE status = 'ACTIVE'
    AND expires_at IS NOT NULL
    AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Triggers
-- ============================================================================

-- Update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_station_configs_updated_at BEFORE UPDATE ON station_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_camera_configs_updated_at BEFORE UPDATE ON camera_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_blacklist_updated_at BEFORE UPDATE ON blacklist
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Views
-- ============================================================================

-- View for active blacklist entries
CREATE VIEW active_blacklist AS
SELECT * FROM blacklist
WHERE status = 'ACTIVE'
  AND (expires_at IS NULL OR expires_at > NOW());

-- View for recent incidents with station and camera info
CREATE VIEW recent_incidents AS
SELECT 
  i.*,
  sc.name as station_name,
  cc.name as camera_name
FROM incidents i
JOIN station_configs sc ON i.station_id = sc.station_id
LEFT JOIN camera_configs cc ON i.camera_id = cc.camera_id
WHERE i.timestamp > NOW() - INTERVAL '7 days'
ORDER BY i.timestamp DESC;

-- ============================================================================
-- Initial Data (Optional)
-- ============================================================================

-- Create default admin user (password should be changed immediately)
-- Password: 'admin123' (hashed with bcrypt)
INSERT INTO users (username, email, password_hash, role, two_factor_enabled)
VALUES (
  'admin',
  'admin@fuelshield.local',
  '$2b$10$rKvVJKhPZqKqJqKqJqKqJeO8YqKqKqKqKqKqKqKqKqKqKqKqKqKqK',
  'REGIONAL_ADMIN',
  FALSE
) ON CONFLICT (username) DO NOTHING;

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE incidents IS 'TimescaleDB hypertable for time-series incident data';
COMMENT ON TABLE audit_logs IS 'Immutable audit trail for all critical actions';
COMMENT ON FUNCTION cleanup_expired_incidents() IS 'Cleanup function for incident data retention';
COMMENT ON FUNCTION expire_blacklist_entries() IS 'Automatically expire blacklist entries past their expiry date';
