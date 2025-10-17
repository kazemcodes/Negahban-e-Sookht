// WebSocket Handler for Real-time Blacklist Updates
import { Server as WebSocketServer, WebSocket } from 'ws';
import { Server as HttpServer } from 'http';
import { PubSubManager, BlacklistMessage } from '@fuelshield/shared';
import { v4 as uuidv4 } from 'uuid';

interface Client {
  ws: WebSocket;
  id: string;
  subscriptions: Set<string>;
}

export class BlacklistWebSocketHandler {
  private wss: WebSocketServer;
  private clients: Map<string, Client> = new Map();

  constructor(
    server: HttpServer,
    private pubsub: PubSubManager
  ) {
    this.wss = new WebSocketServer({ server, path: '/ws/blacklist' });
    this.initialize();
  }

  private initialize(): void {
    // Subscribe to blacklist updates from Redis
    this.pubsub.subscribeToBlacklistSync((message) => {
      this.broadcastToClients(message);
    });

    this.wss.on('connection', (ws: WebSocket) => {
      const clientId = uuidv4();
      const client: Client = {
        ws,
        id: clientId,
        subscriptions: new Set(['blacklist_updates']),
      };

      this.clients.set(clientId, client);
      console.log(`WebSocket client connected: ${clientId}`);

      // Send welcome message
      this.sendMessage(ws, {
        type: 'BLACKLIST_UPDATE',
        timestamp: new Date().toISOString(),
        messageId: uuidv4(),
        payload: {
          action: 'UPDATE',
          plateNumber: '',
          entryId: clientId,
          status: 'ACTIVE',
        },
      });

      ws.on('message', (data: string) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleClientMessage(client, message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
          this.sendError(ws, 'INVALID_MESSAGE', 'Failed to parse message');
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`WebSocket client disconnected: ${clientId}`);
      });

      ws.on('error', (error: Error) => {
        console.error(`WebSocket error for client ${clientId}:`, error);
      });
    });
  }

  private handleClientMessage(client: Client, message: any): void {
    switch (message.type) {
      case 'PING':
        this.sendMessage(client.ws, {
          type: 'PONG',
          timestamp: new Date().toISOString(),
          messageId: uuidv4(),
        });
        break;

      case 'SUBSCRIBE':
        if (message.payload?.channels) {
          message.payload.channels.forEach((channel: string) => {
            client.subscriptions.add(channel);
          });
        }
        break;

      case 'UNSUBSCRIBE':
        if (message.payload?.channels) {
          message.payload.channels.forEach((channel: string) => {
            client.subscriptions.delete(channel);
          });
        }
        break;

      default:
        this.sendError(client.ws, 'UNKNOWN_MESSAGE_TYPE', 'Unknown message type');
    }
  }

  private broadcastToClients(message: BlacklistMessage): void {
    const wsMessage = {
      type: 'BLACKLIST_UPDATE',
      timestamp: message.timestamp,
      messageId: uuidv4(),
      payload: {
        action: message.action.toUpperCase() as 'ADD' | 'UPDATE' | 'REMOVE',
        plateNumber: message.plateNumber,
        entryId: message.id,
        reason: message.data?.reason,
        status: message.data?.status,
      },
    };

    this.clients.forEach((client) => {
      if (
        client.subscriptions.has('blacklist_updates') &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        this.sendMessage(client.ws, wsMessage);
      }
    });
  }

  private sendMessage(ws: WebSocket, message: any): void {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('Error sending WebSocket message:', error);
    }
  }

  private sendError(ws: WebSocket, code: string, message: string): void {
    this.sendMessage(ws, {
      type: 'ERROR',
      timestamp: new Date().toISOString(),
      messageId: uuidv4(),
      payload: {
        code,
        message,
      },
    });
  }

  public close(): void {
    this.wss.close();
  }
}
