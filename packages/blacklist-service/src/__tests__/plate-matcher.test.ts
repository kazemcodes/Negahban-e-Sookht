// Tests for Plate Normalization and Fuzzy Matching
import { describe, it, expect } from 'vitest';
import { PlateMatcher } from '../plate-matcher';
import { BlacklistEntry } from '@fuelshield/shared';

describe('PlateMatcher', () => {
  const matcher = new PlateMatcher();

  describe('normalizePlate', () => {
    it('should convert Persian numerals to Latin', () => {
      const plate = 'ABC۱۲۳';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ABC123');
    });

    it('should convert Arabic numerals to Latin', () => {
      const plate = 'ABC٤٥٦';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ABC456');
    });

    it('should convert mixed Persian and Arabic numerals', () => {
      const plate = 'ABC۱٢۳';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ABC123');
    });

    it('should remove spaces, hyphens, and underscores', () => {
      const plate = 'AB C-1_23';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ABC123');
    });

    it('should convert to uppercase', () => {
      const plate = 'abc123';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ABC123');
    });

    it('should handle empty string', () => {
      const plate = '';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('');
    });

    it('should remove Arabic diacritics', () => {
      const plate = 'اَبْجَ123';
      const normalized = matcher.normalizePlate(plate);
      expect(normalized).toBe('ابج123');
    });
  });

  describe('calculateLevenshteinDistance', () => {
    it('should return 0 for identical strings', () => {
      const distance = matcher.calculateLevenshteinDistance('ABC123', 'ABC123');
      expect(distance).toBe(0);
    });

    it('should return 1 for single character substitution', () => {
      const distance = matcher.calculateLevenshteinDistance('ABC123', 'ABD123');
      expect(distance).toBe(1);
    });

    it('should return 1 for single character insertion', () => {
      const distance = matcher.calculateLevenshteinDistance('ABC123', 'ABC1234');
      expect(distance).toBe(1);
    });

    it('should return 1 for single character deletion', () => {
      const distance = matcher.calculateLevenshteinDistance('ABC123', 'ABC12');
      expect(distance).toBe(1);
    });

    it('should calculate correct distance for multiple changes', () => {
      const distance = matcher.calculateLevenshteinDistance('ABC123', 'XYZ789');
      expect(distance).toBe(6);
    });

    it('should handle empty strings', () => {
      const distance1 = matcher.calculateLevenshteinDistance('', 'ABC');
      expect(distance1).toBe(3);
      
      const distance2 = matcher.calculateLevenshteinDistance('ABC', '');
      expect(distance2).toBe(3);
    });
  });

  describe('findMatches', () => {
    const createBlacklistEntry = (plateNumber: string, id: string): BlacklistEntry => ({
      id,
      plateNumber,
      reason: 'Test reason',
      evidenceImages: [],
      addedBy: 'test-user',
      addedAt: new Date().toISOString(),
      status: 'ACTIVE',
      metadata: {},
    });

    const blacklistEntries: BlacklistEntry[] = [
      createBlacklistEntry('ABC123', '1'),
      createBlacklistEntry('ABC124', '2'),
      createBlacklistEntry('XYZ789', '3'),
      createBlacklistEntry('DEF456', '4'),
    ];

    it('should find exact match with distance 0 and HIGH priority', () => {
      const matches = matcher.findMatches('ABC123', blacklistEntries, 1);
      
      expect(matches.length).toBeGreaterThanOrEqual(1);
      const exactMatch = matches.find(m => m.entry.plateNumber === 'ABC123');
      expect(exactMatch).toBeDefined();
      expect(exactMatch!.distance).toBe(0);
      expect(exactMatch!.priority).toBe('HIGH');
      expect(exactMatch!.isExactMatch).toBe(true);
    });

    it('should find fuzzy match with distance 1 and MEDIUM priority', () => {
      const matches = matcher.findMatches('ABC124', blacklistEntries, 1);
      
      expect(matches.length).toBeGreaterThanOrEqual(1);
      const fuzzyMatch = matches.find(m => m.entry.plateNumber === 'ABC123');
      expect(fuzzyMatch).toBeDefined();
      expect(fuzzyMatch!.distance).toBe(1);
      expect(fuzzyMatch!.priority).toBe('MEDIUM');
      expect(fuzzyMatch!.isExactMatch).toBe(false);
    });

    it('should not find matches beyond threshold', () => {
      const matches = matcher.findMatches('ZZZ999', blacklistEntries, 1);
      expect(matches).toHaveLength(0);
    });

    it('should sort matches by distance', () => {
      const matches = matcher.findMatches('ABC125', blacklistEntries, 2);
      
      for (let i = 1; i < matches.length; i++) {
        expect(matches[i].distance).toBeGreaterThanOrEqual(matches[i - 1].distance);
      }
    });

    it('should handle Persian numerals in search', () => {
      const matches = matcher.findMatches('ABC۱۲۳', blacklistEntries, 1);
      
      expect(matches.length).toBeGreaterThanOrEqual(1);
      const exactMatch = matches.find(m => m.entry.plateNumber === 'ABC123');
      expect(exactMatch).toBeDefined();
      expect(exactMatch!.distance).toBe(0);
    });

    it('should respect configurable threshold', () => {
      const matches0 = matcher.findMatches('ABC125', blacklistEntries, 0);
      expect(matches0).toHaveLength(0);
      
      const matches1 = matcher.findMatches('ABC125', blacklistEntries, 1);
      expect(matches1.length).toBeGreaterThan(0);
      
      const matches2 = matcher.findMatches('ABC125', blacklistEntries, 2);
      expect(matches2.length).toBeGreaterThanOrEqual(matches1.length);
    });
  });

  describe('findBestMatch', () => {
    const createBlacklistEntry = (plateNumber: string, id: string): BlacklistEntry => ({
      id,
      plateNumber,
      reason: 'Test reason',
      evidenceImages: [],
      addedBy: 'test-user',
      addedAt: new Date().toISOString(),
      status: 'ACTIVE',
      metadata: {},
    });

    const blacklistEntries: BlacklistEntry[] = [
      createBlacklistEntry('ABC123', '1'),
      createBlacklistEntry('ABC124', '2'),
      createBlacklistEntry('XYZ789', '3'),
    ];

    it('should return best match (exact match)', () => {
      const match = matcher.findBestMatch('ABC123', blacklistEntries, 1);
      
      expect(match).not.toBeNull();
      expect(match!.entry.plateNumber).toBe('ABC123');
      expect(match!.distance).toBe(0);
      expect(match!.isExactMatch).toBe(true);
    });

    it('should return best match (fuzzy match)', () => {
      const match = matcher.findBestMatch('ABC125', blacklistEntries, 2);
      
      expect(match).not.toBeNull();
      expect(match!.distance).toBeLessThanOrEqual(2);
    });

    it('should return null when no match found', () => {
      const match = matcher.findBestMatch('ZZZ999', blacklistEntries, 1);
      expect(match).toBeNull();
    });
  });

  describe('isExactMatch', () => {
    const createBlacklistEntry = (plateNumber: string): BlacklistEntry => ({
      id: '1',
      plateNumber,
      reason: 'Test reason',
      evidenceImages: [],
      addedBy: 'test-user',
      addedAt: new Date().toISOString(),
      status: 'ACTIVE',
      metadata: {},
    });

    it('should return true for exact match', () => {
      const entry = createBlacklistEntry('ABC123');
      expect(matcher.isExactMatch('ABC123', entry)).toBe(true);
    });

    it('should return true for normalized exact match', () => {
      const entry = createBlacklistEntry('ABC123');
      expect(matcher.isExactMatch('ABC۱۲۳', entry)).toBe(true);
    });

    it('should return false for non-match', () => {
      const entry = createBlacklistEntry('ABC123');
      expect(matcher.isExactMatch('ABC124', entry)).toBe(false);
    });

    it('should handle case insensitivity', () => {
      const entry = createBlacklistEntry('abc123');
      expect(matcher.isExactMatch('ABC123', entry)).toBe(true);
    });
  });
});
