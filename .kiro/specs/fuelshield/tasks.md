# Implementation Plan

- [x] 1. Set up project structure and core infrastructure





  - Create monorepo structure with separate packages for edge, cloud services, mobile, and web
  - Set up TypeScript configuration with strict mode
  - Configure Docker and docker-compose for local development
  - Set up linting (ESLint) and formatting (Prettier)
  - _Requirements: 12.1_
-

- [x] 2. Implement shared types and interfaces



  - [x] 2.1 Create core data model types







    - Define TypeScript interfaces for ANPRDetection, BoundingBox, BlacklistEntry, Incident, AuditLog, User, StationConfig
    - Implement validation schemas using Zod or Joi
    - _Requirements: 3.3, 8.1, 8.2, 8.3_
  
  - [x] 2.2 Create API contract types







    - Define request/response types for all API endpoints
    - Create WebSocket message types for real-time communication
    - _Requirements: 1.2, 6.2, 12.4_
-

- [x] 3. Set up cloud infrastructure and database




  - [x] 3.1 Configure PostgreSQL with TimescaleDB







    - Create database schema for blacklist, incidents, audit logs, users, and station configs
    - Set up TimescaleDB hypertables for time-series incident data
    - Create indexes on plate_number, timestamp, station_id, camera_id
    - Implement data retention policies with automated cleanup jobs
    - _Requirements: 7.5, 13.3_
  
  - [x] 3.2 Set up Redis for caching and pub/sub







    - Configure Redis cluster for high availability
    - Implement cache invalidation strategies
    - Set up pub/sub channels for blacklist updates and real-time alerts
    - _Requirements: 12.4_
  
  - [x] 3.3 Configure S3-compatible object storage







    - Set up buckets for vehicle images and plate images
    - Implement image upload with compression (JPEG quality 85%)
    - Configure lifecycle policies for automated deletion based on retention settings
    - Enable encryption at rest (AES-256)
    - _Requirements: 8.3, 8.5, 13.3_
-

- [x] 4. Implement API Gateway and authentication




  - [x] 4.1 Set up API Gateway with Kong or similar







    - Configure routing to microservices
    - Implement rate limiting per user and IP
    - Set up TLS 1.3 termination
    - _Requirements: 13.1_
  -

  - [x] 4.2 Implement User Service






    - Create user CRUD operations
    - Implement JWT-based authentication with refresh tokens
    - Implement two-factor authentication for Regional Admin and Law Enforcement roles
    - Implement role-based access control middleware
    - Create session management with invalidation on password change
    - _Requirements: 8.4, 13.2_


- [x] 5. Implement Blacklist Service



  - [x] 5.1 Create blacklist CRUD API endpoints






    - Implement POST /api/v1/blacklist for adding entries
    - Implement GET /api/v1/blacklist with pagination
    - Implement PUT /api/v1/blacklist/:id for updates
    - Implement DELETE /api/v1/blacklist/:id with audit logging
    - Ensure operations complete within 10 seconds
    - _Requirements: 2.1, 2.2, 2.5_
  
  - [x] 5.2 Implement bulk import/export functionality






    - Create CSV parser for bulk import with validation
    - Implement POST /api/v1/blacklist/bulk-import endpoint
    - Create CSV generator for bulk export
    - Implement GET /api/v1/blacklist/export endpoint
    - _Requirements: 2.3, 2.4_
  -

  - [x] 5.3 Implement plate normalization and fuzzy matching






    - Create normalization function for Persian/Arabic/Latin numerals
    - Implement Levenshtein distance calculation for fuzzy matching
    - Create search endpoint with configurable fuzzy match threshold
    - Flag matches with distance ≤ 1 as MEDIUM priority
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  
  - [x] 5.4 Implement blacklist update broadcasting







    - Set up WebSocket/Redis pub/sub for real-time updates to edge devices
    - Implement incremental update mechanism
    - _Requirements: 2.2_


- [x] 6. Implement Incident Service




-

  - [x] 6.1 Create incident storage and retrieval





    - Implement POST /api/v1/incidents for storing detections
    - Implement GET /api/v1/incidents with filters (date range, plate, camera, station)
    - Implement GET /api/v1/incidents/:id for single incident retrieval
    - Associate incidents with images in S3
    - _Requirements: 7.2, 8.3_
  -

  - [x] 6.2 Implement suspicion score calculation






    - Create algorithm using blacklist match, visit frequency, time-of-day patterns, pump hopping
    - Make weights configurable per station
    - Generate MEDIUM priority alerts when score exceeds threshold
    - Track repeat visits per plate with timestamps
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 6.3 Implement verification queue




  - [x] 6.3 Implement verification queue


    - Create queue for low-confidence detections (below threshold)
    - Implement GET /api/v1/incidents/verification-queue endpoint
    - Implement PUT /api/v1/incidents/:id/verify for corrections
    - Store corrections as training data
    - Track false positive rate per camera
    - _Requirements: 3.5, 15.1, 15.2, 15.3, 15.4, 15.5_
  

  - [x] 6.4 Implement manual incident creation






    - Create POST /api/v1/incidents/manual endpoint
    - Support multiple image attachments
    - Allow direct blacklist addition from manual incidents
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  
-

  - [x] 6.5 Implement incident actions tracking





    - Create IncidentAction records for pump blocks, overrides, alerts, verifications
    - Link actions to incidents with timestamps and user info
    - _Requirements: 4.5, 8.1_


