# Requirements Document

## Introduction

FuelShield is a cross-platform system designed to detect and prevent illegal petrol smuggling at fuel stations through automated license plate recognition (ANPR), behavioral analysis, and real-time alerting. The system integrates CCTV cameras, edge/cloud processing, mobile applications, and web dashboards to identify suspicious vehicles, maintain blacklists, and enable station staff and authorities to take immediate action.

## Glossary

- **FuelShield System**: The complete hardware and software solution including cameras, edge devices, backend services, mobile apps, and web dashboards
- **ANPR Engine**: The automatic number-plate recognition component that processes video frames to extract license plate text
- **Edge Device**: Local processing hardware (NVIDIA Jetson, Intel NPU, or PC) deployed at the station for low-latency ANPR
- **Station Attendant**: Personnel operating fuel pumps who receive alerts and can take immediate action
- **Station Manager**: Administrator responsible for station operations, blacklist management, and reporting
- **Regional Admin**: Authority overseeing multiple stations with elevated permissions
- **Blacklist Database**: Repository of flagged license plates with associated metadata and evidence
- **Pump Controller**: Hardware/software interface that controls fuel pump operation
- **Suspicion Score**: Calculated metric combining blacklist status, visit frequency, and behavioral indicators
- **Incident**: A detection event requiring review or action, including plate recognition, timestamp, and evidence
- **ROI**: Region of interest within camera frame where plate detection occurs
- **Normalized Plate**: Canonical string representation of a license plate after format standardization

## Requirements

### Requirement 1

**User Story:** As a station attendant, I want to receive real-time alerts when a blacklisted vehicle arrives at a pump, so that I can prevent illegal fuel transactions immediately

#### Acceptance Criteria

1. WHEN the ANPR Engine recognizes a plate matching the Blacklist Database, THE FuelShield System SHALL generate an alert within 3 seconds
2. THE FuelShield System SHALL deliver push notifications to the Station Attendant mobile device with plate number, confidence score, and thumbnail image
3. WHEN an alert is generated, THE FuelShield System SHALL display the vehicle image, plate number, blacklist reason, and action buttons on the Station Attendant mobile app
4. THE FuelShield System SHALL maintain alert delivery with 99% success rate during normal network conditions
5. WHERE the Station Attendant device is offline, THE FuelShield System SHALL cache alerts locally and synchronize when connectivity is restored

### Requirement 2

**User Story:** As a station manager, I want to manage the blacklist of suspicious vehicles, so that I can control which plates trigger alerts and pump blocks

#### Acceptance Criteria

1. THE FuelShield System SHALL provide a web interface for adding plates to the Blacklist Database with reason code, evidence images, and optional expiry date
2. THE FuelShield System SHALL complete blacklist addition within 10 seconds from submission
3. THE FuelShield System SHALL support bulk import of plates via CSV file format with validation feedback
4. THE FuelShield System SHALL support bulk export of the Blacklist Database to CSV format
5. WHEN a Station Manager removes a plate from the Blacklist Database, THE FuelShield System SHALL create an immutable audit log entry with user identity, timestamp, and reason

### Requirement 3

**User Story:** As the FuelShield system, I want to recognize license plates from multiple camera streams with high accuracy, so that suspicious vehicles can be identified reliably

#### Acceptance Criteria

1. THE ANPR Engine SHALL process video frames from RTSP and ONVIF camera protocols
2. THE ANPR Engine SHALL achieve 95% precision and 90% recall for plate recognition in daylight conditions on the test dataset
3. THE ANPR Engine SHALL output normalized plate text, confidence score, timestamp, vehicle bounding box, plate bounding box, and cropped images
4. THE ANPR Engine SHALL support Persian numerals, Arabic numerals, and Latin characters in plate recognition
5. WHEN plate confidence is below the configured threshold, THE FuelShield System SHALL route the detection to a manual verification queue

### Requirement 4

**User Story:** As a station manager, I want the system to automatically block fuel pumps when blacklisted vehicles are detected, so that smuggling attempts are prevented without manual intervention

#### Acceptance Criteria

