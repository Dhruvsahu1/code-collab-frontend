import SockJS from 'sockjs-client';
import { Client } from '@stomp/stompjs';

class CollabWebSocketService {
  constructor() {
    this.client = null;
    this.sessionId = null;
    this.subscriptions = [];
    this.connected = false;
    this.connectCallback = null;
    this.codeUpdateCallback = null;
    this.cursorUpdateCallback = null;
  }

  connect(sessionId, onConnected, onCodeUpdate, onCursorUpdate) {
    this.sessionId = sessionId;
    this.connectCallback = onConnected;
    this.codeUpdateCallback = onCodeUpdate;
    this.cursorUpdateCallback = onCursorUpdate;

    this.client = new Client({
      webSocketFactory: () => new SockJS('/ws/collab'),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      onConnect: () => {
        this.connected = true;
        console.log('Connected to collaboration session');
        this.subscribeToSession();
        if (this.connectCallback) {
          this.connectCallback();
        }
      },
      onDisconnect: () => {
        this.connected = false;
        console.log('Disconnected from collaboration session');
      },
      onStompError: (frame) => {
        console.error('STOMP error:', frame);
      },
    });

    this.client.activate();
  }

  subscribeToSession() {
    if (!this.client || !this.sessionId) return;

    const codeSubscription = this.client.subscribe(
      `/topic/collab/${this.sessionId}`,
      (message) => {
        const payload = JSON.parse(message.body);
        if (payload.type === 'code_update' && this.codeUpdateCallback) {
          this.codeUpdateCallback(payload.code, payload.userId);
        } else if (payload.type === 'cursor_update' && this.cursorUpdateCallback) {
          this.cursorUpdateCallback(payload);
        }
      }
    );

    this.subscriptions.push(codeSubscription);
  }

  sendCodeUpdate(code, userId) {
    if (!this.client || !this.connected) return;

    this.client.publish({
      destination: `/app/collab/${this.sessionId}/code`,
      body: JSON.stringify({
        type: 'code_update',
        code,
        userId,
        timestamp: Date.now(),
      }),
    });
  }

  sendCursorUpdate(userId, userName, position, selection, color) {
    if (!this.client || !this.connected) return;

    this.client.publish({
      destination: `/app/collab/${this.sessionId}/cursor`,
      body: JSON.stringify({
        type: 'cursor_update',
        userId,
        userName,
        position,
        selection,
        color,
        timestamp: Date.now(),
      }),
    });
  }

  disconnect() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subscriptions = [];
    
    if (this.client) {
      this.client.deactivate();
      this.client = null;
    }
    
    this.connected = false;
    this.sessionId = null;
  }

  isConnected() {
    return this.connected;
  }
}

export const collabWebSocket = new CollabWebSocketService();
export default collabWebSocket;
