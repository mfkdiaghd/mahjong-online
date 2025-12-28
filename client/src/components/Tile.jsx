import React from 'react';

const Tile = ({ tile, onClick, isSelected, className, size = 'normal', faceUp = true }) => {
    if (!tile) return null;

    // 尺寸配置
    const sizeClasses = {
        small: 'w-8 h-10 text-sm', // 弃牌
        normal: 'w-12 h-16 text-xl', // 手牌
        large: 'w-16 h-22 text-2xl', // 特写
    };
    
    // 3D厚度配置 (通过 box-shadow 模拟)
    const depthClasses = {
        small: 'shadow-[2px_3px_0_0_#15803d,3px_4px_3px_0_rgba(0,0,0,0.3)]',
        normal: isSelected 
            ? 'shadow-[2px_8px_0_0_#15803d,4px_10px_5px_0_rgba(0,0,0,0.4)] translate-y-[-8px]' 
            : 'shadow-[3px_5px_0_0_#15803d,4px_6px_4px_0_rgba(0,0,0,0.3)]',
        large: 'shadow-[4px_6px_0_0_#15803d,5px_7px_5px_0_rgba(0,0,0,0.3)]',
    };

    const renderContent = (t) => {
        const type = t[0];
        const num = parseInt(t[1]);
        
        if (type === 'z') {
            const honors = ['东', '南', '西', '北', '白', '发', '中'];
            const char = honors[num - 1];
            // 特殊处理 "白"
            if (num === 5) return <div className="border-2 border-blue-900 rounded w-full h-full m-1"></div>; // 白板框
            
            return (
                <div className={`font-serif font-bold ${num === 6 ? 'text-green-700' : (num === 7 ? 'text-red-600' : 'text-black')}`} style={{ fontSize: '1.5em' }}>
                    {char}
                </div>
            );
        }

        if (type === 'm') {
             const chineseNums = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
             return (
                 <div className="flex flex-col items-center leading-none">
                     <span className="text-red-700 font-serif font-bold mb-1">{chineseNums[num-1]}</span>
                     <span className="text-red-700 font-serif font-bold text-2xl">万</span>
                 </div>
             );
        }

        if (type === 'p') {
            // 简单模拟筒子
            return (
                <div className="flex flex-wrap justify-center items-center content-center w-full h-full p-1 gap-0.5">
                     {Array(num).fill(0).map((_, i) => (
                         <div key={i} className={`rounded-full bg-blue-600 ${num > 6 ? 'w-2 h-2' : 'w-3 h-3'}`}></div>
                     ))}
                </div>
            );
        }

        if (type === 's') {
            // 简单模拟索子
             if (num === 1) return <div className="text-green-600 text-3xl">🐦</div>; // 幺鸡
             return (
                <div className="flex flex-col justify-center items-center h-full">
                    {Array(num).fill(0).map((_, i) => (
                        <div key={i} className="w-1 h-2 bg-green-700 my-[1px] rounded-full transform -rotate-45"></div>
                    ))}
                </div>
            );
        }
    };
    
    // 背面样式 (绿背)
    if (!faceUp) {
         return (
            <div 
                className={`
                    ${sizeClasses[size]} 
                    bg-emerald-600 
                    border border-emerald-800
                    rounded-[4px]
                    flex items-center justify-center 
                    shadow-[2px_3px_0_0_#064e3b,3px_4px_3px_0_rgba(0,0,0,0.3)]
                    ${className || ''}
                `}
            >
                <div className="w-3/4 h-3/4 border border-emerald-500/30 rounded-sm"></div>
            </div>
        );
    }

    return (
        <div 
            className={`
                relative
                ${sizeClasses[size]} 
                bg-gradient-to-b from-stone-50 to-stone-200
                rounded-[4px]
                flex flex-col items-center justify-center 
                cursor-pointer select-none transition-all duration-200
                border border-stone-300
                ${depthClasses[size]}
                ${className || ''}
            `}
            onClick={() => onClick && onClick(tile)}
        >
            {/* 高光效果 */}
            <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-white/80 to-transparent rounded-t-[3px]"></div>
            
            {/* 牌面内容 */}
            <div className="relative z-10 w-full h-full flex items-center justify-center p-0.5">
                 {renderContent(tile)}
            </div>
        </div>
    );
};

export default Tile;
