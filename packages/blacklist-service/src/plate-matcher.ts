// Plate Normalization and Fuzzy Matching
import { BlacklistEntry, AlertPriority } from '@fuelshield/shared';

export interface MatchResult {
  entry: BlacklistEntry;
  distance: number;
  priority: AlertPriority;
  isExactMatch: boolean;
}

export class PlateMatcher {
  /**
   * Normalize plate number by converting Persian/Arabic numerals to Latin
   * and removing diacritics
   */
  normalizePlate(plate: string): string {
    if (!plate) return '';

    let normalized = plate.toUpperCase().trim();

    // Persian/Farsi numerals to Latin
    const persianToLatin: Record<string, string> = {
      '۰': '0',
      '۱': '1',
      '۲': '2',
      '۳': '3',
      '۴': '4',
      '۵': '5',
      '۶': '6',
      '۷': '7',
      '۸': '8',
      '۹': '9',
    };

    // Arabic numerals to Latin
    const arabicToLatin: Record<string, string> = {
      '٠': '0',
      '١': '1',
      '٢': '2',
      '٣': '3',
      '٤': '4',
      '٥': '5',
      '٦': '6',
      '٧': '7',
      '٨': '8',
      '٩': '9',
    };

    // Replace Persian numerals
    for (const [persian, latin] of Object.entries(persianToLatin)) {
      normalized = normalized.replace(new RegExp(persian, 'g'), latin);
    }

    // Replace Arabic numerals
    for (const [arabic, latin] of Object.entries(arabicToLatin)) {
      normalized = normalized.replace(new RegExp(arabic, 'g'), latin);
    }

    // Remove common diacritics and special characters
    normalized = normalized
      .replace(/[\u064B-\u065F]/g, '') // Arabic diacritics
      .replace(/[\u0670]/g, '') // Arabic letter superscript alef
      .replace(/[\s\-_]/g, ''); // Spaces, hyphens, underscores

    return normalized;
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  calculateLevenshteinDistance(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;

    // Create a 2D array for dynamic programming
    const dp: number[][] = Array(len1 + 1)
      .fill(null)
      .map(() => Array(len2 + 1).fill(0));

    // Initialize first row and column
    for (let i = 0; i <= len1; i++) {
      dp[i][0] = i;
    }
    for (let j = 0; j <= len2; j++) {
      dp[0][j] = j;
    }

    // Fill the dp table
    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1, // deletion
            dp[i][j - 1] + 1, // insertion
            dp[i - 1][j - 1] + 1 // substitution
          );
        }
      }
    }

    return dp[len1][len2];
  }

  /**
   * Search for matching blacklist entries with fuzzy matching
   */
  findMatches(
    plateNumber: string,
    blacklistEntries: BlacklistEntry[],
    threshold: number = 1
  ): MatchResult[] {
    const normalizedPlate = this.normalizePlate(plateNumber);
    const matches: MatchResult[] = [];

    for (const entry of blacklistEntries) {
      const normalizedEntry = this.normalizePlate(entry.plateNumber);
      const distance = this.calculateLevenshteinDistance(
        normalizedPlate,
        normalizedEntry
      );

      if (distance <= threshold) {
        const isExactMatch = distance === 0;
        const priority: AlertPriority = isExactMatch ? 'HIGH' : 'MEDIUM';

        matches.push({
          entry,
          distance,
          priority,
          isExactMatch,
        });
      }
    }

    // Sort by distance (exact matches first)
    matches.sort((a, b) => a.distance - b.distance);

    return matches;
  }

  /**
   * Find best match for a plate number
   */
  findBestMatch(
    plateNumber: string,
    blacklistEntries: BlacklistEntry[],
    threshold: number = 1
  ): MatchResult | null {
    const matches = this.findMatches(plateNumber, blacklistEntries, threshold);
    return matches.length > 0 ? matches[0] : null;
  }

  /**
   * Check if a plate is an exact match
   */
  isExactMatch(plateNumber: string, blacklistEntry: BlacklistEntry): boolean {
    const normalizedPlate = this.normalizePlate(plateNumber);
    const normalizedEntry = this.normalizePlate(blacklistEntry.plateNumber);
    return normalizedPlate === normalizedEntry;
  }
}
