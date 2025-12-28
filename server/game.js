const TILES = [
    // Man (Characters)
    ...Array(9).fill().map((_, i) => `m${i+1}`),
    // Sou (Bamboo)
    ...Array(9).fill().map((_, i) => `s${i+1}`),
    // Pin (Dots)
    ...Array(9).fill().map((_, i) => `p${i+1}`),
    // Zi (Honors: East, South, West, North, White, Green, Red)
    'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7' 
];

class Game {
    constructor(playerIds) {
        this.players = playerIds; // array of socket ids
        this.deck = [];
        this.hands = {}; // playerId -> [tiles]
        this.discards = []; // list of {playerId, tile}
        this.currentPlayerIndex = 0; // index in this.players
        this.state = 'IDLE'; // IDLE, TURN, WAIT_RESPONSE, FINISHED
        this.lastDiscard = null; // { playerId, tile }
        this.pendingResponses = []; // list of { playerId, actions: ['pong', 'hu'] }
        this.responsesReceived = {}; // playerId -> action
        this.result = null;
    }

    start() {
        this.initDeck();
        this.deal();
        this.state = 'TURN';
        // Check for Tenhou/Chiihou (Earthly Win/Heavenly Win) omitted for simplicity
    }

    initDeck() {
        this.deck = [];
        TILES.forEach(tile => {
            for (let i = 0; i < 4; i++) {
                this.deck.push(tile);
            }
        });
        this.shuffle(this.deck);
    }

    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    deal() {
        this.players.forEach(pid => this.hands[pid] = []);
        // Deal 13 tiles to everyone
        for (let i = 0; i < 13; i++) {
            this.players.forEach(pid => {
                if (this.deck.length > 0) {
                    this.hands[pid].push(this.deck.pop());
                }
            });
        }
        // Deal 14th tile to dealer (first player)
        if (this.deck.length > 0) {
            this.hands[this.players[0]].push(this.deck.pop());
        }
        this.sortHands();
        this.currentPlayerIndex = 0;
    }

    sortHands() {
        this.players.forEach(pid => {
            this.hands[pid].sort((a, b) => {
                // Simple sort logic: type then number
                const typeA = a[0], typeB = b[0];
                const numA = a[1], numB = b[1];
                if (typeA !== typeB) return typeA.localeCompare(typeB);
                return numA - numB;
            });
        });
    }

    drawTile() {
        if (this.deck.length === 0) {
            this.finishGame('Draw');
            return;
        }
        const tile = this.deck.pop();
        const currentPlayerId = this.players[this.currentPlayerIndex];
        this.hands[currentPlayerId].push(tile);
        this.sortHands();
        this.state = 'TURN';
        
        // Check for Tsumo (Self-draw Win) - simplified check
        if (this.checkWin(this.hands[currentPlayerId])) {
            // In a real game, we would ask user if they want to Tsumo
            // Here we just notify them they CAN tsumo (handled by frontend logic mostly)
        }
    }

    handleAction(playerId, action, payload) {
        if (this.state === 'TURN') {
            if (playerId !== this.players[this.currentPlayerIndex]) return false;
            
            if (action === 'discard') {
                const tile = payload.tile;
                const hand = this.hands[playerId];
                const index = hand.indexOf(tile);
                if (index === -1) return false;

                hand.splice(index, 1);
                this.sortHands();
                this.lastDiscard = { playerId, tile };
                this.discards.push(this.lastDiscard);

                // Check if anyone else can Pong/Kong/Hu
                this.checkResponses(tile, playerId);

                if (this.pendingResponses.length > 0) {
                    this.state = 'WAIT_RESPONSE';
                    this.responsesReceived = {};
                } else {
                    this.nextTurn();
                }
                return true;
            }
            // Handle Tsumo
            if (action === 'tsumo') {
                if (this.checkWin(this.hands[playerId])) {
                    this.finishGame(`Player ${playerId} Tsumo!`);
                    return true;
                }
            }
        } else if (this.state === 'WAIT_RESPONSE') {
            // Check if this player is in pendingResponses
            const pending = this.pendingResponses.find(p => p.playerId === playerId);
            if (!pending) return false; // This player cannot act

            this.responsesReceived[playerId] = action; // 'pass', 'pong', 'hu'

            // If all pending players responded
            if (Object.keys(this.responsesReceived).length === this.pendingResponses.length) {
                this.resolveResponses();
            }
            return true;
        }

        return false;
    }

