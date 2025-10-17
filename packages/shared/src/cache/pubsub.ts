import { RedisClient } from './redis-client';

/**
 * Pub/Sub channel names
 */
export const PubSubChannels = {
  // Blacklist updates
  BLACKLIST_ADDED: 'blacklist:added',
  BLACKLIST_UPDATED: 'blacklist:updated',
  BLACKLIST_REMOVED: 'blacklist:removed',
  BLACKLIST_SYNC: 'blacklist:sync',

  // Real-time alerts
  ALERT_HIGH: 'alert:high',
  ALERT_MEDIUM: 'alert:medium',
  ALERT_LOW: 'alert:low',

  // Station configuration updates
  STATION_CONFIG_UPDATED: 'station:config:updated',
  CAMERA_CONFIG_UPDATED: 'camera:config:updated',

  // Incident updates
  INCIDENT_CREATED: 'incident:created',
  INCIDENT_VERIFIED: 'incident:verified',

  // Pump control
  PUMP_BLOCK: 'pump:block',
  PUMP_UNBLOCK: 'pump:unblock',

  // System events
  EDGE_ONLINE: 'edge:online',
  EDGE_OFFLINE: 'edge:offline',
} as const;

export type PubSubChannel = typeof PubSubChannels[keyof typeof PubSubChannels];

/**
 * Message types for pub/sub
 */
export interface BlacklistMessage {
  id: string;
  plateNumber: string;
  action: 'added' | 'updated' | 'removed';
  timestamp: string;
  data?: any;
}

export interface PubSubAlertMessage {
  incidentId: string;
  stationId: string;
  plateNumber: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  timestamp: string;
  vehicleImage: string;
  plateImage: string;
  confidence: number;
  blacklistMatch: boolean;
  suspicionScore: number;
}

export interface StationConfigMessage {
  stationId: string;
  timestamp: string;
  config: any;
}

export interface PumpControlMessage {
  stationId: string;
  pumpId: string;
  action: 'BLOCK' | 'UNBLOCK';
  plateNumber: string;
  reason: string;
  timestamp: string;
}

export interface EdgeStatusMessage {
  stationId: string;
  edgeId: string;
  status: 'online' | 'offline';
  timestamp: string;
}

/**
 * Pub/Sub manager for real-time messaging
 */
export class PubSubManager {
  constructor(private redis: RedisClient) {}

  /**
   * Publish blacklist update
   */
  async publishBlacklistUpdate(message: BlacklistMessage): Promise<void> {
    let channel: string;
    switch (message.action) {
      case 'added':
        channel = PubSubChannels.BLACKLIST_ADDED;
        break;
      case 'updated':
        channel = PubSubChannels.BLACKLIST_UPDATED;
        break;
      case 'removed':
        channel = PubSubChannels.BLACKLIST_REMOVED;
        break;
    }

    await this.redis.publish(channel, message);
    // Also publish to sync channel for edge devices
    await this.redis.publish(PubSubChannels.BLACKLIST_SYNC, message);
  }

  /**
   * Publish alert
   */
  async publishAlert(message: PubSubAlertMessage): Promise<void> {
    let channel: string;
    switch (message.priority) {
      case 'HIGH':
        channel = PubSubChannels.ALERT_HIGH;
        break;
      case 'MEDIUM':
        channel = PubSubChannels.ALERT_MEDIUM;
        break;
      case 'LOW':
        channel = PubSubChannels.ALERT_LOW;
        break;
    }

    await this.redis.publish(channel, message);
  }

  /**
   * Publish station configuration update
   */
  async publishStationConfigUpdate(message: StationConfigMessage): Promise<void> {
    await this.redis.publish(PubSubChannels.STATION_CONFIG_UPDATED, message);
  }

  /**
   * Publish camera configuration update
   */
  async publishCameraConfigUpdate(message: StationConfigMessage): Promise<void> {
    await this.redis.publish(PubSubChannels.CAMERA_CONFIG_UPDATED, message);
  }

