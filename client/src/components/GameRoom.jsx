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

    // 计算相对位置
    const getRelativePlayerIndex = (targetId) => {
        if (!gameState) return 0;
        const myIndex = gameState.players.indexOf(socket.id);
        const targetIndex = gameState.players.indexOf(targetId);
        // 0: 自己, 1: 下家(右), 2: 对家(上), 3: 上家(左)
        return (targetIndex - myIndex + 4) % 4;
    };

    // 获取特定位置的玩家
    const getPlayerByPosition = (position) => {
        if (!gameState || !gameState.players) return null;
        
        const myIndex = gameState.players.indexOf(socket.id);
        const playerCount = gameState.players.length;
        
        // 如果玩家人数少于4人，我们需要重新映射位置
        // 目标：
        // 2人局：对家(Top)
        // 3人局：下家(Right)、上家(Left)
        // 4人局：下家(Right)、对家(Top)、上家(Left)

        // 我们遍历所有其他玩家，计算他们的相对位置，如果匹配 UI 请求的 position 槽位则返回
        // UI Position: 1=Right, 2=Top, 3=Left
        
        // 查找是否有玩家应该在这个 UI 位置显示
        for (let i = 0; i < playerCount; i++) {
            if (i === myIndex) continue;
            
            // 计算这个玩家相对于我的偏移量 (1, 2, 3...)
            // 例如：myIndex=0, target=1 (下家) -> diff=1
            // myIndex=0, target=3 (上家) -> diff=3
            const diff = (i - myIndex + playerCount) % playerCount;
            
            // 映射 diff 到 UI position
            let uiPosition = -1;
            
            if (playerCount === 2) {
                // 2人局：diff=1 (对手) -> 映射到 UI Top (2)
                if (diff === 1) uiPosition = 2;
            } else if (playerCount === 3) {
                // 3人局：
                // diff=1 (下家) -> UI Right (1)
                // diff=2 (上家) -> UI Left (3)
                if (diff === 1) uiPosition = 1;
                if (diff === 2) uiPosition = 3;
            } else {
                // 4人局：直接一一对应
                // diff=1 -> UI Right (1)
                // diff=2 -> UI Top (2)
                // diff=3 -> UI Left (3)
                uiPosition = diff;
            }
            
            if (uiPosition === position) {
                 const playerId = gameState.players[i];
                 return { 
                    id: playerId, 
                    handCount: 13, 
                    name: `玩家 ${playerId.slice(0, 4)}`
                };
            }
        }
        return null;
    };

    // 生成随机头像颜色
    const getAvatarColor = (id) => {
        const colors = ['bg-red-800', 'bg-blue-800', 'bg-green-800', 'bg-purple-800', 'bg-yellow-800', 'bg-indigo-800'];
        return colors[id.charCodeAt(0) % colors.length];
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
        <div className="flex flex-col h-screen bg-stone-900 relative overflow-hidden select-none">
            {/* 桌布背景 */}
            <div className="absolute inset-0 bg-felt z-0"></div>

            {/* 顶部信息栏 */}
            <div className="absolute top-0 left-0 right-0 z-50 flex justify-between items-center p-3 bg-stone-900/50 backdrop-blur-sm border-b border-stone-700 text-stone-200 shadow-lg">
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
                <div className="absolute top-20 left-1/2 transform -translate-x-1/2 bg-red-900/90 text-red-100 px-6 py-2 rounded-lg shadow-xl border border-red-700 z-50 font-serif animate-bounce">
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

            {/* 游戏主区域 - 正方形桌子布局 */}
            <div className="relative w-full h-full max-w-[120vh] max-h-[100vh] mx-auto flex items-center justify-center">
                
                {/* 1. 牌河与桌面中心 (River) */}
                <div className="absolute w-[40%] h-[40%] bg-black/10 rounded-xl border border-white/5 flex flex-wrap content-start justify-center gap-1 p-4 shadow-inner z-10">
                     {gameState.discards.map((d, i) => (
                         <div key={i} className="relative transition-all duration-500 ease-out" style={{
                            animation: i === gameState.discards.length - 1 ? 'discardIn 0.3s ease-out' : 'none'
                         }}>
                             <Tile tile={d.tile} size="small" className="opacity-100 shadow-md" />
                         </div>
                     ))}
                     
                     {/* 最新出牌高亮 */}
                     {gameState.lastDiscard && (
                         <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                             <div className="w-16 h-20 border-4 border-yellow-400/50 rounded animate-pulse"></div>
                         </div>
                     )}
                </div>

                {/* 2. 对家区域 (Top) - Position 2 */}
                {(() => {
                    const player = getPlayerByPosition(2);
                    if (!player) return null;
                    return (
                        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 flex flex-col items-center">
                            {/* 头像 */}
                            <div className={`w-12 h-12 rounded-full border-2 border-stone-500 flex items-center justify-center text-white font-bold mb-2 shadow-lg ${getAvatarColor(player.id)}`}>
                                {player.id.slice(0, 2)}
                            </div>
                            {/* 手牌 (背面) */}
                            <div className="flex gap-1">
                                {Array(13).fill(0).map((_, i) => (
                                    <Tile key={i} size="small" faceUp={false} className="transform rotate-180" />
                                ))}
                            </div>
                        </div>
                    );
                })()}

                {/* 3. 左家区域 (Left) - Position 3 */}
                {(() => {
                    const player = getPlayerByPosition(3);
                    if (!player) return null;
                    return (
                        <div className="absolute left-10 top-1/2 transform -translate-y-1/2 flex flex-row-reverse items-center gap-4">
                            {/* 头像 */}
                            <div className={`w-12 h-12 rounded-full border-2 border-stone-500 flex items-center justify-center text-white font-bold shadow-lg ${getAvatarColor(player.id)}`}>
                                {player.id.slice(0, 2)}
                            </div>
                            {/* 手牌 (竖向背面) */}
                            <div className="flex flex-col gap-1">
                                {Array(13).fill(0).map((_, i) => (
                                    <div key={i} className="transform rotate-90">
                                        <Tile size="small" faceUp={false} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })()}

                {/* 4. 右家区域 (Right) - Position 1 */}
                {(() => {
                    const player = getPlayerByPosition(1);
                    if (!player) return null;
                    return (
                        <div className="absolute right-10 top-1/2 transform -translate-y-1/2 flex flex-row items-center gap-4">
                            {/* 头像 */}
                            <div className={`w-12 h-12 rounded-full border-2 border-stone-500 flex items-center justify-center text-white font-bold shadow-lg ${getAvatarColor(player.id)}`}>
                                {player.id.slice(0, 2)}
                            </div>
                            {/* 手牌 (竖向背面) */}
                            <div className="flex flex-col gap-1">
                                {Array(13).fill(0).map((_, i) => (
                                    <div key={i} className="transform -rotate-90">
                                        <Tile size="small" faceUp={false} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })()}

                {/* 5. 玩家自己区域 (Bottom) - Position 0 */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-full flex flex-col items-center">
                    {/* 出牌提示 */}
                    <div className="mb-4 h-8">
                        {isMyTurn && (
                            <span className="text-amber-400 font-bold text-xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] animate-bounce inline-block">
                                👇 请出牌
                            </span>
                        )}
                    </div>

                    <div className="flex items-end gap-6">
                         {/* 左侧：吃碰杠区域 (暂空) */}
                         <div className="w-20"></div>

                         {/* 中间：手牌 */}
                         <div className="flex items-end gap-0.5 px-6 py-4 bg-gradient-to-t from-black/60 to-transparent rounded-xl relative">
                            {myHand.map((tile, index) => (
                                <div 
                                    key={`${tile}-${index}`} 
                                    className={`
                                        ${selectedTile === tile ? '-translate-y-6' : ''} 
                                        transition-all duration-200 
                                        ${index === myHand.length - 1 && isMyTurn ? 'ml-4' : ''} /* 摸到的牌稍微隔开 */
                                    `}
                                >
                                    <Tile 
                                        tile={tile} 
                                        onClick={() => isMyTurn && setSelectedTile(tile)}
                                        isSelected={selectedTile === tile}
                                        size="normal"
                                        className="hover:-translate-y-2 cursor-pointer shadow-2xl"
                                    />
                                </div>
                            ))}
                        </div>

                        {/* 右侧：操作按钮与头像 */}
                        <div className="flex flex-col items-center gap-4 min-w-[100px]">
                            <button 
                                onClick={handleDiscard}
                                disabled={!isMyTurn || !selectedTile}
                                className={`
                                    w-24 py-3 rounded-lg font-bold text-lg font-serif tracking-widest transition-all shadow-lg
                                    ${isMyTurn && selectedTile 
                                        ? 'btn-gold hover:scale-105' 
                                        : 'bg-stone-700 text-stone-500 cursor-not-allowed border border-stone-600'}
                                `}
                            >
                                出牌
                            </button>
                            
                            {/* 自己的头像 */}
                            <div className={`w-16 h-16 rounded-full border-4 border-amber-600 flex items-center justify-center text-white text-xl font-bold shadow-xl ${getAvatarColor(socket.id)}`}>
                                我
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            {/* CSS 动画定义 */}
            <style>{`
                @keyframes discardIn {
                    from { transform: scale(1.5) translateY(50px); opacity: 0; }
                    to { transform: scale(1) translateY(0); opacity: 1; }
                }
            `}</style>
        </div>
    );
};

export default GameRoom;