    checkResponses(tile, discarderId) {
        this.pendingResponses = [];
        this.players.forEach(pid => {
            if (pid === discarderId) return;
            
            const hand = this.hands[pid];
            const actions = [];
            
            // Check Pong (2 same tiles)
            const count = hand.filter(t => t === tile).length;
            if (count >= 2) actions.push('pong');
            if (count >= 3) actions.push('kong'); // Exposed kong

            // Check Hu (Win)
            const potentialHand = [...hand, tile];
            if (this.checkWin(potentialHand)) actions.push('hu');

            if (actions.length > 0) {
                this.pendingResponses.push({ playerId: pid, actions });
            }
        });
    }

    resolveResponses() {
        // Priority: Hu > Pong/Kong
        // Find if anyone declared Hu
        const huPlayer = this.pendingResponses.find(p => this.responsesReceived[p.playerId] === 'hu');
        if (huPlayer) {
            this.finishGame(`Player ${huPlayer.playerId} Ron!`);
            return;
        }

        // Find Pong/Kong
        const pongPlayer = this.pendingResponses.find(p => 
            this.responsesReceived[p.playerId] === 'pong' || 
            this.responsesReceived[p.playerId] === 'kong'
        );

        if (pongPlayer) {
            const pid = pongPlayer.playerId;
            const action = this.responsesReceived[pid];
            const tile = this.lastDiscard.tile;
            
            // Execute Pong/Kong
            // Remove tiles from hand
            const hand = this.hands[pid];
            const removeCount = action === 'pong' ? 2 : 3;
            let removed = 0;
            for(let i=hand.length-1; i>=0; i--){
                if(hand[i] === tile && removed < removeCount){
                    hand.splice(i, 1);
                    removed++;
                }
            }
            
            // In a real game, we store exposed melds. 
            // Simplified: Just keep them in hand or separate 'melds' structure.
            // For this demo, let's just assume they are removed and we skip to their turn.
            // But to win we need 14 tiles equivalent. 
            // Let's simplified: add them back as a special 'meld' so we don't lose track?
            // Or just keep it simple: Pong -> turn passes to them, they discard.
            
            this.currentPlayerIndex = this.players.indexOf(pid);
            this.state = 'TURN';
            
            // Note: In real mahjong, you expose the meld. Here we just update turn.
            // We should ideally track exposed melds.
        } else {
            // Everyone passed
            this.nextTurn();
        }
    }

    nextTurn() {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        this.drawTile();
    }

    finishGame(result) {
        this.state = 'FINISHED';
        this.isGameOver = true;
        this.result = result;
    }

    // Simplified Win Check (4 sets + 1 pair)
    // Does not handle 7 pairs or 13 orphans
    checkWin(hand) {
        // Simple recursive backtracking
        // 1. Must be 14 tiles (or 13 + 1 won)
        // Note: hand passed here includes the winning tile
        if (hand.length % 3 !== 2) return false;

        const tiles = [...hand].sort();
        
        // Try to find a pair
        const uniqueTiles = [...new Set(tiles)];
        for (const pairTile of uniqueTiles) {
            if (tiles.filter(t => t === pairTile).length >= 2) {
                const remaining = [...tiles];
                // Remove pair
                remaining.splice(remaining.indexOf(pairTile), 1);
                remaining.splice(remaining.indexOf(pairTile), 1);
                
                if (this.checkSets(remaining)) return true;
            }
        }
        return false;
    }

    checkSets(tiles) {
        if (tiles.length === 0) return true;

        const first = tiles[0];
        
        // Try Koutsu (Triplet)
        if (tiles.filter(t => t === first).length >= 3) {
            const remaining = [...tiles];
            remaining.splice(remaining.indexOf(first), 1);
            remaining.splice(remaining.indexOf(first), 1);
            remaining.splice(remaining.indexOf(first), 1);
            if (this.checkSets(remaining)) return true;
        }

        // Try Shuntsu (Sequence) - only for m, s, p
        if (['m', 's', 'p'].includes(first[0])) {
            const num = parseInt(first.substring(1));
            const type = first[0];
            const second = type + (num + 1);
            const third = type + (num + 2);
            
            if (tiles.includes(second) && tiles.includes(third)) {
                 const remaining = [...tiles];
                 remaining.splice(remaining.indexOf(first), 1);
                 remaining.splice(remaining.indexOf(second), 1);
                 remaining.splice(remaining.indexOf(third), 1);
                 if (this.checkSets(remaining)) return true;
            }
        }

        return false;
    }

    getGameState() {
        return {
            players: this.players,
            hands: this.hands, // Note: Should mask other players' hands in production!
            discards: this.discards,
            currentPlayer: this.players[this.currentPlayerIndex],
            lastDiscard: this.lastDiscard,
            state: this.state,
            deckCount: this.deck.length,
            pendingResponses: this.pendingResponses
        };
    }
}

module.exports = Game;