1. WHEN a plate matches the Blacklist Database with HIGH confidence, THE FuelShield System SHALL send a block command to the Pump Controller API within 3 seconds
2. THE FuelShield System SHALL include pump identifier, plate number, and reason in the block command payload
3. WHERE pump integration is unavailable, THE FuelShield System SHALL display a visual lock warning on the Station Attendant interface
4. THE FuelShield System SHALL allow Station Attendant to override pump blocks through the mobile app with mandatory reason entry
5. WHEN a pump block is executed or overridden, THE FuelShield System SHALL create an immutable audit log entry

### Requirement 5

**User Story:** As a regional admin, I want to detect suspicious behavior patterns beyond blacklist matching, so that new smuggling operations can be identified proactively

#### Acceptance Criteria

1. WHEN the same normalized plate appears at different pumps within a configurable time window, THE FuelShield System SHALL increase the Suspicion Score for that plate
2. THE FuelShield System SHALL calculate Suspicion Score using blacklist match status, visit frequency, time-of-day patterns, and pump usage patterns
3. WHEN a Suspicion Score exceeds the configured threshold, THE FuelShield System SHALL generate a MEDIUM priority alert for Station Manager review
4. THE FuelShield System SHALL track repeat visits per plate with timestamps and camera identifiers
5. THE FuelShield System SHALL allow Station Manager to add plates to the Blacklist Database directly from behavior-based alerts

### Requirement 6

**User Story:** As a station manager, I want to view live camera feeds with detection overlays, so that I can monitor system operation and verify detections visually

#### Acceptance Criteria

1. THE FuelShield System SHALL provide a web dashboard displaying live video streams from all configured cameras
2. THE FuelShield System SHALL overlay vehicle bounding boxes, plate bounding boxes, recognized text, and confidence scores on live video streams
3. THE FuelShield System SHALL update detection overlays within 2 seconds of ANPR Engine output
4. THE FuelShield System SHALL support simultaneous viewing of up to 16 camera streams on the web dashboard
5. THE FuelShield System SHALL allow Station Manager to configure per-camera ROI, frame rate, and resolution settings through the web interface

### Requirement 7

**User Story:** As a regional admin, I want to generate reports and analytics on detection events, so that I can identify trends and assess system effectiveness

#### Acceptance Criteria

1. THE FuelShield System SHALL generate daily, weekly, and monthly statistical reports including detection count, blocked pump count, and top flagged plates
2. THE FuelShield System SHALL provide incident timeline view with filters for date range, plate number, camera identifier, and suspicion level
3. THE FuelShield System SHALL display incident locations on a map view with clustering for multiple events at the same station
4. THE FuelShield System SHALL export reports to CSV and PDF formats
5. THE FuelShield System SHALL retain incident metadata for 365 days and raw images for 30 days by default with configurable retention policies

### Requirement 8

**User Story:** As a law enforcement officer, I want access to immutable audit logs and evidence, so that I can investigate smuggling cases with reliable data

#### Acceptance Criteria

1. THE FuelShield System SHALL create immutable audit log entries for all blacklist modifications, pump blocks, overrides, and user actions
2. THE FuelShield System SHALL store audit logs with user identity, timestamp, action type, affected entities, and reason
3. THE FuelShield System SHALL associate each Incident with original frame images, cropped plate images, and detection metadata
4. THE FuelShield System SHALL provide role-based access control with separate permissions for Station Attendant, Station Manager, Regional Admin, and law enforcement roles
5. THE FuelShield System SHALL encrypt all stored images and plate data at rest using AES-256 encryption

### Requirement 9

**User Story:** As a station manager, I want to configure system behavior and thresholds, so that the system adapts to my station's specific operational needs

#### Acceptance Criteria

1. THE FuelShield System SHALL allow Station Manager to configure ANPR confidence thresholds per camera through the web dashboard
2. THE FuelShield System SHALL allow Station Manager to enable or disable automatic pump blocking through the web dashboard
3. THE FuelShield System SHALL allow Station Manager to configure Suspicion Score calculation weights and alert thresholds
4. THE FuelShield System SHALL allow Station Manager to configure notification recipients for SMS, email, and push alerts
5. WHEN configuration changes are saved, THE FuelShield System SHALL apply changes within 10 seconds without requiring system restart

### Requirement 10

