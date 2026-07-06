// ============================================================
// BALATRA — i18n (English / German)
// ============================================================
'use strict';

let LANG = localStorage.getItem('balatra-lang')
    || ((navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en');

const HAND_NAMES_DE = {
    'Straight Flush': 'Straight Flush',
    'Four of a Kind': 'Vierling',
    'Full House': 'Full House',
    'Flush': 'Flush',
    'Straight': 'Straße',
    'Three of a Kind': 'Drilling',
    'Two Pair': 'Zwei Paare',
    'Pair': 'Paar',
    'High Card': 'Hohe Karte',
};

const STRINGS = {
    en: {
        // sidebar
        scoreAtLeast: 'Score at least',
        roundScore: 'Round score',
        hands: 'Hands',
        discards: 'Discards',
        money: 'Money',
        ante: 'Ante',
        round: 'Round',
        deck: 'Deck',
        pokerHands: 'Poker Hands ℹ',
        lvl: (n) => `lvl.${n}`,
        // buttons
        playHand: 'Play Hand',
        playHandFive: 'Play Hand (exactly 5)',
        discard: 'Discard',
        sort: 'Sort',
        sortRank: 'Rank',
        sortSuit: 'Suit',
        // blind select
        anteTitle: (a, endless) => `Ante ${a}${endless ? ' · Endless' : ' / 8'}`,
        smallBlind: 'Small Blind',
        bigBlind: 'Big Blind',
        reward: 'Reward:',
        defeated: '✔ Defeated',
        play: 'Play',
        // cashout
        blindDefeated: 'Blind defeated!',
        defeatedLine: (name) => `${name} defeated`,
        remainingHands: (n) => `${n} remaining hand${n > 1 ? 's' : ''} ($1 each)`,
        interest: 'Interest ($1 per $5, max $5)',
        cashOut: (n) => `Cash Out: $${n}`,
        // shop
        shopTitle: '🛒 Shop',
        buy: (n) => `Buy $${n}`,
        noSlot: 'No slot',
        sold: 'SOLD',
        yourJokers: (n, max) => `Your jokers (${n}/${max})`,
        noneYet: 'none yet',
        sell: (n) => `Sell $${n}`,
        reroll: (n) => `Reroll $${n}`,
        nextRound: 'Next Round →',
        levelUp: (hand, lvl, chips, mult) =>
            `Level up <b>${hand}</b><br>lvl ${lvl} → ${lvl + 1}<br>+${chips} Chips, +${mult} Mult`,
        // game over / win
        gameOver: 'Game Over',
        gameOverText: (name, target, score) =>
            `${name} needed <b>${target}</b> — you scored <b>${score}</b>.`,
        anteReached: 'Ante reached',
        roundsPlayed: 'Rounds played',
        bestHand: 'Best hand',
        newRun: 'New Run',
        youWin: '🏆 You win!',
        youWinText: 'You beat all 8 antes. Your run is complete!',
        continueEndless: 'Continue (Endless)',
        // misc
        debuffed: 'debuffed',
        close: 'Close',
        pokerHandsTitle: 'Poker Hands',
        howToPlay: 'How to play',
        confirmNewRunTitle: 'Start a new run?',
        confirmNewRunText: 'Your current run will be deleted.',
        cancel: 'Cancel',
        rulesHtml: `
            <h3>🎯 Goal</h3>
            <p>Beat the blind's target score before you run out of hands. A run has 8 antes, each with three blinds: Small Blind, Big Blind and a <b>Boss Blind</b> with a special rule.</p>
            <h3>🃏 Playing</h3>
            <p>Select 1–5 cards and press <b>Play Hand</b>. The best poker hand among them is scored. You have <b>4 hands</b> and <b>3 discards</b> per round — a discard replaces the selected cards without scoring.</p>
            <h3>🔢 Scoring</h3>
            <p>Score = <span class="chips-c">Chips</span> × <span class="mult-c">Mult</span>. Each hand type has base chips and mult (see <i>Poker Hands ℹ</i>). Scoring cards add their value in chips: number cards = face value, J/Q/K = 10, Ace = 11. Then your jokers add their bonuses, left to right.</p>
            <h3>💰 Money & Shop</h3>
            <p>After each blind you earn money: the blind reward, $1 per unused hand, and interest ($1 per $5 you own, max $5). Spend it in the shop on <b>Jokers</b> (up to 5, sellable for half price) and <b>Planet cards</b> that permanently level up one hand type.</p>
            <h3>👹 Boss Blinds</h3>
            <p>Every third blind has a special rule — e.g. one suit gives no chips, or you must play exactly 5 cards. Read the warning before playing!</p>
            <h3>💡 Tips</h3>
            <p>Focus on one or two hand types and level them up. Combine jokers that boost the same plan. Money makes money — staying above $25 earns max interest.</p>`,
    },
    de: {
        // sidebar
        scoreAtLeast: 'Mindestpunktzahl',
        roundScore: 'Rundenpunkte',
        hands: 'Hände',
        discards: 'Abwürfe',
        money: 'Geld',
        ante: 'Ante',
        round: 'Runde',
        deck: 'Deck',
        pokerHands: 'Pokerhände ℹ',
        lvl: (n) => `Stufe ${n}`,
        // buttons
        playHand: 'Hand spielen',
        playHandFive: 'Hand spielen (genau 5)',
        discard: 'Abwerfen',
        sort: 'Sortieren',
        sortRank: 'Wert',
        sortSuit: 'Farbe',
        // blind select
        anteTitle: (a, endless) => `Ante ${a}${endless ? ' · Endlos' : ' / 8'}`,
        smallBlind: 'Kleiner Blind',
        bigBlind: 'Großer Blind',
        reward: 'Belohnung:',
        defeated: '✔ Besiegt',
        play: 'Spielen',
        // cashout
        blindDefeated: 'Blind besiegt!',
        defeatedLine: (name) => `${name} besiegt`,
        remainingHands: (n) => `${n} übrige ${n > 1 ? 'Hände' : 'Hand'} ($1 pro Hand)`,
        interest: 'Zinsen ($1 pro $5, max. $5)',
        cashOut: (n) => `Auszahlen: $${n}`,
        // shop
        shopTitle: '🛒 Laden',
        buy: (n) => `Kaufen $${n}`,
        noSlot: 'Kein Platz',
        sold: 'VERKAUFT',
        yourJokers: (n, max) => `Deine Joker (${n}/${max})`,
        noneYet: 'noch keine',
        sell: (n) => `Verkaufen $${n}`,
        reroll: (n) => `Neue Waren $${n}`,
        nextRound: 'Nächste Runde →',
        levelUp: (hand, lvl, chips, mult) =>
            `<b>${hand}</b> verbessern<br>Stufe ${lvl} → ${lvl + 1}<br>+${chips} Chips, +${mult} Mult`,
        // game over / win
        gameOver: 'Spiel vorbei',
        gameOverText: (name, target, score) =>
            `${name} brauchte <b>${target}</b> — du hast <b>${score}</b> erreicht.`,
        anteReached: 'Erreichtes Ante',
        roundsPlayed: 'Gespielte Runden',
        bestHand: 'Beste Hand',
        newRun: 'Neuer Versuch',
        youWin: '🏆 Gewonnen!',
        youWinText: 'Du hast alle 8 Antes geschafft. Dein Lauf ist komplett!',
        continueEndless: 'Weiter (Endlos)',
        // misc
        debuffed: 'geschwächt',
        close: 'Schließen',
        pokerHandsTitle: 'Pokerhände',
        howToPlay: 'Anleitung',
        confirmNewRunTitle: 'Neuen Versuch starten?',
        confirmNewRunText: 'Dein aktueller Lauf wird gelöscht.',
        cancel: 'Abbrechen',
        rulesHtml: `
            <h3>🎯 Ziel</h3>
            <p>Erreiche die Mindestpunktzahl des Blinds, bevor deine Hände aufgebraucht sind. Ein Lauf hat 8 Antes mit je drei Blinds: Kleiner Blind, Großer Blind und ein <b>Boss-Blind</b> mit Sonderregel.</p>
            <h3>🃏 Spielen</h3>
            <p>Wähle 1–5 Karten und drücke <b>Hand spielen</b>. Die beste Pokerhand darin wird gewertet. Pro Runde hast du <b>4 Hände</b> und <b>3 Abwürfe</b> — ein Abwurf tauscht die gewählten Karten aus, ohne zu punkten.</p>
            <h3>🔢 Punkte</h3>
            <p>Punkte = <span class="chips-c">Chips</span> × <span class="mult-c">Mult</span>. Jede Pokerhand hat Grundwerte (siehe <i>Pokerhände ℹ</i>). Gewertete Karten geben zusätzlich Chips: Zahlenkarten = Kartenwert, B/D/K = 10, Ass = 11. Danach kommen die Boni deiner Joker dazu, von links nach rechts.</p>
            <h3>💰 Geld & Laden</h3>
            <p>Nach jedem Blind bekommst du Geld: die Belohnung, $1 pro übriger Hand und Zinsen ($1 pro $5 Besitz, max. $5). Im Laden kaufst du <b>Joker</b> (max. 5, verkaufbar zum halben Preis) und <b>Planetenkarten</b>, die eine Pokerhand dauerhaft verbessern.</p>
            <h3>👹 Boss-Blinds</h3>
            <p>Jeder dritte Blind hat eine Sonderregel — z.&nbsp;B. gibt eine Kartenfarbe keine Chips, oder du musst genau 5 Karten spielen. Lies die Warnung, bevor du spielst!</p>
            <h3>💡 Tipps</h3>
            <p>Konzentriere dich auf ein bis zwei Pokerhände und verbessere sie. Kombiniere Joker, die zum selben Plan passen. Geld bringt Geld — wer über $25 bleibt, bekommt die vollen Zinsen.</p>`,
    },
};

function t(key, ...args) {
    const v = STRINGS[LANG][key];
    return typeof v === 'function' ? v(...args) : v;
}

function handNameT(name) {
    return LANG === 'de' ? (HAND_NAMES_DE[name] || name) : name;
}

function jokerDesc(j) { return LANG === 'de' ? j.descDe : j.desc; }
function bossDesc(b) { return LANG === 'de' ? b.descDe : b.desc; }

function setLang(lang) {
    if (lang === LANG) return;
    LANG = lang;
    localStorage.setItem('balatra-lang', lang);
    if (typeof onLangChange === 'function') onLangChange();
}
