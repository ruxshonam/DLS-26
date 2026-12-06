import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());

interface Room {
  id: string;
  host: WebSocket;
  guest?: WebSocket;
  hostTeam?: unknown;
  guestTeam?: unknown;
}

interface OnlineAccountEntry {
  accountId: string;
  accountName: string;
  flag: string;
  team: unknown;
  inFrendmatch: boolean;
  ws: WebSocket;
}

interface ThreeDigitCodeEntry {
  code: string;
  accountId: string;
  accountName: string;
  flag: string;
  team: unknown;
  ws: WebSocket;
  expiresAt: number;
}

const rooms = new Map<string, Room>();
const onlineAccounts = new Map<string, OnlineAccountEntry>();
const threeDigitCodes = new Map<string, ThreeDigitCodeEntry>();
const wsRooms = new Map<WebSocket, string>();
const wsAccounts = new Map<WebSocket, string>();

const CODE_TTL_MS = 4 * 60 * 1000; // 4 minutes

function pruneExpiredCodes() {
  const now = Date.now();
  for (const [code, entry] of threeDigitCodes.entries()) {
    if (now > entry.expiresAt || entry.ws.readyState !== WebSocket.OPEN) {
      threeDigitCodes.delete(code);
    }
  }
}

function broadcastPresenceUpdate(accountId: string, online: boolean, inFrendmatch: boolean, accountName?: string, flag?: string, team?: unknown) {
  const payload = JSON.stringify({
    type: 'presence_update',
    accountId,
    online,
    inFrendmatch,
    accountName,
    flag,
    team,
  });
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

wss.on('connection', (ws: WebSocket) => {
  ws.on('message', (data: string) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (msg.type === 'register_presence') {
        const accountId = String(msg.accountId || '').trim();
        if (!accountId) return;
        const entry: OnlineAccountEntry = {
          accountId,
          accountName: String(msg.accountName || 'Player'),
          flag: String(msg.flag || 'UZ'),
          team: msg.team,
          inFrendmatch: Boolean(msg.inFrendmatch),
          ws,
        };
        onlineAccounts.set(accountId, entry);
        wsAccounts.set(ws, accountId);
        broadcastPresenceUpdate(accountId, true, entry.inFrendmatch, entry.accountName, entry.flag, entry.team);
        return;
      }

      if (msg.type === 'check_friends') {
        const friendIds = Array.isArray(msg.friendIds) ? msg.friendIds : [];
        const statuses: Record<string, { online: boolean; inFrendmatch: boolean; accountName?: string; flag?: string; team?: unknown }> = {};
        for (const fid of friendIds) {
          const entry = onlineAccounts.get(String(fid));
          const isOnline = Boolean(entry && entry.ws.readyState === WebSocket.OPEN);
          statuses[String(fid)] = isOnline && entry
            ? {
                online: true,
                inFrendmatch: entry.inFrendmatch,
                accountName: entry.accountName,
                flag: entry.flag,
                team: entry.team,
              }
            : { online: false, inFrendmatch: false };
        }
        ws.send(JSON.stringify({ type: 'friends_status', statuses }));
        return;
      }

      if (msg.type === 'create_code_3') {
        pruneExpiredCodes();
        // Remove any previous active code belonging to this socket/account
        for (const [oldCode, entry] of threeDigitCodes.entries()) {
          if (entry.ws === ws || entry.accountId === msg.accountId) {
            threeDigitCodes.delete(oldCode);
          }
        }

        let code = '';
        for (let attempt = 0; attempt < 50; attempt++) {
          const candidate = String(Math.floor(100 + Math.random() * 900));
          if (!threeDigitCodes.has(candidate)) {
            code = candidate;
            break;
          }
        }
        if (!code) {
          code = String(Math.floor(100 + Math.random() * 900));
        }

        const expiresAt = Date.now() + CODE_TTL_MS;
        const accountId = String(msg.accountId || `acc_${Date.now()}`);
        const accountName = String(msg.accountName || 'Player');
        const flag = String(msg.flag || 'UZ');

        onlineAccounts.set(accountId, {
          accountId,
          accountName,
          flag,
          team: msg.team,
          inFrendmatch: true,
          ws,
        });
        wsAccounts.set(ws, accountId);

        threeDigitCodes.set(code, {
          code,
          accountId,
          accountName,
          flag,
          team: msg.team,
          ws,
          expiresAt,
        });

        ws.send(JSON.stringify({ type: 'code_3_created', code, expiresAt }));
        broadcastPresenceUpdate(accountId, true, true, accountName, flag, msg.team);
        return;
      }

      if (msg.type === 'lookup_code_3') {
        pruneExpiredCodes();
        const code = String(msg.code || '').trim();
        const entry = threeDigitCodes.get(code);
        if (!entry || Date.now() > entry.expiresAt || entry.ws.readyState !== WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'code_3_error',
              message: "3 raqamli kod topilmadi yoki 4 daqiqalik vaqti tugagan!",
            })
          );
          return;
        }

        ws.send(
          JSON.stringify({
            type: 'code_3_found',
            friend: {
              accountId: entry.accountId,
              accountName: entry.accountName,
              flag: entry.flag,
              team: entry.team,
              online: true,
              inFrendmatch: true,
            },
          })
        );
        return;
      }

      if (msg.type === 'connect_friend') {
        const targetId = String(msg.targetAccountId || '');
        const targetEntry = onlineAccounts.get(targetId);

        if (!targetEntry || targetEntry.ws.readyState !== WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: "Do'stingiz hozir oflayn (Qizil nuqta). O'yinga kirishini kuting.",
            })
          );
          return;
        }

        const roomId = Math.floor(100000 + Math.random() * 900000).toString();
        rooms.set(roomId, {
          id: roomId,
          host: targetEntry.ws,
          guest: ws,
          hostTeam: targetEntry.team,
          guestTeam: msg.fromTeam,
        });
        wsRooms.set(targetEntry.ws, roomId);
        wsRooms.set(ws, roomId);

        targetEntry.ws.send(
          JSON.stringify({
            type: 'friend_match_start',
            role: 'host',
            roomId,
            opponentTeam: msg.fromTeam,
            opponentName: msg.fromName,
          })
        );
        ws.send(
          JSON.stringify({
            type: 'friend_match_start',
            role: 'guest',
            roomId,
            opponentTeam: targetEntry.team,
            opponentName: targetEntry.accountName,
          })
        );
        return;
      }

      if (msg.type === 'create_room') {
        const roomId = Math.floor(100000 + Math.random() * 900000).toString();
        rooms.set(roomId, {
          id: roomId,
          host: ws,
          hostTeam: msg.team,
        });
        wsRooms.set(ws, roomId);
        ws.send(JSON.stringify({ type: 'room_created', roomId, role: 'host' }));
      } else if (msg.type === 'join_room') {
        const room = rooms.get(msg.roomId);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: 'Xona topilmadi (Room not found)' }));
          return;
        }
        if (room.guest) {
          ws.send(JSON.stringify({ type: 'error', message: 'Xona band (Room is already full)' }));
          return;
        }
        room.guest = ws;
        room.guestTeam = msg.team;
        wsRooms.set(ws, msg.roomId);

        ws.send(JSON.stringify({ type: 'room_joined', roomId: msg.roomId, role: 'guest', hostTeam: room.hostTeam }));
        if (room.host.readyState === WebSocket.OPEN) {
          room.host.send(JSON.stringify({ type: 'guest_joined', guestTeam: msg.team }));
        }
      } else if (msg.type === 'relay') {
        const userRoomId = wsRooms.get(ws);
        if (userRoomId && rooms.has(userRoomId)) {
          const room = rooms.get(userRoomId)!;
          const target = ws === room.host ? room.guest : room.host;
          if (target && target.readyState === WebSocket.OPEN) {
            target.send(JSON.stringify(msg));
          }
        }
      }
    } catch {
      // ignore malformed message
    }
  });

  ws.on('close', () => {
    const accountId = wsAccounts.get(ws);
    if (accountId) {
      const current = onlineAccounts.get(accountId);
      if (current && current.ws === ws) {
        onlineAccounts.delete(accountId);
        broadcastPresenceUpdate(accountId, false, false);
      }
      wsAccounts.delete(ws);
    }

    for (const [code, entry] of threeDigitCodes.entries()) {
      if (entry.ws === ws) {
        threeDigitCodes.delete(code);
      }
    }

    const userRoomId = wsRooms.get(ws);
    if (userRoomId && rooms.has(userRoomId)) {
      const room = rooms.get(userRoomId)!;
      const other = ws === room.host ? room.guest : room.host;
      if (other && other.readyState === WebSocket.OPEN) {
        other.send(JSON.stringify({ type: 'opponent_disconnected' }));
      }
      rooms.delete(userRoomId);
    }
    wsRooms.delete(ws);
  });
});

// Google Search Console & Crawler endpoints
app.get('/robots.txt', (req, res) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', activeRooms: rooms.size, onlineUsers: onlineAccounts.size });
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const port = process.env.PORT || 3000;
  server.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

start();
