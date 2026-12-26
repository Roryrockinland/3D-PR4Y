/**
 * Lightweight Yjs CRDT + Presence WebSocket Relay Server
 * Jalankan dengan: npm run collab-server
 */
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 1234;
const wss = new WebSocketServer({ port: PORT });

// Map<roomName, Set<WebSocket>>
const rooms = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const room = url.searchParams.get('room') || 'default-bim-room';

  if (!rooms.has(room)) {
    rooms.set(room, new Set());
  }
  const peers = rooms.get(room);
  peers.add(ws);

  console.log(`[Collab] Client bergabung ke room "${room}" (total: ${peers.size})`);

  ws.on('message', (data, isBinary) => {
    for (const peer of peers) {
      if (peer !== ws && peer.readyState === 1) {
        peer.send(data, { binary: isBinary });
      }
    }
  });

  ws.on('close', () => {
    peers.delete(ws);
    if (peers.size === 0) rooms.delete(room);
    console.log(`[Collab] Client keluar dari room "${room}" (sisa: ${peers.size})`);
  });
});

console.log(`WebBIM Yjs Collaboration Server berjalan di ws://localhost:${PORT}`);
