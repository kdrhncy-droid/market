import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const PLAYER_SPEED = 5;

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

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f97316', '#ec4899'];
const HATS = ['', '👑', '🎀', '🎩', '🧢', '🐱'];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [score, setScore] = useState(0);
  const [myId, setMyId] = useState<string>('');
  
  // Room State
  const [screen, setScreen] = useState<'menu' | 'customize' | 'game'>('menu');
  const [roomId, setRoomId] = useState('');
  const [roomInput, setRoomInput] = useState('');
  const [roomError, setRoomError] = useState('');
  
  // Customization State
  const [playerName, setPlayerName] = useState('');
  const [playerColor, setPlayerColor] = useState(COLORS[0]);
  const [playerHat, setPlayerHat] = useState(HATS[0]);
  
  const gameStateRef = useRef<GameState>({ players: {}, customers: [], score: 0 });
  const localPlayerRef = useRef({ x: 400, y: 300 });
  const keys = useRef({ w: false, a: false, s: false, d: false });
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playSound = (type: string) => {
    if (!audioCtxRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtxRef.current = new AudioContextClass();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (type === 'pickup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.1);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'trash') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.1);
      osc.frequency.setValueAtTime(659.25, now + 0.2);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.setValueAtTime(0.1, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'fail') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.4);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'arrive') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.setValueAtTime(800, now + 0.1);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  };

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on('init', (data: { id: string, state: GameState }) => {
      console.log("Init received:", data);
      setMyId(data.id);
      gameStateRef.current = data.state;
      const player = data.state.players[data.id];
      if (player) {
        localPlayerRef.current.x = player.x;
        localPlayerRef.current.y = player.y;
      }
    });

    newSocket.on('state', (state: GameState) => {
      gameStateRef.current = state;
      setScore(state.score);
    });

    newSocket.on('sound', (type: string) => {
      playSound(type);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'game') return;
      if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume();
      if (e.key === 'w' || e.key === 'ArrowUp') keys.current.w = true;
      if (e.key === 'a' || e.key === 'ArrowLeft') keys.current.a = true;
      if (e.key === 's' || e.key === 'ArrowDown') keys.current.s = true;
      if (e.key === 'd' || e.key === 'ArrowRight') keys.current.d = true;
      if (e.key === ' ' || e.key === 'e') newSocket.emit('interact');
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (screen !== 'game') return;
      if (e.key === 'w' || e.key === 'ArrowUp') keys.current.w = false;
      if (e.key === 'a' || e.key === 'ArrowLeft') keys.current.a = false;
      if (e.key === 's' || e.key === 'ArrowDown') keys.current.s = false;
      if (e.key === 'd' || e.key === 'ArrowRight') keys.current.d = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      newSocket.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [screen]);

  // Game Loop
  useEffect(() => {
    if (screen !== 'game') return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let lastEmitTime = 0;

    const render = (time: number) => {
      // 1. Update Local Player Position
      let dx = 0;
      let dy = 0;
      if (keys.current.w) dy -= PLAYER_SPEED;
      if (keys.current.s) dy += PLAYER_SPEED;
      if (keys.current.a) dx -= PLAYER_SPEED;
      if (keys.current.d) dx += PLAYER_SPEED;

      if (dx !== 0 || dy !== 0) {
        // Normalize diagonal movement
        if (dx !== 0 && dy !== 0) {
          const length = Math.sqrt(dx * dx + dy * dy);
          dx = (dx / length) * PLAYER_SPEED;
          dy = (dy / length) * PLAYER_SPEED;
        }

        localPlayerRef.current.x = Math.max(20, Math.min(GAME_WIDTH - 20, localPlayerRef.current.x + dx));
        localPlayerRef.current.y = Math.max(20, Math.min(GAME_HEIGHT - 20, localPlayerRef.current.y + dy));

        // Emit position to server (throttle to 20fps)
        if (time - lastEmitTime > 50 && socket) {
          socket.emit('move', { x: localPlayerRef.current.x, y: localPlayerRef.current.y });
          lastEmitTime = time;
        }
      }

      // 2. Clear Canvas
      ctx.fillStyle = '#fef3c7'; // Warm floor color
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      // 3. Draw Stations
      const drawStation = (x: number, y: number, color: string, icon: string, label: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(x - 40, y - 40, 80, 80);
        ctx.fillStyle = '#000';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, x, y - 10);
        ctx.font = '14px Arial';
        ctx.fillText(label, x, y + 25);
      };

      drawStation(100, 100, '#fca5a5', '🍎', 'Elma');
      drawStation(700, 100, '#fdba74', '🍞', 'Ekmek');
      drawStation(100, 500, '#bae6fd', '🥛', 'Süt');
      drawStation(700, 500, '#d1d5db', '🗑️', 'Çöp');

      // 4. Draw Counter
      ctx.fillStyle = '#8b5cf6'; // Purple counter
      ctx.fillRect(300, 250, 280, 100);
      ctx.fillStyle = '#fff';
      ctx.font = '20px Arial';
      ctx.fillText('KASA', 440, 300);

      // 5. Draw Customers
      const state = gameStateRef.current;
      state.customers.forEach((c: Customer) => {
        // Body
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 25, 0, Math.PI * 2);
        ctx.fill();
        
        // Wants Bubble
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(c.x + 25, c.y - 25, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.font = '20px Arial';
        ctx.fillText(c.wants || '?', c.x + 25, c.y - 25);

        // Patience Bar
        const patienceWidth = 50;
        const patiencePercent = c.patience / c.maxPatience;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(c.x - 25, c.y + 30, patienceWidth, 6);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(c.x - 25, c.y + 30, patienceWidth * patiencePercent, 6);
      });

      // 6. Draw Players
      const statePlayers = gameStateRef.current.players;
      if (myId && statePlayers[myId]) {
        Object.values(statePlayers).forEach((p: Player) => {
          const isMe = p.id === myId;
          const x = isMe ? localPlayerRef.current.x : p.x;
          const y = isMe ? localPlayerRef.current.y : p.y;

          // Player Body
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = isMe ? '#000' : '#fff';
          ctx.stroke();

          // Hat
          if (p.hat) {
            ctx.fillStyle = '#000';
            ctx.font = '24px Arial';
            ctx.fillText(p.hat, x, y - 25);
          }

          // Holding Item
          if (p.holding) {
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(x + 15, y - 15, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#000';
            ctx.font = '16px Arial';
            ctx.fillText(p.holding, x + 15, y - 15);
          }

          // Name tag
          ctx.fillStyle = '#000';
          ctx.font = 'bold 14px Arial';
          ctx.fillText(p.name, x, y + 35);
        });
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render(0);

    return () => cancelAnimationFrame(animationFrameId);
  }, [myId, socket, screen]);

  // Handle Mobile Controls
  const handleInteract = () => {
    if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume();
    if (socket) socket.emit('interact');
  };

  const handleTouchStart = (dir: 'w' | 'a' | 's' | 'd') => {
    if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume();
    keys.current[dir] = true;
  };
  const handleTouchEnd = (dir: 'w' | 'a' | 's' | 'd') => {
    keys.current[dir] = false;
  };

  const handleCreateRoom = () => {
    if (!socket) return;
    socket.emit("createRoom", (response: { roomId: string }) => {
      setRoomId(response.roomId);
      setScreen('customize');
    });
  };

  const handleJoinRoom = () => {
    if (!roomInput.trim()) {
      setRoomError('Oda kodu girin!');
      return;
    }
    setRoomId(roomInput.toUpperCase());
    setScreen('customize');
    setRoomError('');
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) return;
    
    if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume();
    
    if (socket) {
      socket.emit('joinRoom', {
        roomId,
        name: playerName.trim(),
        color: playerColor,
        hat: playerHat
      }, (response: { success?: boolean, error?: string }) => {
        if (response.error) {
          setRoomError(response.error);
          setScreen('menu');
        } else {
          setScreen('game');
        }
      });
    }
  };

  if (screen === 'menu') {
    return (
      <div className="w-full h-screen bg-stone-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
          <h1 className="text-4xl font-black text-center mb-2 text-stone-800">🏪 Bizim Market</h1>
          <p className="text-center text-stone-500 mb-8 font-medium">Çok Oyunculu Mod</p>
          
          <div className="space-y-4">
            <button 
              onClick={handleCreateRoom}
              className="w-full py-4 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-black text-lg transition-colors shadow-lg"
            >
              🎮 YENİ ODA OLUŞTUR
            </button>
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-white text-stone-500 font-medium">veya</span>
              </div>
            </div>
            
            <div>
              <input 
                type="text" 
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="ODA KODU GİR"
                className="w-full px-4 py-3 rounded-xl border-2 border-stone-200 focus:border-emerald-500 focus:ring-0 outline-none transition-colors text-lg font-bold text-center uppercase"
              />
              {roomError && <p className="text-red-500 text-sm mt-2 text-center font-medium">{roomError}</p>}
            </div>
            
            <button 
              onClick={handleJoinRoom}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-black text-lg transition-colors shadow-lg"
            >
              🚪 ODAYA KATIL
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'customize') {
    return (
      <div className="w-full h-screen bg-stone-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
          <div className="text-center mb-6">
            <h1 className="text-3xl font-black text-stone-800 mb-2">Karakterini Oluştur</h1>
            <div className="bg-emerald-100 text-emerald-800 px-4 py-2 rounded-xl inline-block">
              <span className="font-bold">ODA KODU:</span> <span className="text-2xl font-black ml-2">{roomId}</span>
            </div>
            <p className="text-stone-500 text-sm mt-2 font-medium">Bu kodu arkadaşınla paylaş!</p>
          </div>
          
          <form onSubmit={handleJoin} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">İsmin (veya Lakabın)</label>
              <input 
                type="text" 
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={10}
                placeholder="Örn: Aşkım"
                className="w-full px-4 py-3 rounded-xl border-2 border-stone-200 focus:border-blue-500 focus:ring-0 outline-none transition-colors text-lg font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Rengini Seç</label>
              <div className="flex gap-2 justify-between">
                {COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPlayerColor(c)}
                    className={`w-10 h-10 rounded-full transition-transform ${playerColor === c ? 'scale-125 ring-4 ring-offset-2 ring-stone-800' : 'hover:scale-110'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Şapkanı Seç</label>
              <div className="flex gap-2 justify-between bg-stone-100 p-2 rounded-xl">
                {HATS.map(h => (
                  <button
                    key={h || 'none'}
                    type="button"
                    onClick={() => setPlayerHat(h)}
                    className={`w-12 h-12 rounded-lg text-2xl flex items-center justify-center transition-all ${playerHat === h ? 'bg-white shadow-md scale-110' : 'hover:bg-white/50'}`}
                  >
                    {h || '❌'}
                  </button>
                ))}
              </div>
            </div>

            <button 
              type="submit"
              className="w-full py-4 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-black text-lg transition-colors shadow-lg shadow-blue-500/30"
            >
              DÜKKANA GİR 🚀
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-screen bg-stone-900 flex flex-col items-center justify-center overflow-hidden touch-none select-none">
      
      {/* Top Bar */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-10 pointer-events-none">
        <div className="bg-white/90 backdrop-blur px-6 py-3 rounded-2xl shadow-xl border border-stone-200">
          <h1 className="text-2xl font-black text-stone-800 tracking-tight">Bizim Market 🏪</h1>
        </div>
        <div className="bg-emerald-500 text-white px-6 py-3 rounded-2xl shadow-xl border border-emerald-600">
          <span className="text-sm font-bold opacity-80 uppercase tracking-wider">Ciro</span>
          <div className="text-3xl font-black">${score}</div>
        </div>
      </div>

      {/* Game Canvas Container */}
      <div className="relative w-full max-w-4xl aspect-[4/3] bg-black rounded-3xl overflow-hidden shadow-2xl border-4 border-stone-800">
        <canvas
          ref={canvasRef}
          width={GAME_WIDTH}
          height={GAME_HEIGHT}
          className="w-full h-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>

      {/* Mobile Controls (Hidden on larger screens) */}
      <div className="absolute bottom-8 left-8 md:hidden">
        <div className="grid grid-cols-3 gap-2 w-32 h-32">
          <div />
          <button 
            onPointerDown={() => handleTouchStart('w')} onPointerUp={() => handleTouchEnd('w')} onPointerLeave={() => handleTouchEnd('w')}
            className="bg-white/20 active:bg-white/40 rounded-xl flex items-center justify-center text-2xl backdrop-blur-sm"
          >⬆️</button>
          <div />
          <button 
            onPointerDown={() => handleTouchStart('a')} onPointerUp={() => handleTouchEnd('a')} onPointerLeave={() => handleTouchEnd('a')}
            className="bg-white/20 active:bg-white/40 rounded-xl flex items-center justify-center text-2xl backdrop-blur-sm"
          >⬅️</button>
          <button 
            onPointerDown={() => handleTouchStart('s')} onPointerUp={() => handleTouchEnd('s')} onPointerLeave={() => handleTouchEnd('s')}
            className="bg-white/20 active:bg-white/40 rounded-xl flex items-center justify-center text-2xl backdrop-blur-sm"
          >⬇️</button>
          <button 
            onPointerDown={() => handleTouchStart('d')} onPointerUp={() => handleTouchEnd('d')} onPointerLeave={() => handleTouchEnd('d')}
            className="bg-white/20 active:bg-white/40 rounded-xl flex items-center justify-center text-2xl backdrop-blur-sm"
          >➡️</button>
        </div>
      </div>

      <div className="absolute bottom-8 right-8 md:hidden">
        <button 
          onClick={handleInteract}
          className="w-24 h-24 bg-blue-500 active:bg-blue-600 text-white rounded-full shadow-2xl font-black text-xl border-4 border-blue-400 flex items-center justify-center"
        >
          AL/VER
        </button>
      </div>

      {/* PC Instructions */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-stone-400 text-sm hidden md:block font-medium">
        Hareket: <kbd className="bg-stone-800 px-2 py-1 rounded text-stone-200 mx-1">W A S D</kbd> | 
        Etkileşim: <kbd className="bg-stone-800 px-2 py-1 rounded text-stone-200 mx-1">BOŞLUK</kbd>
      </div>
    </div>
  );
}
