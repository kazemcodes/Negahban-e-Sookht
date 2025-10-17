# Bulk Import/Export Functionality

This document describes the bulk import/export functionality for the FuelShield Blacklist Service.

## Overview

The bulk import/export feature allows station managers and regional admins to:
- Import multiple blacklist entries from CSV files
- Export the entire blacklist or filtered entries to CSV format
- Validate data during import with detailed error reporting

## API Endpoints

### POST /api/v1/blacklist/bulk-import

Import blacklist entries from CSV content.

**Request Body:**
```json
{
  "csv": "plateNumber,reason,expiresAt,originalPlate,region,notes\nABC123,Suspected smuggling,2025-12-31T23:59:59Z,ABC-123,Tehran,High priority"
}
```

**Response:**
```json
{
  "success": 5,
  "failed": 2,
  "errors": [
    {
      "row": 3,
      "plateNumber": "XYZ789",
      "error": "Plate number already exists in blacklist"
    },
    {
      "row": 7,
      "plateNumber": "",
      "error": "Missing required fields: plateNumber and reason"
    }
  ]
}
```

**Features:**
- Validates CSV format and required fields
- Checks for duplicate plate numbers
- Creates audit log entries for each import
- Broadcasts updates to edge devices via WebSocket
- Returns detailed error information for failed imports

### GET /api/v1/blacklist/export

Export blacklist entries to CSV format.

**Query Parameters:**
- `status` (optional): Filter by status (ACTIVE, EXPIRED, REMOVED). Default: ACTIVE

**Response:**
CSV file download with headers:
```csv
plateNumber,reason,status,addedAt,expiresAt,originalPlate,region,notes
ABC123,Suspected smuggling,ACTIVE,2024-01-01T00:00:00Z,2025-12-31T23:59:59Z,ABC-123,Tehran,High priority
```

**Features:**
- Exports all entries matching the filter
- Properly escapes special characters (commas, quotes, newlines)
- Sets appropriate Content-Type and Content-Disposition headers
- Generates timestamped filename

## CSV Format

### Required Columns
- `plateNumber`: The license plate number (normalized format)
- `reason`: Reason for blacklisting

### Optional Columns
- `expiresAt`: Expiration date in ISO 8601 format (e.g., 2025-12-31T23:59:59Z)
- `originalPlate`: Original plate format if different from normalized
- `region`: Geographic region or city
- `notes`: Additional notes or context

### Example CSV

See `examples/sample-import.csv` for a complete example:

```csv
plateNumber,reason,expiresAt,originalPlate,region,notes
ABC123,Suspected smuggling operation,2025-12-31T23:59:59Z,ABC-123,Tehran,High priority case
XYZ789,Previous fuel theft incident,,XYZ-789,Isfahan,Monitor closely
```

## CSV Handler Implementation

The `CSVHandler` class provides:

### Parsing Features
- Handles quoted values containing commas, quotes, or newlines
- Validates required columns and fields
- Validates date formats for `expiresAt`
- Returns detailed error information with row numbers
- Trims whitespace from all values

### Generation Features
- Escapes special characters properly
- Includes all relevant fields in export
- Generates RFC 4180 compliant CSV

## Validation Rules

### Import Validation
1. **Header Validation**: CSV must contain `plateNumber` and `reason` columns
2. **Required Fields**: Each row must have non-empty `plateNumber` and `reason`
3. **Date Format**: `expiresAt` must be valid ISO 8601 datetime if provided
4. **Duplicate Check**: Plate numbers already in blacklist are rejected
5. **Row Limit**: No hard limit, but large imports may take time

### Error Handling
- Validation errors are collected and returned with row numbers
- Failed rows don't prevent successful rows from being imported
- Each error includes the row number, plate number, and error message

## Usage Examples

### Using cURL

**Import:**
```bash
curl -X POST http://localhost:3001/api/v1/blacklist/bulk-import \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "csv": "plateNumber,reason\nABC123,Suspected smuggling\nXYZ789,Previous violation"
  }'
```

**Export:**
```bash
curl -X GET "http://localhost:3001/api/v1/blacklist/export?status=ACTIVE" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -o blacklist-export.csv
```

### Using JavaScript/TypeScript

```typescript
import { BulkImportBlacklistResponse } from '@fuelshield/shared';

// Import from CSV file
async function importBlacklist(csvContent: string): Promise<BulkImportBlacklistResponse> {
  const response = await fetch('http://localhost:3001/api/v1/blacklist/bulk-import', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ csv: csvContent }),
  });
  
  return response.json();
}

// Export to CSV
async function exportBlacklist(status: string = 'ACTIVE'): Promise<string> {
  const response = await fetch(
    `http://localhost:3001/api/v1/blacklist/export?status=${status}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );
  
  return response.text();
}
```

## Testing

Run the test suite:
```bash
cd packages/blacklist-service
npm test
```

The test suite covers:
- Parsing valid CSV with required and optional fields
- Handling quoted values with special characters
- Validation of missing columns and fields
- Date format validation
- CSV generation with proper escaping
- Edge cases and error conditions

## Performance Considerations

- **Large Imports**: For imports with thousands of entries, consider:
  - Breaking into smaller batches (e.g., 1000 rows per batch)
  - Implementing progress tracking
  - Using background job processing for very large imports

- **Export Performance**: The export endpoint fetches all matching entries in a single query. For very large blacklists (100k+ entries), consider:
  - Adding pagination to exports
  - Implementing streaming responses
  - Caching frequently exported datasets

## Security

- All endpoints require authentication
- Audit logs are created for all import operations
- User identity and IP address are recorded
- Imported entries are validated before database insertion
- SQL injection is prevented through parameterized queries

## Requirements Satisfied

This implementation satisfies the following requirements from the FuelShield specification:

- **Requirement 2.3**: Bulk import of plates via CSV file format with validation feedback
- **Requirement 2.4**: Bulk export of the Blacklist Database to CSV format

## Future Enhancements

Potential improvements for future versions:
- Excel (.xlsx) format support
- Import preview before committing
- Scheduled exports
- Email delivery of exports
- Import templates with validation rules
- Batch update operations
- Import history and rollback
