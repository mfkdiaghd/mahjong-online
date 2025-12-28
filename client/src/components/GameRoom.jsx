import React, { useState, useEffect } from 'react';
import socket from '../socket';
import Tile from './Tile';

const GameRoom = ({ roomId, playerName, onLeave }) => {
    const [gameState, setGameState] = useState(null);
    const [myHand, setMyHand] = useState([]);
    const [selectedTile, setSelectedTile] = useState(null);
    const [error, setError] = useState('');
    const [pendingActions, setPendingActions] = useState([]);

    useEffect(() => {
        socket.on('game_start', (data) => {
            console.log('Game started', data);
            setGameState(data.state);
            updateMyHand(data.state);
        });

        socket.on('game_update', (state) => {
            console.log('Game updated', state);
            setGameState(state);
            updateMyHand(state);
            setPendingActions([]); // Clear old actions
        });
        
        socket.on('game_over', (data) => {
            alert(`Game Over: ${data.result}`);
        });

        socket.on('error', (err) => {
            setError(err.message);
            setTimeout(() => setError(''), 3000);
        });

        // Request initial state
        socket.emit('get_game_state', { roomId });

        return () => {
            socket.off('game_start');
            socket.off('game_update');
            socket.off('game_over');
            socket.off('error');
        };
    }, []);

    const updateMyHand = (state) => {
        if (state && state.hands[socket.id]) {
            setMyHand(state.hands[socket.id]);
        }
    };

    const handleDiscard = () => {
        if (!selectedTile) return;
        socket.emit('action', {
            roomId,
            action: 'discard',
            payload: { tile: selectedTile }
        });
        setSelectedTile(null);
    };

    const handleAction = (action) => {
        socket.emit('action', {
            roomId,
            action,
            payload: {}
        });
    };

    if (!gameState) return (
        <div className="flex flex-col items-center justify-center h-screen bg-felt text-amber-100">
            <div className="text-2xl font-serif animate-pulse">正在布置牌桌...</div>
        </div>
    );

    const isMyTurn = gameState.currentPlayer === socket.id;
    const myPendingAction = gameState.pendingResponses?.find(p => p.playerId === socket.id);
    const showResponseButtons = gameState.state === 'WAIT_RESPONSE' && myPendingAction;

    return (
        <div className="flex flex-col h-screen bg-stone-900 relative overflow-hidden">
            {/* 桌布背景 */}
            <div className="absolute inset-0 bg-felt z-0"></div>

            {/* 顶部信息栏 */}
            <div className="relative z-10 flex justify-between items-center p-3 bg-stone-900/50 backdrop-blur-sm border-b border-stone-700 text-stone-200 shadow-lg">
                <div className="flex gap-4 font-serif">
                    <span className="text-amber-500">🀄️ 房间: {roomId}</span>
                    <span>👤 {playerName}</span>
                </div>
                <div className="flex gap-2">
                     <div className="bg-black/30 px-3 py-1 rounded border border-white/10 text-sm">
                        剩余牌数: <span className="text-amber-400 font-bold text-lg">{gameState.deckCount}</span>
                     </div>
                     <button onClick={onLeave} className="btn-wood px-3 py-1 rounded text-sm font-serif">退出</button>
                </div>
            </div>

            {/* 错误提示 */}
            {error && (
                <div className="absolute top-16 left-1/2 transform -translate-x-1/2 bg-red-900/90 text-red-100 px-6 py-2 rounded-lg shadow-xl border border-red-700 z-50 font-serif animate-bounce">
                    {error}
                </div>
            )}

            {/* 操作提示层 (吃碰杠胡) */}
            {showResponseButtons && (
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex gap-6 bg-black/80 p-6 rounded-xl border-2 border-amber-600 shadow-2xl z-50">
                    <div className="text-amber-500 mb-2 absolute -top-10 w-full text-center font-bold text-xl tracking-widest shadow-black drop-shadow-md">⚠️ 轮到你了</div>
                    {myPendingAction.actions.map(action => (
                        <button 
                            key={action}
                            onClick={() => handleAction(action)}
                            className="btn-gold px-8 py-3 rounded-lg font-bold text-xl uppercase tracking-wider"
                        >
                            {action}
                        </button>
                    ))}
                    <button 
                        onClick={() => handleAction('pass')}
                        className="btn-wood px-6 py-3 rounded-lg font-bold text-lg text-stone-400"
                    >
                        过
                    </button>
                </div>
            )}

            {/* 游戏区域 */}
            <div className="flex-1 flex flex-col relative z-10 p-4">
                
                {/* 对手区域 (简化) */}
                <div className="flex-1 flex justify-center items-start pt-4">
                     <div className="flex flex-col items-center gap-2">
                        <div className="bg-stone-800/80 px-4 py-1 rounded-full text-stone-300 text-sm border border-stone-600">
                            对手
                        </div>
                        <div className="flex gap-1 justify-center opacity-90">
                             {/* 对手的手牌背面 */}
                             {Array(13).fill(0).map((_, i) => (
                                 <Tile key={i} size="small" faceUp={false} />
                             ))}
                        </div>
                     </div>
                </div>

                {/* 牌河 (Discards) */}
                <div className="flex-[2] flex items-center justify-center my-4">
                     <div className="w-full max-w-3xl aspect-[2/1] bg-black/20 rounded-xl border border-white/5 p-6 flex flex-wrap content-center justify-center gap-1 shadow-inner relative">
                         {/* 牌河中心提示 */}
                         <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white/5 pointer-events-none text-6xl font-serif font-bold">
                            牌河
                         </div>

                         {gameState.discards.map((d, i) => (
                             <Tile key={i} tile={d.tile} size="small" className="opacity-90 hover:opacity-100 hover:scale-110 z-0 hover:z-10" />
                         ))}

                         {/* 最后打出的一张牌高亮显示 */}
                         {gameState.lastDiscard && (
                             <div className="absolute -right-24 top-1/2 transform -translate-y-1/2 flex flex-col items-center animate-pulse">
                                 <span className="text-amber-400 text-sm mb-2 font-serif shadow-black drop-shadow-md">最新打出</span>
                                 <Tile tile={gameState.lastDiscard.tile} size="normal" className="shadow-[0_0_15px_rgba(251,191,36,0.5)]" />
                             </div>
                         )}
                     </div>
                </div>

                {/* 玩家手牌区域 */}
                <div className="h-40 flex flex-col justify-end items-center pb-2">
                    <div className="mb-4 text-center h-8">
                        {isMyTurn ? (
                            <span className="text-amber-400 font-bold text-xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] animate-bounce inline-block">
                                👇 请出牌
                            </span>
                        ) : (
                            <span className="text-stone-400 text-sm">等待其他玩家...</span>
                        )}
                    </div>
                    
                    <div className="flex items-end gap-1 px-4 py-4 bg-gradient-to-t from-black/60 to-transparent rounded-xl w-full max-w-5xl justify-center">
                        {myHand.map((tile, index) => (
                            <div key={`${tile}-${index}`} className={`${selectedTile === tile ? '-translate-y-6' : ''} transition-transform duration-200`}>
                                <Tile 
                                    tile={tile} 
                                    onClick={() => isMyTurn && setSelectedTile(tile)}
                                    isSelected={selectedTile === tile}
                                    size="normal"
                                    className="hover:-translate-y-2"
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* 底部操作栏 */}
            <div className="h-20 bg-stone-900 border-t border-stone-800 flex items-center justify-center gap-6 relative z-20 shadow-[0_-5px_20px_rgba(0,0,0,0.5)]">
                <button 
                    onClick={handleDiscard}
                    disabled={!isMyTurn || !selectedTile}
                    className={`
                        px-10 py-3 rounded-lg font-bold text-xl font-serif tracking-widest transition-all
                        ${isMyTurn && selectedTile 
                            ? 'btn-gold hover:scale-105' 
                            : 'bg-stone-700 text-stone-500 cursor-not-allowed border border-stone-600'}
                    `}
                >
                    出牌
                </button>
                
                {/* 总是显示的辅助按钮（模拟 Tsumo 测试用） */}
                <button 
                     onClick={() => handleAction('tsumo')}
                     className="px-6 py-3 btn-wood rounded-lg hover:bg-stone-600 text-stone-300 font-serif"
                >
                    自摸 (测试)
                </button>
            </div>
        </div>
    );
};

export default GameRoom;