-

- [x] 7. Implement Analytics Service



  - [x] 7.1 Create statistical report generation






    - Implement daily/weekly/monthly aggregation queries
    - Calculate detection counts, blocked pump counts, top flagged plates
    - Generate reports with configurable date ranges
    - _Requirements: 7.1_
  

  - [x] 7.2 Implement timeline and map views





    - Create incident timeline API with filtering
    - Implement geospatial queries for map view with clustering
    - _Requirements: 7.2, 7.3_
  
  - [x] 7.3 Implement report export







    - Create CSV export for reports
    - Create PDF export using library like PDFKit
    - _Requirements: 7.4_

-

- [x] 8. Implement Notification Service



  - [x] 8.1 Set up notification channels







    - Integrate FCM/APNS for push notifications
    - Integrate Twilio/AWS SNS for SMS
    - Integrate SendGrid/AWS SES for email
    - _Requirements: 1.2, 14.3_
  -

  - [x] 8.2 Implement priority-based routing






    - Route HIGH priority alerts to push + SMS + email
    - Route MEDIUM priority alerts to push + email
    - Route LOW priority alerts to push only
    - Deliver SMS within 10 seconds
    - _Requirements: 14.1, 14.2, 14.3_
  -

  - [ ] 8.3 Implement notification templates





    - Create templates for alert notifications with plate number, station, incident link
    - Support Farsi and English languages
    - _Requirements: 14.4_
  
  - [ ] 8.4 Implement delivery tracking and retry logic




    - Track notification delivery status
    - Implement exponential backoff for failed deliveries
    - _Requirements: 1.4_




- [ ] 9. Implement Station Configuration Service
  - [ ] 9.1 Create configuration CRUD operations

    - Implement endpoints for managing StationConfig
    - Support camera configuration (RTSP URL, ROI, frame rate, resolution)
    - Support ANPR threshold configuration
    - Support auto pump block enable/disable
    - Support suspicion score weights and thresholds
    - Support notification recipient configuration

    - _Requirements: 9.1, 9.2, 9.3, 9.4, 6.5_
  
  - [ ] 9.2 Implement configuration change propagation

    - Broadcast configuration updates to edge devices via WebSocket
    - Apply changes within 10 seconds without restart


    - _Requirements: 9.5_


- [ ] 10. Implement Edge ANPR Engine
  - [ ] 10.1 Set up ANPR processing pipeline

    - Integrate YOLOv8 for vehicle and plate detection

    - Integrate PaddleOCR for text recognition
    - Support RTSP and ONVIF camera protocols
    - Implement configurable ROI per camera
    - _Requirements: 3.1, 6.5_
  
  - [ ] 10.2 Implement detection output formatting


    - Extract plate text, normalized plate, confidence, timestamp, bounding boxes
    - Capture and crop vehicle and plate images
    - Output ANPRDetection objects
    - _Requirements: 3.3, 10.1_
  
  - [ ] 10.3 Optimize ANPR performance

    - Implement model quantization (INT8) for faster inference


    - Add frame skipping based on motion detection
    - Optimize GPU memory management
    - Achieve < 1.5 second latency on edge device
    - Support 4-8 cameras per edge device
    - _Requirements: 12.3_



- [ ] 11. Implement Edge Local Cache and Sync Agent
  - [ ] 11.1 Set up local SQLite cache

    - Create schema for cached blacklist, queued detections, queued alerts

    - Implement cache size limits (max 10,000 queued events)
    - _Requirements: 1.5, 11.5_
  

  - [ ] 11.2 Implement blacklist synchronization
    - Pull full blacklist on startup
    - Subscribe to incremental updates via WebSocket
    - Sync every 5 minutes as fallback


    - _Requirements: 2.2_
  
  - [ ] 11.3 Implement detection and alert queuing

    - Queue detections when cloud is unreachable
    - Queue alerts for mobile app when offline
    - Upload queued items when connectivity restored

    - Implement exponential backoff for failed syncs
    - _Requirements: 1.5, 11.5_


