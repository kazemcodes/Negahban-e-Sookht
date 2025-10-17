// CSV Import/Export Handler for Blacklist
import { BlacklistEntry } from '@fuelshield/shared';

export interface CSVRow {
  plateNumber: string;
  reason: string;
  expiresAt?: string;
  originalPlate?: string;
  region?: string;
  notes?: string;
}

export interface ImportError {
  row: number;
  plateNumber: string;
  error: string;
}

export class CSVHandler {
  /**
   * Parse CSV content into structured data
   */
  parseCSV(content: string): { rows: CSVRow[]; errors: ImportError[] } {
    const lines = content.trim().split('\n');
    const rows: CSVRow[] = [];
    const errors: ImportError[] = [];

    if (lines.length === 0) {
      return { rows, errors };
    }

    // Parse header
    const header = lines[0].split(',').map((h) => h.trim());
    const requiredColumns = ['plateNumber', 'reason'];

    // Validate header
    for (const col of requiredColumns) {
      if (!header.includes(col)) {
        errors.push({
          row: 0,
          plateNumber: '',
          error: `Missing required column: ${col}`,
        });
      }
    }

    if (errors.length > 0) {
      return { rows, errors };
    }

    // Parse data rows
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      try {
        const values = this.parseCSVLine(line);
        const row: any = {};

        header.forEach((col, index) => {
          row[col] = values[index] || '';
        });

        // Validate required fields
        if (!row.plateNumber || !row.reason) {
          errors.push({
            row: i + 1,
            plateNumber: row.plateNumber || '',
            error: 'Missing required fields: plateNumber and reason',
          });
          continue;
        }

        const csvRow: CSVRow = {
          plateNumber: row.plateNumber.trim(),
          reason: row.reason.trim(),
          expiresAt: row.expiresAt ? row.expiresAt.trim() : undefined,
          originalPlate: row.originalPlate ? row.originalPlate.trim() : undefined,
          region: row.region ? row.region.trim() : undefined,
          notes: row.notes ? row.notes.trim() : undefined,
        };

        // Validate expiresAt format if provided
        if (csvRow.expiresAt) {
          try {
            new Date(csvRow.expiresAt).toISOString();
          } catch {
            errors.push({
              row: i + 1,
              plateNumber: csvRow.plateNumber,
              error: 'Invalid date format for expiresAt',
            });
            continue;
          }
        }

        rows.push(csvRow);
      } catch (error) {
        errors.push({
          row: i + 1,
          plateNumber: '',
          error: `Failed to parse row: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
      }
    }

    return { rows, errors };
  }

  /**
   * Parse a single CSV line handling quoted values
   */
  private parseCSVLine(line: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    values.push(current.trim());
    return values;
  }

  /**
   * Generate CSV content from blacklist entries
   */
  generateCSV(entries: BlacklistEntry[]): string {
    const header = [
      'plateNumber',
      'reason',
      'status',
      'addedAt',
      'expiresAt',
      'originalPlate',
      'region',
      'notes',
    ];

    const rows = entries.map((entry) => {
      return [
        this.escapeCSVValue(entry.plateNumber),
        this.escapeCSVValue(entry.reason),
        entry.status,
        entry.addedAt,
        entry.expiresAt || '',
        this.escapeCSVValue(entry.metadata?.originalPlate || ''),
        this.escapeCSVValue(entry.metadata?.region || ''),
        this.escapeCSVValue(entry.metadata?.notes || ''),
      ].join(',');
    });

    return [header.join(','), ...rows].join('\n');
  }

  /**
   * Escape CSV value if it contains special characters
   */
  private escapeCSVValue(value: string): string {
    if (!value) return '';

    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }

    return value;
  }
}
