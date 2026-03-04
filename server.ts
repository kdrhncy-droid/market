import express, { type Express } from "express";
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

const gameState: GameState = {
  players: {},
  customers: [],
  score: 0,
};

const ITEMS: Item[] = ['🍎', '🍞', '🥛'];
const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f97316'];

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, { cors: { origin: "*" } });
  const PORT = process.env.PORT || 3000;

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));

  io.on("connection", (socket) => {
    console.log("Player joined:", socket.id);
    
    socket.on("join", (data: { name: string, color: string, hat: string }) => {
      gameState.players[socket.id] = {
        id: socket.id,
        x: GAME_WIDTH / 2 + (Math.random() * 100 - 50),
        y: GAME_HEIGHT / 2 + (Math.random() * 100 - 50),
        holding: null,
        color: data.color,
        name: data.name || "Oyuncu",
        hat: data.hat || "",
      };
      socket.emit("init", { id: socket.id, state: gameState });
    });

    socket.on("move", (data: { x: number, y: number }) => {
      if (gameState.players[socket.id]) {
        gameState.players[socket.id].x = data.x;
        gameState.players[socket.id].y = data.y;
      }
    });

    socket.on("interact", () => {
      const player = gameState.players[socket.id];
      if (!player) return;

      const px = player.x;
      const py = player.y;

      // Check stations (radius 80)
      if (Math.hypot(px - 100, py - 100) < 80) { player.holding = '🍎'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 700, py - 100) < 80) { player.holding = '🍞'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 100, py - 500) < 80) { player.holding = '🥛'; socket.emit("sound", "pickup"); }
      else if (Math.hypot(px - 700, py - 500) < 80) { player.holding = null; socket.emit("sound", "trash"); }

      // Check counter (serve customer)
      // Counter is at x: 300-580, y: 250-350
      if (px > 200 && px < 680 && py > 150 && py < 450) {
        if (player.holding) {
          // Find a customer at the counter who wants this item
          const customerIndex = gameState.customers.findIndex(c => 
            c.wants === player.holding && c.y <= c.targetY + 10
          );
          
          if (customerIndex !== -1) {
            // Success!
            gameState.score += 10;
            player.holding = null;
            gameState.customers.splice(customerIndex, 1);
            io.emit("sound", "success");
          }
        }
      }
    });

    socket.on("disconnect", () => {
      console.log("Player left:", socket.id);
      delete gameState.players[socket.id];
    });
  });

  // Game Loop
  setInterval(() => {
    // Spawn customers
    if (gameState.customers.length < 4 && Math.random() < 0.03) {
      // Define 4 slots at the counter (x positions)
      const slots = [350, 410, 470, 530];
      
      // Find an empty slot
      const occupiedSlots = gameState.customers.map(c => c.x);
      const availableSlots = slots.filter(s => !occupiedSlots.includes(s));

      if (availableSlots.length > 0) {
        // Pick a random available slot
        const randomSlot = availableSlots[Math.floor(Math.random() * availableSlots.length)];
        
        gameState.customers.push({
          id: Math.random().toString(36).substring(2, 9),
          x: randomSlot, // Fixed x position for this slot
          y: GAME_HEIGHT + 50,
          targetY: 350 + Math.random() * 20, // Slightly vary target Y for depth
          wants: ITEMS[Math.floor(Math.random() * ITEMS.length)],
          patience: 1000,
          maxPatience: 1000,
        });
        io.emit("sound", "arrive");
      }
    }

    // Update customers
    for (let i = gameState.customers.length - 1; i >= 0; i--) {
      const c = gameState.customers[i];
      if (c.y > c.targetY) {
        c.y -= 2; // Walk up
      } else {
        c.patience -= 1; // Wait
        if (c.patience <= 0) {
          gameState.score = Math.max(0, gameState.score - 5); // Penalty
          gameState.customers.splice(i, 1);
          io.emit("sound", "fail");
        }
      }
    }

    io.emit("state", gameState);
  }, 1000 / 30); // 30 FPS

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
