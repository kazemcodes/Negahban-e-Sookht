-- Add corrections table for storing training data from verifications
-- This table stores corrections made by station managers for low-confidence detections

CREATE TABLE IF NOT EXISTS corrections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  incident_id UUID NOT NULL,
  incident_timestamp TIMESTAMPTZ NOT NULL,
  original_plate_number VARCHAR(50) NOT NULL,
  corrected_plate_number VARCHAR(50) NOT NULL,
  original_confidence DECIMAL(3, 2) NOT NULL,
  camera_id UUID NOT NULL,
  station_id UUID NOT NULL,
  corrected_by UUID NOT NULL REFERENCES users(id),
  corrected_at TIMESTAMPTZ DEFAULT NOW(),
  verification_status VARCHAR(20) NOT NULL CHECK (verification_status IN ('VERIFIED', 'FALSE_POSITIVE', 'RESOLVED')),
  notes TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  FOREIGN KEY (incident_id, incident_timestamp) REFERENCES incidents(id, timestamp) ON DELETE CASCADE
);

CREATE INDEX idx_corrections_incident_id ON corrections(incident_id);
CREATE INDEX idx_corrections_camera_id ON corrections(camera_id);
CREATE INDEX idx_corrections_station_id ON corrections(station_id);
CREATE INDEX idx_corrections_corrected_at ON corrections(corrected_at DESC);
CREATE INDEX idx_corrections_verification_status ON corrections(verification_status);

COMMENT ON TABLE corrections IS 'Training data from manual verifications of low-confidence detections';
