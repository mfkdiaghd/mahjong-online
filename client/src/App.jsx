import React, { useState, useEffect } from 'react';
import socket from './socket';
import GameRoom from './components/GameRoom';

function App() {
  const [inRoom, setInRoom] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomData, setRoomData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    socket.on('room_update', (data) => {
      setRoomData(data);
      setInRoom(true);
      setError('');
    });

    socket.on('error', (err) => {
      setError(err.message);
    });

    return () => {
      socket.off('room_update');
      socket.off('error');
    }
  }, []);

  const createRoom = () => {
    if (!playerName) return setError('请输入您的昵称');
    socket.emit('create_room', { playerName });
  };

  const joinRoom = () => {
    if (!playerName || !roomId) return setError('请输入昵称和房间号');
    socket.emit('join_room', { roomId, playerName });
  };

  const startGame = () => {
    if (roomData) {
      socket.emit('start_game', { roomId: roomData.roomId });
    }
  };

  const leaveRoom = () => {
    setInRoom(false);
    setRoomData(null);
    setRoomId('');
    // Ideally emit leave_room event
    window.location.reload(); 
  };

  if (inRoom && roomData && roomData.status === 'playing') {
      return <GameRoom roomId={roomData.roomId} playerName={playerName} onLeave={leaveRoom} />;
  }

  return (
    <div className="min-h-screen bg-stone-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* 背景纹理 */}
      <div className="absolute inset-0 bg-paper opacity-50 z-0"></div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/60 z-0 pointer-events-none"></div>

      <div className="max-w-md w-full bg-stone-800/90 backdrop-blur-md p-8 rounded-xl shadow-2xl border border-stone-600 relative z-10 wood-border">
        <h1 className="text-5xl font-serif font-bold text-center mb-8 text-amber-500 tracking-widest drop-shadow-md">
            🀄️ 雀魂
        </h1>
        
        {error && (
            <div className="bg-red-900/50 border border-red-700 text-red-200 px-4 py-3 rounded mb-6 text-center font-serif shadow-inner">
                {error}
            </div>
        )}

        {!inRoom ? (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-serif text-stone-400 mb-2">尊姓大名</label>
              <input 
                type="text" 
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-4 py-3 rounded bg-stone-900/50 border border-stone-600 text-stone-200 focus:outline-none focus:border-amber-600 font-serif placeholder-stone-600 text-lg transition-colors"
                placeholder="请输入您的昵称"
              />
            </div>
            
            <div className="pt-6 border-t border-stone-700">
                <button 
                    onClick={createRoom}
                    className="w-full btn-gold py-4 rounded-lg font-bold font-serif text-lg tracking-wider mb-6 hover:brightness-110"
                >
                    开 设 房 间
                </button>
                
                <div className="relative mb-6">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-stone-600"></div>
                    </div>
                    <div className="relative flex justify-center text-sm font-serif">
                        <span className="px-4 bg-stone-800 text-stone-500">或加入房间</span>
                    </div>
                </div>

                <div className="flex gap-3">
                    <input 
                        type="text" 
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                        className="flex-1 px-4 py-3 rounded bg-stone-900/50 border border-stone-600 text-stone-200 focus:outline-none focus:border-amber-600 uppercase font-mono tracking-wider text-center text-lg placeholder-stone-600"
                        placeholder="房间号"
                    />
                    <button 
                        onClick={joinRoom}
                        className="px-8 btn-wood rounded-lg font-bold font-serif hover:bg-stone-700 transition-colors"
                    >
                        加 入
                    </button>
                </div>
            </div>
          </div>
        ) : (
          <div className="text-center font-serif">
             <h2 className="text-2xl font-bold mb-4 text-stone-300">房间号: <span className="text-amber-500 font-mono text-3xl ml-2">{roomData.roomId}</span></h2>
             
             <div className="bg-stone-900/60 rounded-lg p-6 mb-8 border border-stone-700 shadow-inner">
                 <h3 className="text-stone-500 text-sm mb-4 border-b border-stone-800 pb-2">在座玩家 ({roomData.players.length}/4)</h3>
                 <ul className="space-y-3">
                     {roomData.players.map(p => (
                         <li key={p.id} className="flex justify-between items-center bg-stone-800 px-4 py-3 rounded border border-stone-700">
                             <span className="text-lg text-stone-300">{p.name}</span>
                             {p.id === roomData.ownerId && <span className="text-xs bg-amber-700 text-amber-100 px-2 py-1 rounded shadow-sm">房主</span>}
                         </li>
                     ))}
                 </ul>
             </div>
             
             {roomData.ownerId === socket.id ? (
                 <button 
                    onClick={startGame}
                    disabled={roomData.players.length < 2}
                    className={`w-full py-4 rounded-lg font-bold text-xl tracking-widest transition-all ${
                        roomData.players.length >= 2 
                        ? 'btn-gold hover:scale-105' 
                        : 'bg-stone-700 text-stone-500 cursor-not-allowed border border-stone-600'
                    }`}
                 >
                    {roomData.players.length < 2 ? '等待玩家...' : '开 始 牌 局'}
                 </button>
             ) : (
                 <div className="text-stone-500 italic py-4 animate-pulse">等待房主开始...</div>
             )}
             
             <button onClick={leaveRoom} className="mt-6 text-stone-500 hover:text-red-400 transition-colors border-b border-transparent hover:border-red-400 text-sm">退出房间</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