**User Story:** As the FuelShield system, I want to support fuzzy plate matching, so that OCR errors and plate variations do not prevent detection of blacklisted vehicles

#### Acceptance Criteria

1. THE FuelShield System SHALL normalize plate text by converting Persian and Arabic numerals to a canonical format and removing diacritics
2. WHEN an exact match is not found, THE FuelShield System SHALL perform fuzzy matching using Levenshtein distance with configurable threshold
3. WHEN fuzzy match distance is 1 or less, THE FuelShield System SHALL flag the detection as MEDIUM priority for manual review
4. THE FuelShield System SHALL support configurable plate format patterns for different regions and countries
5. THE FuelShield System SHALL display both original OCR text and normalized plate text in all incident records

### Requirement 11

**User Story:** As a station attendant, I want to manually create incident reports with photos and notes, so that I can document suspicious activity that the system may have missed

#### Acceptance Criteria

1. THE FuelShield System SHALL provide a manual incident creation form in the Station Attendant mobile app
2. THE FuelShield System SHALL allow Station Attendant to attach multiple images from device camera or gallery to manual incidents
3. THE FuelShield System SHALL allow Station Attendant to enter plate number, pump identifier, and free-text notes for manual incidents
4. THE FuelShield System SHALL allow Station Attendant to add plates directly to the Blacklist Database from manual incident creation
5. WHERE the Station Attendant device is offline, THE FuelShield System SHALL save manual incidents locally and synchronize when connectivity is restored

### Requirement 12

**User Story:** As a system administrator, I want the backend to scale horizontally, so that the system supports hundreds of stations and thousands of cameras without performance degradation

#### Acceptance Criteria

1. THE FuelShield System SHALL deploy backend services as containerized microservices supporting horizontal scaling
2. THE FuelShield System SHALL process ANPR events from 1000 concurrent camera streams with average latency below 5 seconds for cloud processing
3. THE FuelShield System SHALL process ANPR events on Edge Device with average latency below 1.5 seconds
4. THE FuelShield System SHALL support 10,000 concurrent WebSocket connections for live camera feeds and real-time alerts
5. THE FuelShield System SHALL maintain 99.9% uptime for core detection and alerting services

### Requirement 13

**User Story:** As a data protection officer, I want the system to implement privacy controls and data retention policies, so that personal data is handled responsibly and legally

#### Acceptance Criteria

1. THE FuelShield System SHALL encrypt all network traffic using TLS 1.3 or higher
2. THE FuelShield System SHALL require two-factor authentication for Regional Admin and law enforcement user roles
3. THE FuelShield System SHALL automatically delete raw images after the configured retention period expires
4. THE FuelShield System SHALL provide a mechanism for Station Manager to request deletion of false-positive plate records and associated images
5. THE FuelShield System SHALL display a privacy policy in Farsi and English explaining data collection, retention, access, and deletion procedures

### Requirement 14

**User Story:** As a station manager, I want to receive alerts through multiple channels, so that critical notifications reach me regardless of my current activity

#### Acceptance Criteria

1. WHEN a HIGH priority alert is generated, THE FuelShield System SHALL send push notification, SMS, and email to configured recipients
2. WHEN a MEDIUM priority alert is generated, THE FuelShield System SHALL send push notification and email to configured recipients
3. THE FuelShield System SHALL deliver SMS alerts within 10 seconds of incident detection
4. THE FuelShield System SHALL include incident link, plate number, and station identifier in SMS and email alerts
5. THE FuelShield System SHALL allow Station Manager to configure alert channel preferences per priority level through the web dashboard

### Requirement 15

**User Story:** As a station manager, I want to review and verify low-confidence detections, so that false positives can be corrected and the system can learn from mistakes

#### Acceptance Criteria

1. WHEN ANPR confidence is below the configured threshold, THE FuelShield System SHALL add the detection to a verification queue
2. THE FuelShield System SHALL display verification queue items with original image, cropped plate, OCR text, and confidence score
3. THE FuelShield System SHALL allow Station Manager to confirm correct plate text, mark as false positive, or reject detection
4. WHEN a Station Manager corrects a plate reading, THE FuelShield System SHALL store the correction as training data for model improvement
5. THE FuelShield System SHALL track false positive rate per camera and display metrics on the web dashboard
