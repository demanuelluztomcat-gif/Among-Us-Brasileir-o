import type { ClientToServerMsg, ServerToClientMsg } from './protocol';

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: ServerToClientMsg) => void>();
  private connectPromise: Promise<void> | null = null;

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.connectPromise = null;
        resolve();
      };

      socket.onerror = () => {
        this.connectPromise = null;
        reject(new Error('Falha ao conectar ao servidor multiplayer.'));
      };

      socket.onclose = () => {
        this.connectPromise = null;
        if (this.ws === socket) {
          this.ws = null;
        }
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as ServerToClientMsg;
          for (const cb of this.listeners) {
            cb(msg);
          }
        } catch {
          // Ignore invalid JSON
        }
      };
    });

    return this.connectPromise;
  }

  public onMessage(cb: (msg: ServerToClientMsg) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public async send(msg: ClientToServerMsg) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      await this.connect();
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connectPromise = null;
  }
}

export const mpClient = new MultiplayerClient();
