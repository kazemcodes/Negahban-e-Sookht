# FuelShield Blacklist Service

The Blacklist Service manages the database of flagged license plates and provides real-time synchronization to edge devices.

## Features

### Task 5.1: CRUD API Endpoints ✅
- **POST /api/v1/blacklist** - Add new blacklist entry
- **GET /api/v1/blacklist** - Get paginated blacklist entries with filtering
- **GET /api/v1/blacklist/:id** - Get single blacklist entry
- **PUT /api/v1/blacklist/:id** - Update blacklist entry
- **DELETE /api/v1/blacklist/:id** - Soft delete (mark as REMOVED) blacklist entry
- All operations complete within 10 seconds
- Comprehensive audit logging for all modifications

### Task 5.2: Bulk Import/Export ✅
- **POST /api/v1/blacklist/bulk-import** - Import blacklist entries from CSV
- **GET /api/v1/blacklist/export** - Export blacklist to CSV
- CSV validation with detailed error reporting
- Duplicate detection during import
- Support for metadata fields (originalPlate, region, notes)

### Task 5.3: Plate Normalization & Fuzzy Matching ✅
- **POST /api/v1/blacklist/search** - Search with fuzzy matching
- **GET /api/v1/blacklist/normalize/:plate** - Normalize plate number
- Persian/Arabic/Latin numeral conversion
- Levenshtein distance calculation for fuzzy matching
- Configurable match threshold (default: 1)
- Automatic priority assignment (HIGH for exact match, MEDIUM for fuzzy match)

### Task 5.4: Real-time Broadcasting ✅
- **WebSocket endpoint**: `ws://localhost:3001/ws/blacklist`
- Redis pub/sub for blacklist updates
- Real-time notifications to edge devices on:
  - Blacklist additions
  - Blacklist updates
  - Blacklist removals
- Incremental update mechanism
- WebSocket connection management with subscriptions

## API Examples

### Create Blacklist Entry
```bash
curl -X POST http://localhost:3001/api/v1/blacklist \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC123",
    "reason": "Suspected smuggling",
    "evidenceImages": ["https://s3.example.com/image1.jpg"],
    "expiresAt": "2024-12-31T23:59:59Z",
    "metadata": {
      "region": "Tehran",
      "notes": "Flagged by station manager"
    }
  }'
```

### Get Blacklist Entries
```bash
curl "http://localhost:3001/api/v1/blacklist?page=1&limit=50&status=ACTIVE&search=ABC"
```

### Search with Fuzzy Matching
```bash
curl -X POST http://localhost:3001/api/v1/blacklist/search \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC123",
    "fuzzyMatch": true,
    "threshold": 1
  }'
```

### Bulk Import
```bash
curl -X POST http://localhost:3001/api/v1/blacklist/bulk-import \
  -H "Content-Type: application/json" \
  -d '{
    "csv": "plateNumber,reason,expiresAt\nABC123,Smuggling,2024-12-31T23:59:59Z\nXYZ789,Fraud,"
  }'
```

### Export to CSV
```bash
curl "http://localhost:3001/api/v1/blacklist/export?status=ACTIVE" \
  -o blacklist-export.csv
```

## WebSocket Usage

### Connect to WebSocket
```javascript
const ws = new WebSocket('ws://localhost:3001/ws/blacklist');

ws.on('open', () => {
  console.log('Connected to blacklist updates');
  
  // Subscribe to updates
  ws.send(JSON.stringify({
    type: 'SUBSCRIBE',
    timestamp: new Date().toISOString(),
    messageId: crypto.randomUUID(),
    payload: {
      channels: ['blacklist_updates']
    }
  }));
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('Blacklist update:', message);
  
  // Handle different actions
  switch (message.payload.action) {
    case 'ADD':
      console.log('New blacklist entry:', message.payload.plateNumber);
      break;
    case 'UPDATE':
      console.log('Updated blacklist entry:', message.payload.plateNumber);
      break;
    case 'REMOVE':
      console.log('Removed blacklist entry:', message.payload.plateNumber);
      break;
  }
});
```

## Plate Normalization

The service normalizes plate numbers by:
1. Converting Persian numerals (۰-۹) to Latin (0-9)
2. Converting Arabic numerals (٠-٩) to Latin (0-9)
3. Removing diacritics and special characters
4. Converting to uppercase
5. Removing spaces, hyphens, and underscores

Example:
- Input: `ABC-۱۲۳` → Output: `ABC123`
- Input: `xyz ٤٥٦` → Output: `XYZ456`

## Fuzzy Matching

Uses Levenshtein distance algorithm to find similar plates:
- Distance 0: Exact match (HIGH priority)
- Distance 1: One character difference (MEDIUM priority)
- Distance 2+: Configurable threshold

Example matches for "ABC123" with threshold 1:
- `ABC123` - Distance 0 (exact)
- `ABC124` - Distance 1 (one digit different)
- `ABC12` - Distance 1 (one character missing)
- `ABCD123` - Distance 1 (one character added)

## Environment Variables

```bash
PORT=3001                    # Service port
DATABASE_URL=postgresql://...  # PostgreSQL connection
REDIS_URL=redis://...         # Redis connection
```

## Running the Service

```bash
# Install dependencies
npm install

# Build
npm run build

# Development mode
npm run dev

# Production mode
npm start
```

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Blacklist Service                       │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │   REST API   │  │  WebSocket   │  │  Broadcaster │ │
│  │   Routes     │  │   Handler    │  │              │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘ │
│         │                  │                  │         │
│  ┌──────┴──────────────────┴──────────────────┴──────┐ │
│  │              Repository Layer                      │ │
│  └──────┬────────────────────────────────────────────┘ │
│         │                                               │
│  ┌──────┴──────┐  ┌──────────────┐  ┌──────────────┐ │
│  │  PostgreSQL │  │    Redis     │  │ Plate Matcher│ │
│  │  Database   │  │   Pub/Sub    │  │   (Fuzzy)    │ │
│  └─────────────┘  └──────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
```

## Requirements Satisfied

- ✅ **Req 2.1**: Add plates to blacklist with reason and evidence
- ✅ **Req 2.2**: Complete operations within 10 seconds, real-time sync
- ✅ **Req 2.3**: Bulk import from CSV with validation
- ✅ **Req 2.4**: Bulk export to CSV
- ✅ **Req 2.5**: Immutable audit logging for all modifications
- ✅ **Req 10.1**: Normalize Persian/Arabic/Latin numerals
- ✅ **Req 10.2**: Fuzzy matching with Levenshtein distance
- ✅ **Req 10.3**: Configurable fuzzy match threshold
- ✅ **Req 10.4**: Flag matches with distance ≤ 1 as MEDIUM priority

## Testing

The service includes comprehensive error handling and validation:
- Input validation using Zod schemas
- Database transaction safety
- Graceful error responses
- Audit trail for all operations
- WebSocket connection management
- Redis pub/sub reliability