- [ ] 12. Implement Edge Pump Control Interface
  - [ ] 12.1 Create pump controller integration



    - Support REST API, Modbus TCP protocols
    - Implement PumpControlCommand and PumpControlResponse interfaces
    - Send block commands within 3 seconds of blacklist match
    - Include pump ID, plate number, reason in commands
    - _Requirements: 4.1, 4.2_
  
  - [ ] 12.2 Implement fallback and error handling


    - Display visual lock warning when pump integration unavailable
    - Implement timeout and retry logic
    - Log all pump control actions
    - _Requirements: 4.3_

- [ ] 13. Implement Edge Detection Processing and Alerting


  - [ ] 13.1 Create detection processing workflow

    - Receive ANPRDetection from ANPR Engine
    - Check against local blacklist cache with fuzzy matching
    - Calculate suspicion score

    - Determine alert priority (HIGH/MEDIUM/LOW)
    - _Requirements: 1.1, 5.2, 10.2_

  
  - [ ] 13.2 Implement alert generation

    - Generate alerts within 3 seconds of blacklist match
    - Create alert with plate number, confidence, thumbnail, priority
    - Queue alert for mobile app delivery
    - Upload detection to cloud Incident Service

    - _Requirements: 1.1, 1.2_
  

  - [ ] 13.3 Implement automatic pump blocking
    - Send block command for HIGH confidence blacklist matches

    - Create audit log entry for pump blocks
    - Handle pump control failures gracefully
    - _Requirements: 4.1, 4.5_

- [ ] 14. Implement Mobile App (React Native)


  - [ ] 14.1 Set up React Native project structure
    - Configure navigation (React Navigation)

    - Set up state management (Redux or Zustand)
    - Configure push notifications (FCM/APNS)
    - Set up offline storage (SQLite or AsyncStorage)
    - _Requirements: 1.2, 1.5_
  

  - [ ] 14.2 Implement alert notification screen


    - Display real-time alerts with vehicle image, plate number, confidence
    - Show blacklist reason and action buttons
    - Support push notification tap to open alert
    - _Requirements: 1.2, 1.3_
  
  - [ ] 14.3 Implement manual incident creation


    - Create form with plate number, pump ID, notes fields
    - Integrate device camera for photo capture
    - Support gallery image selection
    - Allow multiple image attachments

    - Enable direct blacklist addition

    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  

  - [ ] 14.4 Implement pump block override
    - Display override button on alerts
    - Require mandatory reason entry
    - Send override command to edge device
    - _Requirements: 4.4_

  


  - [ ] 14.5 Implement offline support
    - Cache recent alerts and blacklist locally
    - Queue manual incidents and actions when offline
    - Display sync status indicator

    - Auto-sync when connectivity restored
    - _Requirements: 1.5, 11.5_
  

  - [ ] 14.6 Implement internationalization
    - Support Farsi and English languages
    - Implement RTL layout for Farsi
    - Localize all UI strings
    - _Requirements: 13.5_


- [ ] 15. Implement Web Dashboard (React + TypeScript)

  - [ ] 15.1 Set up React project with TypeScript

    - Configure build tooling (Vite or Create React App)


    - Set up routing (React Router)
    - Configure state management (Redux Toolkit or Zustand)
    - Set up WebSocket client for real-time updates
    - _Requirements: 6.1, 12.4_
  


  - [ ] 15.2 Implement live camera feed view
    - Display up to 16 simultaneous camera streams
    - Establish WebSocket connections per camera
    - Overlay vehicle bounding boxes, plate bounding boxes, text, confidence
    - Update overlays within 2 seconds of detection
    - Implement automatic reconnection with exponential backoff
    - _Requirements: 6.1, 6.2, 6.3, 6.4_


  
  - [ ] 15.3 Implement blacklist management interface

    - Create table view with pagination for blacklist entries
    - Implement add/edit/delete forms with validation
    - Support CSV bulk import with file upload

    - Support CSV export with download
    - Display audit logs for blacklist changes
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  

  - [ ] 15.4 Implement verification queue interface
    - Display queue items with original image, cropped plate, OCR text, confidence

    - Provide correction input field and action buttons (confirm/false positive/reject)

    - Update incident status on verification
    - _Requirements: 15.2, 15.3, 15.4_
  

  - [ ] 15.5 Implement incident timeline and map views

    - Create timeline view with date range, plate, camera, station filters

    - Implement map view with geospatial clustering
    - Display incident details on selection
    - _Requirements: 7.2, 7.3_
  

  - [ ] 15.6 Implement configuration panel
    - Create forms for camera configuration (RTSP URL, ROI, frame rate, resolution)
    - Create forms for ANPR threshold, auto pump block, suspicion weights
    - Create forms for notification recipients per priority level
    - Create forms for data retention policies
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 6.5, 7.5_
  

  - [ ] 15.7 Implement reports and analytics

    - Create report generation interface with date range selection
    - Display statistical summaries (detection counts, pump blocks, top plates)
    - Implement CSV and PDF export
    - Display false positive rate per camera
    - _Requirements: 7.1, 7.4, 15.5_
  
  - [ ] 15.8 Implement internationalization

    - Support Farsi and English languages
    - Implement RTL layout for Farsi
    - Support Persian and Gregorian calendars
    - Localize all UI strings and date/time formatting
    - _Requirements: 13.5_

