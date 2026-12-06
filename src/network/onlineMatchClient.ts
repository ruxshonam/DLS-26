import { TeamData } from '../types/game';

export interface OnlineInputPayload {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  action?: 'shoot' | 'pass' | 'through' | 'tackle' | 'switch';
  power?: number;
}

export interface OnlineStateSnapshot {
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number };
  homePlayers: { x: number; z: number; ry: number }[];
  awayPlayers: { x: number; z: number; ry: number }[];
  homeScore: number;
  awayScore: number;
  matchTimeSeconds: number;
  currentHalf: 1 | 2 | 'extra' | 'penalties' | 'ended';
  periodStatus: string;
}

export interface SavedFriend {
  accountId: string;
  accountName: string;
  flag: string;
  team: TeamData;
  addedAt: number;
}

export const FLAG_OPTIONS: { code: string; label: string }[] = [
  { code: 'UZ', label: "O'zbekiston" },
  { code: 'TR', label: 'Turkiya' },
  { code: 'BR', label: 'Braziliya' },
  { code: 'AR', label: 'Argentina' },
  { code: 'ES', label: 'Ispaniya' },
  { code: 'EN', label: 'Angliya' },
  { code: 'FR', label: 'Fransiya' },
  { code: 'DE', label: 'Germaniya' },
];

const ACCOUNT_ID_KEY = 'dls3d_account_id';
const ACCOUNT_NAME_KEY = 'dls3d_account_name';
const ACCOUNT_FLAG_KEY = 'dls3d_account_flag';
const SAVED_FRIENDS_KEY = 'dls3d_saved_friends';

export function getMyAccountId(): string {
  try {
    const existing = localStorage.getItem(ACCOUNT_ID_KEY);
    if (existing) return existing;
    const created = `acc_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(ACCOUNT_ID_KEY, created);
    return created;
  } catch {
    return 'acc_default';
  }
}

export function getMyAccountName(fallbackTeamName: string): string {
  try {
    const saved = localStorage.getItem(ACCOUNT_NAME_KEY);
    if (saved && saved.trim()) return saved;
  } catch {}
  return fallbackTeamName;
}

export function saveMyAccountName(name: string) {
  try {
    localStorage.setItem(ACCOUNT_NAME_KEY, name.trim());
  } catch {}
}

export function getMyFlag(): string {
  try {
    const saved = localStorage.getItem(ACCOUNT_FLAG_KEY);
    if (saved) return saved;
  } catch {}
  return 'UZ';
}

export function saveMyFlag(flag: string) {
  try {
    localStorage.setItem(ACCOUNT_FLAG_KEY, flag);
  } catch {}
}

export function getSavedFriends(): SavedFriend[] {
  try {
    const raw = localStorage.getItem(SAVED_FRIENDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveSavedFriends(friends: SavedFriend[]): SavedFriend[] {
  try {
    localStorage.setItem(SAVED_FRIENDS_KEY, JSON.stringify(friends));
  } catch {}
  return friends;
}

export function addOrUpdateSavedFriend(friend: SavedFriend): SavedFriend[] {
  const list = getSavedFriends().filter(f => f.accountId !== friend.accountId);
  const next = [friend, ...list];
  return saveSavedFriends(next);
}

export function removeSavedFriend(accountId: string): SavedFriend[] {
  const next = getSavedFriends().filter(f => f.accountId !== accountId);
  return saveSavedFriends(next);
}

type MessageHandler = (msg: any) => void;

class OnlineMatchClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<MessageHandler>();
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  public role: 'host' | 'guest' | null = null;
  public roomId: string | null = null;
  public remoteTeam: TeamData | null = null;

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
    }

    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      const timeout = setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          reject(new Error('Server bilan ulanish vaqti tugadi'));
        }
      }, 8000);

      ws.onopen = () => {
        clearTimeout(timeout);
        this.startHeartbeat();
        resolve();
      };

      ws.onmessage = event => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'pong') return;
          if (msg.type === 'room_created') {
            this.role = 'host';
            this.roomId = msg.roomId;
          } else if (msg.type === 'room_joined') {
            this.role = 'guest';
            this.roomId = msg.roomId;
            this.remoteTeam = msg.hostTeam;
          } else if (msg.type === 'guest_joined') {
            this.remoteTeam = msg.guestTeam;
          } else if (msg.type === 'friend_match_start') {
            this.role = msg.role;
            this.roomId = msg.roomId;
            this.remoteTeam = msg.opponentTeam;
          }
          this.listeners.forEach(cb => cb(msg));
        } catch {}
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        this.listeners.forEach(cb => cb({ type: 'error', message: 'Serverga ulanishda xatolik yuz berdi' }));
        reject(new Error('WebSocket error'));
      };

      ws.onclose = () => {
        this.stopHeartbeat();
      };
    });
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20000);
  }

  private stopHeartbeat() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public subscribe(handler: MessageHandler): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  public async registerPresence(team: TeamData, inFrendmatch: boolean) {
    await this.connect();
    this.ws?.send(
      JSON.stringify({
        type: 'register_presence',
        accountId: getMyAccountId(),
        accountName: getMyAccountName(team.name),
        flag: getMyFlag(),
        team,
        inFrendmatch,
      })
    );
  }

  public async checkFriends(friendIds: string[]) {
    await this.connect();
    this.ws?.send(JSON.stringify({ type: 'check_friends', friendIds }));
  }

  public async createThreeDigitCode(team: TeamData) {
    await this.connect();
    this.ws?.send(
      JSON.stringify({
        type: 'create_code_3',
        accountId: getMyAccountId(),
        accountName: getMyAccountName(team.name),
        flag: getMyFlag(),
        team,
      })
    );
  }

  public async lookupThreeDigitCode(code: string) {
    await this.connect();
    this.ws?.send(JSON.stringify({ type: 'lookup_code_3', code: code.trim() }));
  }

  public async connectToFriend(targetAccountId: string, myTeam: TeamData) {
    await this.connect();
    this.ws?.send(
      JSON.stringify({
        type: 'connect_friend',
        targetAccountId,
        fromAccountId: getMyAccountId(),
        fromName: getMyAccountName(myTeam.name),
        fromFlag: getMyFlag(),
        fromTeam: myTeam,
      })
    );
  }

  public async createRoom(team: TeamData) {
    await this.connect();
    this.ws?.send(JSON.stringify({ type: 'create_room', team }));
  }

  public async joinRoom(roomId: string, team: TeamData) {
    await this.connect();
    this.ws?.send(JSON.stringify({ type: 'join_room', roomId: roomId.trim(), team }));
  }

  public sendRelay(payload: Record<string, any>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'relay', ...payload }));
    }
  }

  public disconnect() {
    this.stopHeartbeat();
    this.role = null;
    this.roomId = null;
    this.remoteTeam = null;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}

export const onlineMatchClient = new OnlineMatchClient();
