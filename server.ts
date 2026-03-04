import express from "express";
import { createServer as createViteServer } from "vite";
import { createServer } from "http";
import { Server } from "socket.io";

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;

type Item = '🍎' | '🍞' | '🥛' | null;

interface Player {
  id: string;
  x: number;
  y: number;
  holding: Item;
  color: string;
  name: string;
  hat: string;
}

interface Customer {
  id: string;
  x: number;
  y: number;
  targetY: number;
  wants: Item;
  patience: number;
  maxPatience: number;
}

interface GameState {
  players: Record<string, Player>;
  customers: Customer[];
  score: number;
}

interface Room {
  id: string;
  gameState: GameState;
  lastActivity: number;
}

const rooms: Record<string, Room> = {};

const ITEMS: Item[] = ['🍎', '🍞', '🥛'];
const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f97316'];

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, { cors: { origin: "*" } });
  const PORT = process.env.PORT || 3000;

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);
    let currentRoom = "";
    
    socket.on("createRoom", (callback) => {
      const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
      rooms[roomId] = {
        id: roomId,
        gameState: { players: {}, customers: [], score: 0 },
        lastActivity: Date.now()
      };
      console.log("Room created:", roomId);
      callback({ roomId });
    });

    socket.on("joinRoom", (data: { roomId: string, name: string, color: string, hat: string }, callback) => {
      const roomId = data.roomId.toUpperCase();
      if (!rooms[roomId]) {
        callback({ error: "Oda bulunamadı!" });
        return;
      }
      
      currentRoom = roomId;
      socket.join(roomId);
      
      rooms[roomId].gameState.players[socket.id] = {
        id: socket.id,
        x: GAME_WIDTH / 2 + (Math.random() * 100 - 50),
        y: GAME_HEIGHT / 2 + (Math.random() * 100 - 50),
        holding: null,
        color: data.color,
        name: data.name || "Oyuncu",
        hat: data.hat || "",
      };
      rooms[roomId].lastActivity = Date.now();
      
      console.log(`Player ${socket.id} joined room ${roomId}`);
      callback({ success: true });
      socket.emit("init", { id: socket.id, state: rooms[roomId].gameState });
    });

    socket.on("move", (data: { x: number, y: number }) => {
      if (currentRoom && rooms[currentRoom]?.gameState.players[socket.id]) {
        rooms[currentRoom].gameState.players[socket.id].x = data.x;
        rooms[currentRoom].gameState.players[socket.id].y = data.y;
        rooms[currentRoom].lastActivity = Date.now();
      }
    });

    socket.on("interact", () => {
      if (!currentRoom || !rooms[currentRoom]) return;
      const player = rooms[currentRoom].gameState.players[socket.id];
      if (!player) return;

      const px = player.x;
      const py = player.y;

      // Check stations (radius 80)
      if (Math.hypot(px - 100, py - 100) < 80) { player.holding = '🍎'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 700, py - 100) < 80) { player.holding = '🍞'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 100, py - 500) < 80) { player.holding = '🥛'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 700, py - 500) < 80) { player.holding = null; socket.emit("sound", "trash"); }

      // Check counter (serve customer)
      if (px > 200 && px < 680 && py > 150 && py < 450) {
        if (player.holding) {
          const customerIndex = rooms[currentRoom].gameState.customers.findIndex(c => 
            c.wants === player.holding && c.y <= c.targetY + 10
          );
          
          if (customerIndex !== -1) {
            rooms[currentRoom].gameState.score += 10;
            player.holding = null;
            rooms[currentRoom].gameState.customers.splice(customerIndex, 1);
            io.to(currentRoom).emit("sound", "success");
          }
        }
      }
      rooms[currentRoom].lastActivity = Date.now();
    });

    socket.on("disconnect", () => {
      console.log("Player left:", socket.id);
      if (currentRoom && rooms[currentRoom]) {
        delete rooms[currentRoom].gameState.players[socket.id];
        // Clean up empty rooms
        if (Object.keys(rooms[currentRoom].gameState.players).length === 0) {
          delete rooms[currentRoom];
          console.log("Room deleted:", currentRoom);
        }
      }
    });
  });

  // Game Loop - Update each room separately
  setInterval(() => {
    Object.values(rooms).forEach(room => {
      const gameState = room.gameState;
      
      // Spawn customers
      if (gameState.customers.length < 4 && Math.random() < 0.03) {
        const slots = [350, 410, 470, 530];
        const occupiedSlots = gameState.customers.map(c => c.x);
        const availableSlots = slots.filter(s => !occupiedSlots.includes(s));

        if (availableSlots.length > 0) {
          const randomSlot = availableSlots[Math.floor(Math.random() * availableSlots.length)];
          
          gameState.customers.push({
            id: Math.random().toString(36).substring(2, 9),
            x: randomSlot,
            y: GAME_HEIGHT + 50,
            targetY: 350 + Math.random() * 20,
            wants: ITEMS[Math.floor(Math.random() * ITEMS.length)],
            patience: 1000,
            maxPatience: 1000,
          });
          io.to(room.id).emit("sound", "arrive");
        }
      }

      // Update customers
      for (let i = gameState.customers.length - 1; i >= 0; i--) {
        const c = gameState.customers[i];
        if (c.y > c.targetY) {
          c.y -= 2;
        } else {
          c.patience -= 1;
          if (c.patience <= 0) {
            gameState.score = Math.max(0, gameState.score - 5);
            gameState.customers.splice(i, 1);
            io.to(room.id).emit("sound", "fail");
          }
        }
      }

      io.to(room.id).emit("state", gameState);
    });
  }, 1000 / 30);

  if (process.env.NODE_ENV === "production") {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("index.html", { root: "dist" });
    });
  } else {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  httpServer.listen(Number(PORT), "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
}

startServer();