- [ ] 16. Implement audit logging system

  - [ ] 16.1 Create immutable audit log storage

    - Store all blacklist modifications, pump blocks, overrides, user actions
    - Include user identity, timestamp, action type, affected entities, reason, IP address
    - Mark all audit logs as immutable (prevent modification/deletion)
    - _Requirements: 2.5, 4.5, 8.1, 8.2_
  

  - [ ] 16.2 Create audit log query interface
    - Implement API endpoints for querying audit logs
    - Support filtering by user, action type, date range, entity
    - Provide read-only access for law enforcement role
    - _Requirements: 8.1, 8.2_

- [ ] 17. Implement security features

  - [ ] 17.1 Set up encryption



    - Enable TLS 1.3 for all network traffic
    - Implement AES-256 encryption for data at rest
    - Encrypt database backups
    - Set up secure key management (AWS KMS or HashiCorp Vault)
    - _Requirements: 8.5, 13.1_
  


  - [ ] 17.2 Implement privacy controls
    - Create automated deletion job for expired data based on retention policies
    - Implement false-positive deletion mechanism for Station Managers
    - Create privacy policy display in Farsi and English

    - _Requirements: 13.3, 13.4, 13.5_
  
  - [ ] 17.3 Set up network security

    - Configure VPN or private network for edge-to-cloud communication
    - Set up firewall rules for edge devices

    - Implement DDoS protection at API gateway

    - _Requirements: 13.1_

- [ ] 18. Set up deployment infrastructure

  - [ ] 18.1 Create Docker images


    - Create Dockerfiles for all services (API Gateway, Blacklist, Incident, Analytics, Notification, User)
    - Create Dockerfile for edge processing node
    - Optimize image sizes with multi-stage builds
    - _Requirements: 12.1_
  
  - [ ] 18.2 Set up Kubernetes manifests


    - Create deployments, services, ingress for all cloud services
    - Configure Horizontal Pod Autoscaler based on CPU/memory
    - Set up persistent volume claims for databases
    - Configure secrets management
    - _Requirements: 12.1, 12.2_
  
  - [ ] 18.3 Create edge device provisioning



    - Create automated provisioning script for edge devices
    - Package pre-configured Docker images
    - Implement remote management and update mechanism
    - _Requirements: 12.3_


- [ ] 19. Implement monitoring and observability

  - [ ] 19.1 Set up metrics collection

    - Integrate Prometheus for metrics collection
    - Create Grafana dashboards for edge and cloud metrics
    - Track ANPR latency, detection accuracy, API response times, uptime

    - _Requirements: 12.2, 12.3, 12.4, 12.5_
  

  - [ ] 19.2 Set up logging and tracing


    - Implement centralized logging (ELK stack or managed service)
    - Set up distributed tracing (Jaeger or Zipkin)
    - Configure log retention policies
    - _Requirements: 12.5_
  

  - [ ] 19.3 Configure alerting
    - Set up alerts for edge device offline, accuracy drops, API errors, database issues
    - Integrate with PagerDuty or similar for on-call notifications
    - _Requirements: 12.5_

- [ ] 20. Write integration tests

  - Create tests for critical flows: blacklist detection → alert → pump block
  - Test manual incident creation → blacklist add
  - Test low-confidence detection → verification queue → correction
  - Test configuration change → edge device sync

  - _Requirements: All_


- [ ] 21. Write end-to-end tests
  - Create E2E tests for web dashboard using Playwright or Cypress
  - Create E2E tests for mobile app using Detox



  - Test complete user workflows from login to incident resolution
  - _Requirements: All_


- [ ] 22. Perform load and performance testing

  - Test 1000 concurrent camera streams
  - Test 10,000 concurrent WebSocket connections
  - Test blacklist search with 100,000+ entries
  - Test report generation with 1M+ incidents

  - _Requirements: 12.2, 12.4_


- [ ] 23. Conduct ANPR accuracy testing
  - Create annotated test dataset with ground truth plates
  - Measure precision (target 95%) and recall (target 90%)
  - Test across different lighting conditions, angles, plate types
  - Validate Persian/Arabic/Latin numeral recognition
  - _Requirements: 3.2, 3.4_
