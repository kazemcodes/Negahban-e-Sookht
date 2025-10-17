// CSV Handler Tests
import { CSVHandler } from '../csv-handler';
import { BlacklistEntry } from '@fuelshield/shared';

describe('CSVHandler', () => {
  let csvHandler: CSVHandler;

  beforeEach(() => {
    csvHandler = new CSVHandler();
  });

  describe('parseCSV', () => {
    it('should parse valid CSV with required fields', () => {
      const csv = `plateNumber,reason
ABC123,Suspected smuggling
XYZ789,Previous violation`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(2);
      expect(errors).toHaveLength(0);
      expect(rows[0]).toEqual({
        plateNumber: 'ABC123',
        reason: 'Suspected smuggling',
      });
      expect(rows[1]).toEqual({
        plateNumber: 'XYZ789',
        reason: 'Previous violation',
      });
    });

    it('should parse CSV with optional fields', () => {
      const csv = `plateNumber,reason,expiresAt,originalPlate,region,notes
ABC123,Suspected smuggling,2024-12-31T23:59:59Z,ABC-123,Tehran,High priority case`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(1);
      expect(errors).toHaveLength(0);
      expect(rows[0]).toEqual({
        plateNumber: 'ABC123',
        reason: 'Suspected smuggling',
        expiresAt: '2024-12-31T23:59:59Z',
        originalPlate: 'ABC-123',
        region: 'Tehran',
        notes: 'High priority case',
      });
    });

    it('should handle quoted values with commas', () => {
      const csv = `plateNumber,reason,notes
ABC123,"Suspected smuggling, multiple violations","Contains, commas"`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(1);
      expect(errors).toHaveLength(0);
      expect(rows[0].reason).toBe('Suspected smuggling, multiple violations');
      expect(rows[0].notes).toBe('Contains, commas');
    });

    it('should return error for missing required columns', () => {
      const csv = `plateNumber
ABC123`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(0);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].error).toContain('Missing required column: reason');
    });

    it('should return error for rows with missing required fields', () => {
      const csv = `plateNumber,reason
ABC123,
XYZ789,Valid reason`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(1);
      expect(errors).toHaveLength(1);
      expect(errors[0].row).toBe(2);
      expect(errors[0].error).toContain('Missing required fields');
    });

    it('should return error for invalid date format', () => {
      const csv = `plateNumber,reason,expiresAt
ABC123,Suspected smuggling,invalid-date`;

      const { rows, errors } = csvHandler.parseCSV(csv);

      expect(rows).toHaveLength(0);
      expect(errors).toHaveLength(1);
      expect(errors[0].error).toContain('Invalid date format');
    });
  });

  describe('generateCSV', () => {
    it('should generate CSV from blacklist entries', () => {
      const entries: BlacklistEntry[] = [
        {
          id: '1',
          plateNumber: 'ABC123',
          reason: 'Suspected smuggling',
          evidenceImages: [],
          addedBy: 'user1',
          addedAt: '2024-01-01T00:00:00Z',
          status: 'ACTIVE',
          metadata: {},
        },
        {
          id: '2',
          plateNumber: 'XYZ789',
          reason: 'Previous violation',
          evidenceImages: [],
          addedBy: 'user2',
          addedAt: '2024-01-02T00:00:00Z',
          expiresAt: '2024-12-31T23:59:59Z',
          status: 'ACTIVE',
          metadata: {
            originalPlate: 'XYZ-789',
            region: 'Tehran',
            notes: 'High priority',
          },
        },
      ];

      const csv = csvHandler.generateCSV(entries);
      const lines = csv.split('\n');

      expect(lines[0]).toBe('plateNumber,reason,status,addedAt,expiresAt,originalPlate,region,notes');
      expect(lines[1]).toContain('ABC123');
      expect(lines[1]).toContain('Suspected smuggling');
      expect(lines[2]).toContain('XYZ789');
      expect(lines[2]).toContain('Previous violation');
      expect(lines[2]).toContain('2024-12-31T23:59:59Z');
    });

    it('should escape values with commas', () => {
      const entries: BlacklistEntry[] = [
        {
          id: '1',
          plateNumber: 'ABC123',
          reason: 'Suspected smuggling, multiple violations',
          evidenceImages: [],
          addedBy: 'user1',
          addedAt: '2024-01-01T00:00:00Z',
          status: 'ACTIVE',
          metadata: {
            notes: 'Contains, commas',
          },
        },
      ];

      const csv = csvHandler.generateCSV(entries);

      expect(csv).toContain('"Suspected smuggling, multiple violations"');
      expect(csv).toContain('"Contains, commas"');
    });

    it('should escape values with quotes', () => {
      const entries: BlacklistEntry[] = [
        {
          id: '1',
          plateNumber: 'ABC123',
          reason: 'Reason with "quotes"',
          evidenceImages: [],
          addedBy: 'user1',
          addedAt: '2024-01-01T00:00:00Z',
          status: 'ACTIVE',
          metadata: {},
        },
      ];

      const csv = csvHandler.generateCSV(entries);

      expect(csv).toContain('Reason with ""quotes""');
    });
  });
});
