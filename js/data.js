// ============================================================
// BALATRA — game data: hand types, jokers, planets, bosses
// ============================================================

const SUITS = {
    S: { symbol: '♠', color: 'black', name: 'Spades' },
    H: { symbol: '♥', color: 'red', name: 'Hearts' },
    D: { symbol: '♦', color: 'red', name: 'Diamonds' },
    C: { symbol: '♣', color: 'black', name: 'Clubs' },
};

const RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

// Base chips/mult per hand type + per-level upgrade increments
const HAND_TYPES = {
    'Straight Flush': { chips: 100, mult: 8, lvlChips: 40, lvlMult: 4 },
    'Four of a Kind': { chips: 60, mult: 7, lvlChips: 30, lvlMult: 3 },
    'Full House':     { chips: 40, mult: 4, lvlChips: 25, lvlMult: 2 },
    'Flush':          { chips: 35, mult: 4, lvlChips: 15, lvlMult: 2 },
    'Straight':       { chips: 30, mult: 4, lvlChips: 30, lvlMult: 3 },
    'Three of a Kind':{ chips: 30, mult: 3, lvlChips: 20, lvlMult: 2 },
    'Two Pair':       { chips: 20, mult: 2, lvlChips: 20, lvlMult: 1 },
    'Pair':           { chips: 10, mult: 2, lvlChips: 15, lvlMult: 1 },
    'High Card':      { chips: 5,  mult: 1, lvlChips: 10, lvlMult: 1 },
};

// Planet cards upgrade one hand type by a level
const PLANETS = [
    { planet: 'Pluto',   hand: 'High Card' },
    { planet: 'Merkur',  hand: 'Pair' },
    { planet: 'Uranus',  hand: 'Two Pair' },
    { planet: 'Venus',   hand: 'Three of a Kind' },
    { planet: 'Saturn',  hand: 'Straight' },
    { planet: 'Jupiter', hand: 'Flush' },
    { planet: 'Terra',   hand: 'Full House' },
    { planet: 'Mars',    hand: 'Four of a Kind' },
    { planet: 'Neptun',  hand: 'Straight Flush' },
];

// Base score requirement per ante (small blind = 1x, big = 1.5x, boss = 2x)
const ANTE_BASE = [100, 300, 800, 2000, 5000, 11000, 20000, 35000, 50000];