  /**
   * Publish pump control command
   */
  async publishPumpControl(message: PumpControlMessage): Promise<void> {
    const channel =
      message.action === 'BLOCK'
        ? PubSubChannels.PUMP_BLOCK
        : PubSubChannels.PUMP_UNBLOCK;

    await this.redis.publish(channel, message);
  }

  /**
   * Publish edge device status
   */
  async publishEdgeStatus(message: EdgeStatusMessage): Promise<void> {
    const channel =
      message.status === 'online'
        ? PubSubChannels.EDGE_ONLINE
        : PubSubChannels.EDGE_OFFLINE;

    await this.redis.publish(channel, message);
  }

  /**
   * Subscribe to blacklist updates
   */
  async subscribeToBlacklistUpdates(
    callback: (message: BlacklistMessage) => void
  ): Promise<void> {
    await this.redis.subscribe(
      [
        PubSubChannels.BLACKLIST_ADDED,
        PubSubChannels.BLACKLIST_UPDATED,
        PubSubChannels.BLACKLIST_REMOVED,
      ],
      (_channel, message) => {
        callback(message as BlacklistMessage);
      }
    );
  }

  /**
   * Subscribe to blacklist sync (for edge devices)
   */
  async subscribeToBlacklistSync(
    callback: (message: BlacklistMessage) => void
  ): Promise<void> {
    await this.redis.subscribe(PubSubChannels.BLACKLIST_SYNC, (_channel, message) => {
      callback(message as BlacklistMessage);
    });
  }

  /**
   * Subscribe to alerts
   */
  async subscribeToAlerts(
    priorities: Array<'HIGH' | 'MEDIUM' | 'LOW'>,
    callback: (message: PubSubAlertMessage) => void
  ): Promise<void> {
    const channels = priorities.map((priority) => {
      switch (priority) {
        case 'HIGH':
          return PubSubChannels.ALERT_HIGH;
        case 'MEDIUM':
          return PubSubChannels.ALERT_MEDIUM;
        case 'LOW':
          return PubSubChannels.ALERT_LOW;
      }
    });

    await this.redis.subscribe(channels, (_channel, message) => {
      callback(message as PubSubAlertMessage);
    });
  }

  /**
   * Subscribe to station configuration updates
   */
  async subscribeToStationConfig(
    stationId: string,
    callback: (message: StationConfigMessage) => void
  ): Promise<void> {
    await this.redis.subscribe(
      PubSubChannels.STATION_CONFIG_UPDATED,
      (_channel, message) => {
        const msg = message as StationConfigMessage;
        if (msg.stationId === stationId) {
          callback(msg);
        }
      }
    );
  }

  /**
   * Subscribe to pump control commands
   */
  async subscribeToPumpControl(
    stationId: string,
    callback: (message: PumpControlMessage) => void
  ): Promise<void> {
    await this.redis.subscribe(
      [PubSubChannels.PUMP_BLOCK, PubSubChannels.PUMP_UNBLOCK],
      (_channel, message) => {
        const msg = message as PumpControlMessage;
        if (msg.stationId === stationId) {
          callback(msg);
        }
      }
    );
  }

  /**
   * Subscribe to edge device status updates
   */
  async subscribeToEdgeStatus(
    callback: (message: EdgeStatusMessage) => void
  ): Promise<void> {
    await this.redis.subscribe(
      [PubSubChannels.EDGE_ONLINE, PubSubChannels.EDGE_OFFLINE],
      (_channel, message) => {
        callback(message as EdgeStatusMessage);
      }
    );
  }

  /**
   * Subscribe to all channels for a station (pattern-based)
   */
  async subscribeToStation(
    stationId: string,
    callback: (channel: string, message: any) => void
  ): Promise<void> {
    await this.redis.psubscribe(`*:${stationId}:*`, (_pattern, channel, message) => {
      callback(channel, message);
    });
  }

  /**
   * Unsubscribe from channels
   */
  async unsubscribe(channels?: string[]): Promise<void> {
    await this.redis.unsubscribe(channels);
  }
}
