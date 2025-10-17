// Suspicion Score Calculator
import { IncidentRepository } from './repository';
import { StationConfig, AlertPriority } from '@fuelshield/shared';

export interface SuspicionWeights {
  blacklistMatch: number;
  visitFrequency: number;
  timeOfDayAnomaly: number;
  pumpHoppingPattern: number;
}

export interface SuspicionCalculationResult {
  score: number;
  priority: AlertPriority;
  factors: {
    blacklistMatch: number;
    visitFrequency: number;
    timeOfDayAnomaly: number;
    pumpHoppingPattern: number;
  };
}

export class SuspicionCalculator {
  constructor(private repository: IncidentRepository) {}

  /**
   * Calculate suspicion score for a detection
   */
  async calculateScore(
    normalizedPlate: string,
    stationId: string,
    _cameraId: string,
    pumpId: string | undefined,
    timestamp: string,
    blacklistMatch: boolean,
    config: StationConfig
  ): Promise<SuspicionCalculationResult> {
    const weights = config.suspicionWeights;

    // Factor 1: Blacklist match (0 or 1)
    const blacklistFactor = blacklistMatch ? 1.0 : 0.0;

    // Factor 2: Visit frequency (based on repeat visits in last 24 hours)
    const visitFrequencyFactor = await this.calculateVisitFrequency(
      normalizedPlate,
      stationId,
      24
    );

    // Factor 3: Time of day anomaly (based on typical operating hours)
    const timeOfDayFactor = this.calculateTimeOfDayAnomaly(timestamp);

    // Factor 4: Pump hopping pattern (multiple pumps in short time)
    const pumpHoppingFactor = await this.calculatePumpHopping(
      normalizedPlate,
      stationId,
      pumpId,
      2 // 2 hour window
    );

    // Calculate weighted score
    const score =
      blacklistFactor * weights.blacklistMatch +
      visitFrequencyFactor * weights.visitFrequency +
      timeOfDayFactor * weights.timeOfDayAnomaly +
      pumpHoppingFactor * weights.pumpHoppingPattern;

    // Determine priority based on score and blacklist match
    let priority: AlertPriority;
    if (blacklistMatch) {
      priority = 'HIGH';
    } else if (score >= config.suspicionThreshold) {
      priority = 'MEDIUM';
    } else {
      priority = 'LOW';
    }

    return {
      score,
      priority,
      factors: {
        blacklistMatch: blacklistFactor,
        visitFrequency: visitFrequencyFactor,
        timeOfDayAnomaly: timeOfDayFactor,
        pumpHoppingPattern: pumpHoppingFactor,
      },
    };
  }

  /**
   * Calculate visit frequency factor (0.0 to 1.0)
   * Based on number of visits in the time window
   */
  private async calculateVisitFrequency(
    normalizedPlate: string,
    stationId: string,
    hoursWindow: number
  ): Promise<number> {
    const visits = await this.repository.getRepeatVisits(
      normalizedPlate,
      stationId,
      hoursWindow
    );

    // Normalize: 0 visits = 0.0, 5+ visits = 1.0
    const visitCount = visits.length;
    const threshold = 5;

    return Math.min(visitCount / threshold, 1.0);
  }

  /**
   * Calculate time of day anomaly factor (0.0 to 1.0)
   * Higher score for unusual hours (late night/early morning)
   */
  private calculateTimeOfDayAnomaly(timestamp: string): number {
    const date = new Date(timestamp);
    const hour = date.getHours();

    // Normal operating hours: 6 AM to 10 PM (low anomaly)
    // Unusual hours: 10 PM to 6 AM (high anomaly)
    if (hour >= 6 && hour < 22) {
      // Normal hours: 6 AM - 10 PM
      return 0.0;
    } else if (hour >= 22 || hour < 2) {
      // Late night: 10 PM - 2 AM
      return 0.7;
    } else {
      // Very early morning: 2 AM - 6 AM
      return 1.0;
    }
  }

  /**
   * Calculate pump hopping pattern factor (0.0 to 1.0)
   * Detects if vehicle visited multiple pumps in short time
   */
  private async calculatePumpHopping(
    normalizedPlate: string,
    stationId: string,
    currentPumpId: string | undefined,
    hoursWindow: number
  ): Promise<number> {
    const visits = await this.repository.getRepeatVisits(
      normalizedPlate,
      stationId,
      hoursWindow
    );

    if (visits.length === 0 || !currentPumpId) {
      return 0.0;
    }

    // Count unique pumps visited
    const uniquePumps = new Set<string>();
    visits.forEach((visit) => {
      if (visit.pumpId) {
        uniquePumps.add(visit.pumpId);
      }
    });

    // Add current pump
    uniquePumps.add(currentPumpId);

    // Normalize: 1 pump = 0.0, 3+ pumps = 1.0
    const pumpCount = uniquePumps.size;
    if (pumpCount <= 1) {
      return 0.0;
    } else if (pumpCount === 2) {
      return 0.5;
    } else {
      return 1.0;
    }
  }

  /**
   * Track repeat visits for a plate
   */
  async getRepeatVisits(
    normalizedPlate: string,
    stationId: string,
    hoursWindow: number = 24
  ): Promise<Array<{ timestamp: string; cameraId: string; pumpId?: string }>> {
    const visits = await this.repository.getRepeatVisits(
      normalizedPlate,
      stationId,
      hoursWindow
    );

    return visits.map((visit) => ({
      timestamp: visit.timestamp,
      cameraId: visit.cameraId,
      pumpId: visit.pumpId,
    }));
  }
}