// --- Jokers ---------------------------------------------------
// Hooks:
//   onScored(card, ctx) -> effect | null   (per scoring card)
//   onPlayed(ctx)       -> effect | null   (once after cards score)
//   endRound(state)     -> effect | null   (cash-out time)
// Effects: { chips, mult, xmult, money } — any subset.
// Passives: handSize, hands, discards.
const JOKERS = [
    { id: 'grinner', name: 'Grinner', cost: 3, emoji: '😁',
      desc: '+4 Mult',
      descDe: '+4 Mult',
      onPlayed: () => ({ mult: 4 }) },

    { id: 'chipstack', name: 'Chip Stack', cost: 4, emoji: '🧱',
      desc: '+30 Chips',
      descDe: '+30 Chips',
      onPlayed: () => ({ chips: 30 }) },

    { id: 'heartthrob', name: 'Heartthrob', cost: 5, emoji: '❤️',
      desc: 'Scored ♥ cards give +3 Mult each',
      descDe: 'Gewertete ♥-Karten geben je +3 Mult',
      onScored: (c) => c.suit === 'H' ? { mult: 3 } : null },

    { id: 'golddigger', name: 'Gold Digger', cost: 5, emoji: '💎',
      desc: 'Scored ♦ cards give +3 Mult each',
      descDe: 'Gewertete ♦-Karten geben je +3 Mult',
      onScored: (c) => c.suit === 'D' ? { mult: 3 } : null },

    { id: 'nightshift', name: 'Night Shift', cost: 5, emoji: '🌙',
      desc: 'Scored ♠ cards give +3 Mult each',
      descDe: 'Gewertete ♠-Karten geben je +3 Mult',
      onScored: (c) => c.suit === 'S' ? { mult: 3 } : null },

    { id: 'gardener', name: 'Gardener', cost: 5, emoji: '🍀',
      desc: 'Scored ♣ cards give +3 Mult each',
      descDe: 'Gewertete ♣-Karten geben je +3 Mult',
      onScored: (c) => c.suit === 'C' ? { mult: 3 } : null },

    { id: 'twins', name: 'Twins', cost: 4, emoji: '👯',
      desc: '+8 Mult if the hand contains a Pair',
      descDe: '+8 Mult, wenn die Hand ein Paar enthält',
      onPlayed: (ctx) => ctx.hasPair ? { mult: 8 } : null },

    { id: 'trinity', name: 'Trinity', cost: 5, emoji: '🔱',
      desc: '+12 Mult if the hand contains a Three of a Kind',
      descDe: '+12 Mult, wenn die Hand einen Drilling enthält',
      onPlayed: (ctx) => ctx.hasTrips ? { mult: 12 } : null },

    { id: 'runner', name: 'Runner', cost: 5, emoji: '🏃',
      desc: '+40 Chips if the hand contains a Straight',
      descDe: '+40 Chips, wenn die Hand eine Straße enthält',
      onPlayed: (ctx) => ctx.hasStraight ? { chips: 40 } : null },

    { id: 'painter', name: 'Painter', cost: 5, emoji: '🎨',
      desc: '+50 Chips if the hand contains a Flush',
      descDe: '+50 Chips, wenn die Hand einen Flush enthält',
      onPlayed: (ctx) => ctx.hasFlush ? { chips: 50 } : null },

    { id: 'royalfan', name: 'Royal Fan', cost: 5, emoji: '👑',
      desc: 'Scored face cards give +30 Chips each',
      descDe: 'Gewertete Bildkarten geben je +30 Chips',
      onScored: (c) => c.rank >= 11 && c.rank <= 13 ? { chips: 30 } : null },

    { id: 'evens', name: 'Even Steven', cost: 5, emoji: '⚖️',
      desc: 'Scored even cards (2,4,6,8,10) give +4 Mult each',
      descDe: 'Gewertete gerade Karten (2,4,6,8,10) geben je +4 Mult',
      onScored: (c) => c.rank <= 10 && c.rank % 2 === 0 ? { mult: 4 } : null },

    { id: 'odds', name: 'Odd Rod', cost: 5, emoji: '🎱',
      desc: 'Scored odd cards (A,3,5,7,9) give +25 Chips each',
      descDe: 'Gewertete ungerade Karten (A,3,5,7,9) geben je +25 Chips',
      onScored: (c) => (c.rank === 14 || (c.rank <= 9 && c.rank % 2 === 1)) ? { chips: 25 } : null },

    { id: 'acepilot', name: 'Ace Pilot', cost: 6, emoji: '✈️',
      desc: 'Scored Aces give +20 Chips and +4 Mult',
      descDe: 'Gewertete Asse geben +20 Chips und +4 Mult',
      onScored: (c) => c.rank === 14 ? { chips: 20, mult: 4 } : null },

    { id: 'minimalist', name: 'Minimalist', cost: 7, emoji: '🪶',
      desc: '×2 Mult if the played hand has 3 or fewer cards',
      descDe: '×2 Mult, wenn die gespielte Hand höchstens 3 Karten hat',
      onPlayed: (ctx) => ctx.played.length <= 3 ? { xmult: 2 } : null },

    { id: 'lastcall', name: 'Last Call', cost: 8, emoji: '🍸',
      desc: '×2.5 Mult on the final hand of the round',
      descDe: '×2,5 Mult bei der letzten Hand der Runde',
      onPlayed: (ctx) => ctx.isLastHand ? { xmult: 2.5 } : null },

    { id: 'bullseye', name: 'Bullseye', cost: 8, emoji: '🎯',
      desc: '×1.5 Mult',
      descDe: '×1,5 Mult',
      onPlayed: () => ({ xmult: 1.5 }) },

    { id: 'banker', name: 'Banker', cost: 5, emoji: '🏦',
      desc: 'Earn $4 at the end of each round',
      descDe: 'Bringt $4 am Ende jeder Runde',
      endRound: () => ({ money: 4 }) },

    { id: 'scavenger', name: 'Scavenger', cost: 4, emoji: '🦝',
      desc: 'Earn $1 per unused discard at the end of the round',
      descDe: '$1 pro ungenutztem Abwurf am Rundenende',
      endRound: (state) => state.discardsLeft > 0 ? { money: state.discardsLeft } : null },

    { id: 'hoarder', name: 'Hoarder', cost: 6, emoji: '🧳',
      desc: '+1 hand size',
      descDe: 'Handgröße +1',
      handSize: 1 },

    { id: 'overtime', name: 'Overtime', cost: 8, emoji: '⏰',
      desc: '+1 hand per round',
      descDe: '+1 Hand pro Runde',
      hands: 1 },

    { id: 'recycler', name: 'Recycler', cost: 6, emoji: '♻️',
      desc: '+1 discard per round',
      descDe: '+1 Abwurf pro Runde',
      discards: 1 },
];

// --- Boss blinds ----------------------------------------------
const BOSSES = [
    { id: 'crimson', name: 'The Crimson', desc: '♥ cards are debuffed',
      descDe: '♥-Karten sind geschwächt', type: 'suit', suit: 'H' },
    { id: 'cobalt',  name: 'The Cobalt',  desc: '♠ cards are debuffed',
      descDe: '♠-Karten sind geschwächt', type: 'suit', suit: 'S' },
    { id: 'amber',   name: 'The Amber',   desc: '♦ cards are debuffed',
      descDe: '♦-Karten sind geschwächt', type: 'suit', suit: 'D' },
    { id: 'verdant', name: 'The Verdant', desc: '♣ cards are debuffed',
      descDe: '♣-Karten sind geschwächt', type: 'suit', suit: 'C' },
    { id: 'masked',  name: 'The Masked',  desc: 'Face cards are debuffed',
      descDe: 'Bildkarten sind geschwächt', type: 'faces' },
    { id: 'miser',   name: 'The Miser',   desc: 'Play one fewer hand this round',
      descDe: 'Eine Hand weniger in dieser Runde', type: 'hands' },
    { id: 'strict',  name: 'The Strict',  desc: 'You must play exactly 5 cards',
      descDe: 'Du musst genau 5 Karten spielen', type: 'five' },
    { id: 'wall',    name: 'The Wall',    desc: 'Extra large blind (×3 instead of ×2)',
      descDe: 'Extra großer Blind (×3 statt ×2)', type: 'wall' },
];
