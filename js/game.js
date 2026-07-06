// ============================================================
// BALATRA — engine + UI
// ============================================================
'use strict';

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fmt = (n) => n.toLocaleString(LANG === 'de' ? 'de-DE' : 'en-US');

function rankLabel(rank) { return RANK_LABELS[rank] || String(rank); }
function chipValue(card) { return card.rank <= 10 ? card.rank : (card.rank === 14 ? 11 : 10); }

// ---------- sound (tiny WebAudio synth, no assets) ----------
let audioCtx = null;
let muted = false;
function beep(freq, dur = 0.08, type = 'triangle', vol = 0.12) {
    if (muted) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* audio unavailable */ }
}

// ---------- game state ----------
const JOKER_SLOTS = 5;
const BASE_HAND_SIZE = 8;
const BASE_HANDS = 4;
const BASE_DISCARDS = 3;
const REROLL_COST = 5;

let state = null;
let overlayRenderer = null;   // re-invoked on language switch so open overlays re-render

// ---------- save / resume ----------
// Jokers, bosses and planets hold functions, so only their ids are saved
// and the objects are looked up again on load.
const SAVE_KEY = 'balatra-save';

function save() {
    if (!state) return;
    // never persist mid-animation or finished runs
    if (state.phase === 'scoring' || state.phase === 'gameover' || state.phase === 'won') return;
    const s = {
        version: 1,
        phase: state.phase,
        ante: state.ante,
        round: state.round,
        blindIndex: state.blindIndex,
        bossId: state.boss.id,
        money: state.money,
        jokerIds: state.jokers.map(j => j.id),
        handLevels: state.handLevels,
        deck: state.deck,
        hand: state.hand,
        handsLeft: state.handsLeft,
        discardsLeft: state.discardsLeft,
        roundScore: state.roundScore,
        target: state.target,
        sortMode: state.sortMode,
        endless: state.endless,
        bestHandScore: state.bestHandScore,
        shopItems: state.shopItems.map(it => it.kind === 'joker'
            ? { kind: 'joker', id: it.joker.id, sold: !!it.sold }
            : { kind: 'planet', hand: it.planet.hand, cost: it.cost, sold: !!it.sold }),
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
}

function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage unavailable */ }
}

function loadSave() {
    let s;
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        s = JSON.parse(raw);
    } catch (e) { return false; }
    if (!s || s.version !== 1) return false;
    const boss = BOSSES.find(b => b.id === s.bossId);
    if (!boss || !['blindSelect', 'playing', 'cashout', 'shop'].includes(s.phase)) return false;

    const jokers = (s.jokerIds || []).map(id => JOKERS.find(j => j.id === id)).filter(Boolean);
    const shopItems = (s.shopItems || []).map(it => {
        if (it.kind === 'joker') {
            const j = JOKERS.find(x => x.id === it.id);
            return j ? { kind: 'joker', joker: j, sold: it.sold } : null;
        }
        const p = PLANETS.find(x => x.hand === it.hand);
        return p ? { kind: 'planet', planet: p, cost: it.cost, sold: it.sold } : null;
    }).filter(Boolean);

    const handLevels = Object.fromEntries(Object.keys(HAND_TYPES).map(k => [k, s.handLevels?.[k] || 1]));

    state = {
        phase: s.phase,
        ante: s.ante,
        round: s.round,
        blindIndex: s.blindIndex,
        boss,
        money: s.money,
        jokers,
        handLevels,
        deck: s.deck || [],
        hand: s.hand || [],
        played: [],
        selected: new Set(),
        handsLeft: s.handsLeft,
        discardsLeft: s.discardsLeft,
        roundScore: s.roundScore,
        target: s.target,
        sortMode: s.sortMode || 'rank',
        shopItems,
        endless: !!s.endless,
        bestHandScore: s.bestHandScore || 0,
    };
    return true;
}

function resume() {
    switch (state.phase) {
        case 'blindSelect': showBlindSelect(); break;
        case 'shop': renderAll(); renderShop(); break;
        case 'cashout': renderAll(); winRound(); break; // winRound is pure until Cash Out is clicked
        default: renderAll(); break;                    // playing
    }
}

function newRun() {
    clearSave();
    state = {
        phase: 'blindSelect',          // blindSelect | playing | scoring | cashout | shop | gameover | won
        ante: 1,
        round: 0,
        blindIndex: 0,                 // 0 small, 1 big, 2 boss
        boss: null,                    // boss for current ante
        money: 4,
        jokers: [],
        handLevels: Object.fromEntries(Object.keys(HAND_TYPES).map(k => [k, 1])),
        deck: [],
        hand: [],
        played: [],
        selected: new Set(),
        handsLeft: BASE_HANDS,
        discardsLeft: BASE_DISCARDS,
        roundScore: 0,
        target: 0,
        sortMode: 'rank',
        shopItems: [],
        endless: false,
        bestHandScore: 0,
    };
    pickBoss();
    showBlindSelect();
}

function pickBoss() {
    state.boss = BOSSES[Math.floor(Math.random() * BOSSES.length)];
}

// passive joker bonuses
function passive(field) {
    return state.jokers.reduce((sum, j) => sum + (j[field] || 0), 0);
}
function handSize() { return BASE_HAND_SIZE + passive('handSize'); }

function anteBase(ante) {
    if (ante <= ANTE_BASE.length) return ANTE_BASE[ante - 1];
    return ANTE_BASE[ANTE_BASE.length - 1] * Math.pow(2.5, ante - ANTE_BASE.length);
}

function targetFor(ante, blindIndex) {
    const base = anteBase(ante);
    let mult = [1, 1.5, 2][blindIndex];
    if (blindIndex === 2 && state.boss.type === 'wall') mult = 3;
    return Math.floor(base * mult);
}

function blindName(blindIndex) {
    return blindIndex === 0 ? t('smallBlind') : blindIndex === 1 ? t('bigBlind') : state.boss.name;
}
function blindReward(blindIndex) { return [3, 4, 5][blindIndex]; }

// ---------- deck ----------
function buildDeck() {
    const deck = [];
    let id = 0;
    for (const suit of Object.keys(SUITS)) {
        for (let rank = 2; rank <= 14; rank++) {
            deck.push({ id: id++, rank, suit });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function drawToFull() {
    while (state.hand.length < handSize() && state.deck.length > 0) {
        state.hand.push(state.deck.pop());
    }
    sortHand();
}

function sortHand() {
    if (state.sortMode === 'rank') {
        state.hand.sort((a, b) => b.rank - a.rank || a.suit.localeCompare(b.suit));
    } else {
        const order = { S: 0, H: 1, C: 2, D: 3 };
        state.hand.sort((a, b) => order[a.suit] - order[b.suit] || b.rank - a.rank);
    }
}

// ---------- boss debuffs ----------
function isBossRound() { return state.blindIndex === 2; }
function isDebuffed(card) {
    if (!isBossRound()) return false;
    const b = state.boss;
    if (b.type === 'suit') return card.suit === b.suit;
    if (b.type === 'faces') return card.rank >= 11 && card.rank <= 13;
    return false;
}

// ---------- poker hand evaluation ----------
function evaluate(cards) {
    const sorted = [...cards].sort((a, b) => b.rank - a.rank);
    const byRank = new Map();
    for (const c of sorted) {
        if (!byRank.has(c.rank)) byRank.set(c.rank, []);
        byRank.get(c.rank).push(c);
    }
    const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);

    const isFlush = cards.length === 5 && cards.every(c => c.suit === cards[0].suit);
    let isStraight = false;
    if (cards.length === 5 && groups.length === 5) {
        const ranks = sorted.map(c => c.rank);
        isStraight = ranks[0] - ranks[4] === 4 ||
            (ranks[0] === 14 && ranks[1] === 5 && ranks[1] - ranks[4] === 3); // A-2-3-4-5
    }

    const flags = {
        hasPair: groups[0].length >= 2,
        hasTrips: groups[0].length >= 3,
        hasStraight: isStraight,
        hasFlush: isFlush,
    };

    let name, scoring;
    if (isStraight && isFlush)            { name = 'Straight Flush';  scoring = sorted; }
    else if (groups[0].length === 4)      { name = 'Four of a Kind';  scoring = groups[0]; }
    else if (groups[0].length === 3 && groups.length > 1 && groups[1].length >= 2)
                                          { name = 'Full House';      scoring = sorted; }
    else if (isFlush)                     { name = 'Flush';           scoring = sorted; }
    else if (isStraight)                  { name = 'Straight';        scoring = sorted; }
    else if (groups[0].length === 3)      { name = 'Three of a Kind'; scoring = groups[0]; }
    else if (groups[0].length === 2 && groups.length > 1 && groups[1].length === 2)
                                          { name = 'Two Pair';        scoring = [...groups[0], ...groups[1]]; }
    else if (groups[0].length === 2)      { name = 'Pair';            scoring = groups[0]; }
    else                                  { name = 'High Card';       scoring = [sorted[0]]; }

    return { name, scoring, flags };
}

function handBase(name) {
    const ht = HAND_TYPES[name];
    const lvl = state.handLevels[name];
    return {
        chips: ht.chips + ht.lvlChips * (lvl - 1),
        mult: ht.mult + ht.lvlMult * (lvl - 1),
        lvl,
    };
}

// ---------- round flow ----------
function startRound() {
    state.phase = 'playing';
    state.round++;
    state.deck = buildDeck();
    state.hand = [];
    state.played = [];
    state.selected = new Set();
    state.roundScore = 0;
    state.target = targetFor(state.ante, state.blindIndex);
    state.handsLeft = BASE_HANDS + passive('hands');
    state.discardsLeft = BASE_DISCARDS + passive('discards');
    if (isBossRound() && state.boss.type === 'hands') state.handsLeft = Math.max(1, state.handsLeft - 1);
    drawToFull();
    hideOverlay();
    renderAll();
    save();
}

function selectedCards() {
    return state.hand.filter(c => state.selected.has(c.id));
}

function toggleSelect(cardId) {
    if (state.phase !== 'playing') return;
    if (state.selected.has(cardId)) {
        state.selected.delete(cardId);
    } else {
        if (state.selected.size >= 5) return;
        state.selected.add(cardId);
    }
    beep(state.selected.has(cardId) ? 660 : 440, 0.05, 'sine', 0.08);
    renderHand();
    renderPreview();
    renderButtons();
}

function canPlaySelection() {
    const n = state.selected.size;
    if (n < 1 || n > 5) return false;
    if (isBossRound() && state.boss.type === 'five' && n !== 5) return false;
    return true;
}

async function playHand() {
    if (state.phase !== 'playing' || !canPlaySelection()) return;
    state.phase = 'scoring';

    const played = selectedCards();
    state.hand = state.hand.filter(c => !state.selected.has(c.id));
    state.selected = new Set();
    state.played = played;
    state.handsLeft--;

    const { name, scoring, flags } = evaluate(played);
    const base = handBase(name);
    let chips = base.chips;
    let mult = base.mult;

    const ctx = {
        name, played, scoring, ...flags,
        isLastHand: state.handsLeft === 0,
        state,
    };

    renderAll();
    setScorebox(name, base.lvl, chips, mult);
    beep(520, 0.1);
    await sleep(450);

    const scoringIds = new Set(scoring.map(c => c.id));

    // 1) each played card scores left to right
    for (const card of played) {
        if (!scoringIds.has(card.id)) continue;
        const el = document.querySelector(`#played [data-card-id="${card.id}"]`);
        if (isDebuffed(card)) {
            popup(el, t('debuffed'), 'pop-debuff');
            beep(180, 0.12, 'sawtooth', 0.08);
            await sleep(340);
            continue;
        }
        chips += chipValue(card);
        popup(el, `+${chipValue(card)}`, 'pop-chips');
        setScorebox(name, base.lvl, chips, mult);
        beep(700 + chipValue(card) * 20, 0.06);
        await sleep(300);

        // per-card joker triggers
        for (let ji = 0; ji < state.jokers.length; ji++) {
            const j = state.jokers[ji];
            if (!j.onScored) continue;
            const eff = j.onScored(card, ctx);
            if (eff) {
                ({ chips, mult } = await applyEffect(eff, chips, mult, jokerEl(ji)));
                setScorebox(name, base.lvl, chips, mult);
            }
        }
    }

    // 2) whole-hand joker triggers, in joker order
    for (let ji = 0; ji < state.jokers.length; ji++) {
        const j = state.jokers[ji];
        if (!j.onPlayed) continue;
        const eff = j.onPlayed(ctx);
        if (eff) {
            ({ chips, mult } = await applyEffect(eff, chips, mult, jokerEl(ji)));
            setScorebox(name, base.lvl, chips, mult);
        }
    }

    // 3) total
    const total = Math.floor(chips * mult);
    state.bestHandScore = Math.max(state.bestHandScore, total);
    await sleep(350);
    $('#score-total').textContent = `= ${fmt(total)}`;
    $('#score-total').classList.add('flash');
    beep(880, 0.18, 'square', 0.1);
    await sleep(900);

    state.roundScore += total;
    state.played = [];
    $('#score-total').textContent = '';
    $('#score-total').classList.remove('flash');
    clearScorebox();

    if (state.roundScore >= state.target) {
        winRound();
        return;
    }
    if (state.handsLeft <= 0) {
        gameOver();
        return;
    }
    drawToFull();
    state.phase = 'playing';
    renderAll();
    save();
}

function jokerEl(index) {
    return document.querySelectorAll('#jokers .joker')[index] || null;
}

async function applyEffect(eff, chips, mult, sourceEl) {
    if (eff.chips) {
        chips += eff.chips;
        popup(sourceEl, `+${eff.chips}`, 'pop-chips');
        beep(750, 0.07);
        await sleep(300);
    }
    if (eff.mult) {
        mult += eff.mult;
        popup(sourceEl, `+${eff.mult} Mult`, 'pop-mult');
        beep(560, 0.07);
        await sleep(300);
    }
    if (eff.xmult) {
        mult = Math.round(mult * eff.xmult * 100) / 100;
        popup(sourceEl, `×${eff.xmult} Mult`, 'pop-xmult');
        beep(430, 0.12, 'square', 0.1);
        await sleep(340);
    }
    return { chips, mult };
}

function discardSelected() {
    if (state.phase !== 'playing') return;
    const n = state.selected.size;
    if (n < 1 || n > 5 || state.discardsLeft <= 0) return;
    state.hand = state.hand.filter(c => !state.selected.has(c.id));
    state.selected = new Set();
    state.discardsLeft--;
    drawToFull();
    beep(300, 0.08, 'sawtooth', 0.08);
    renderAll();
    save();
}

// ---------- round end / economy ----------
function interest() { return Math.min(5, Math.floor(state.money / 5)); }

function winRound() {
    state.phase = 'cashout';
    const lines = [];
    let payout = blindReward(state.blindIndex);
    lines.push([t('defeatedLine', blindName(state.blindIndex)), `$${payout}`]);
    if (state.handsLeft > 0) {
        lines.push([t('remainingHands', state.handsLeft), `$${state.handsLeft}`]);
        payout += state.handsLeft;
    }
    const int = interest();
    if (int > 0) {
        lines.push([t('interest'), `$${int}`]);
        payout += int;
    }
    for (const j of state.jokers) {
        if (!j.endRound) continue;
        const eff = j.endRound(state);
        if (eff && eff.money) {
            lines.push([`${j.emoji} ${j.name}`, `$${eff.money}`]);
            payout += eff.money;
        }
    }
    beep(660, 0.15); setTimeout(() => beep(880, 0.2), 150);

    overlayRenderer = winRound;
    showOverlay(`
        <div class="panel cashout">
            <h2>${t('blindDefeated')}</h2>
            <div class="cash-lines">
                ${lines.map(([label, val]) => `<div class="cash-line"><span>${label}</span><span class="money">${val}</span></div>`).join('')}
            </div>
            <button class="btn btn-orange big" id="btn-cashout">${t('cashOut', payout)}</button>
        </div>`);
    $('#btn-cashout').onclick = () => {
        state.money += payout;
        openShop();
    };
    save();
}

function gameOver() {
    state.phase = 'gameover';
    clearSave();
    beep(220, 0.3, 'sawtooth'); setTimeout(() => beep(160, 0.5, 'sawtooth'), 250);
    overlayRenderer = gameOver;
    showOverlay(`
        <div class="panel gameover">
            <h2>${t('gameOver')}</h2>
            <p>${t('gameOverText', blindName(state.blindIndex), fmt(state.target), fmt(state.roundScore))}</p>
            <div class="stats">
                <div><span>${t('anteReached')}</span><b>${state.ante}</b></div>
                <div><span>${t('roundsPlayed')}</span><b>${state.round}</b></div>
                <div><span>${t('bestHand')}</span><b>${fmt(state.bestHandScore)}</b></div>
            </div>
            <button class="btn btn-blue big" id="btn-newrun">${t('newRun')}</button>
        </div>`);
    $('#btn-newrun').onclick = newRun;
}

function winRun() {
    state.phase = 'won';
    clearSave();
    beep(523, 0.15); setTimeout(() => beep(659, 0.15), 150); setTimeout(() => beep(784, 0.3), 300);
    overlayRenderer = winRun;
    showOverlay(`
        <div class="panel won">
            <h2>${t('youWin')}</h2>
            <p>${t('youWinText')}</p>
            <div class="stats">
                <div><span>${t('roundsPlayed')}</span><b>${state.round}</b></div>
                <div><span>${t('bestHand')}</span><b>${fmt(state.bestHandScore)}</b></div>
                <div><span>${t('money')}</span><b>$${state.money}</b></div>
            </div>
            <button class="btn btn-orange big" id="btn-endless">${t('continueEndless')}</button>
            <button class="btn btn-blue big" id="btn-newrun">${t('newRun')}</button>
        </div>`);
    $('#btn-endless').onclick = () => { state.endless = true; advanceBlind(true); };
    $('#btn-newrun').onclick = newRun;
}

// ---------- shop ----------
function rollShop() {
    const owned = new Set(state.jokers.map(j => j.id));
    const pool = JOKERS.filter(j => !owned.has(j.id));
    const items = [];
    for (let i = 0; i < 2 && pool.length; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        items.push({ kind: 'joker', joker: pool.splice(idx, 1)[0] });
    }
    items.push({ kind: 'planet', planet: PLANETS[Math.floor(Math.random() * PLANETS.length)], cost: 3 });
    state.shopItems = items;
}

function openShop() {
    state.phase = 'shop';
    rollShop();
    renderShop();
}

function renderShop() {
    overlayRenderer = renderShop;
    const itemsHtml = state.shopItems.map((item, i) => {
        if (item.sold) return `<div class="shop-item sold">${t('sold')}</div>`;
        if (item.kind === 'joker') {
            const j = item.joker;
            const afford = state.money >= j.cost;
            const room = state.jokers.length < JOKER_SLOTS;
            return `<div class="shop-item">
                <div class="joker mini"><div class="joker-emoji">${j.emoji}</div><div class="joker-name">${j.name}</div><div class="joker-desc">${jokerDesc(j)}</div></div>
                <button class="btn btn-orange" data-buy="${i}" ${afford && room ? '' : 'disabled'}>${room ? t('buy', j.cost) : t('noSlot')}</button>
            </div>`;
        } else {
            const p = item.planet;
            const ht = HAND_TYPES[p.hand];
            const lvl = state.handLevels[p.hand];
            const afford = state.money >= item.cost;
            return `<div class="shop-item">
                <div class="planet-card"><div class="planet-name">🪐 ${p.planet}</div>
                    <div class="planet-desc">${t('levelUp', handNameT(p.hand), lvl, ht.lvlChips, ht.lvlMult)}</div></div>
                <button class="btn btn-orange" data-buy="${i}" ${afford ? '' : 'disabled'}>${t('buy', item.cost)}</button>
            </div>`;
        }
    }).join('');

    const ownedHtml = state.jokers.length
        ? state.jokers.map((j, i) => `<div class="joker mini">
              <div class="joker-emoji">${j.emoji}</div><div class="joker-name">${j.name}</div><div class="joker-desc">${jokerDesc(j)}</div>
              <button class="btn btn-red small" data-sell="${i}">${t('sell', Math.floor(j.cost / 2))}</button>
          </div>`).join('')
        : `<div class="dim">${t('noneYet')}</div>`;

    showOverlay(`
        <div class="panel shop">
            <div class="shop-head"><h2>${t('shopTitle')}</h2><div class="money big-money">$${state.money}</div></div>
            <div class="shop-items">${itemsHtml}</div>
            <div class="shop-owned"><h3>${t('yourJokers', state.jokers.length, JOKER_SLOTS)}</h3><div class="shop-owned-row">${ownedHtml}</div></div>
            <div class="shop-foot">
                <button class="btn btn-blue" id="btn-reroll" ${state.money >= REROLL_COST ? '' : 'disabled'}>${t('reroll', REROLL_COST)}</button>
                <button class="btn btn-orange big" id="btn-next">${t('nextRound')}</button>
            </div>
        </div>`);

    document.querySelectorAll('[data-buy]').forEach(btn => btn.onclick = () => {
        const item = state.shopItems[+btn.dataset.buy];
        if (item.kind === 'joker') {
            if (state.money < item.joker.cost || state.jokers.length >= JOKER_SLOTS) return;
            state.money -= item.joker.cost;
            state.jokers.push(item.joker);
        } else {
            if (state.money < item.cost) return;
            state.money -= item.cost;
            state.handLevels[item.planet.hand]++;
        }
        item.sold = true;
        beep(760, 0.1);
        renderShop();
    });
    document.querySelectorAll('[data-sell]').forEach(btn => btn.onclick = () => {
        const j = state.jokers.splice(+btn.dataset.sell, 1)[0];
        state.money += Math.floor(j.cost / 2);
        beep(400, 0.1);
        renderShop();
    });
    $('#btn-reroll').onclick = () => {
        if (state.money < REROLL_COST) return;
        state.money -= REROLL_COST;
        rollShop();
        beep(500, 0.08);
        renderShop();
    };
    $('#btn-next').onclick = () => advanceBlind(false);
    save();
}

// ---------- blind progression ----------
function advanceBlind(fromEndless) {
    if (!fromEndless) {
        if (state.blindIndex < 2) {
            state.blindIndex++;
        } else {
            if (state.ante === 8 && !state.endless) { winRun(); return; }
            state.ante++;
            state.blindIndex = 0;
            pickBoss();
        }
    } else {
        state.ante++;
        state.blindIndex = 0;
        pickBoss();
    }
    showBlindSelect();
}

function showBlindSelect() {
    state.phase = 'blindSelect';
    overlayRenderer = showBlindSelect;
    renderSidebar();
    renderJokers();
    const cells = [0, 1, 2].map(i => {
        const cur = i === state.blindIndex;
        const done = i < state.blindIndex;
        const name = i === 2 ? state.boss.name : blindName(i);
        const desc = i === 2 ? bossDesc(state.boss) : '';
        return `<div class="blind-cell ${cur ? 'current' : ''} ${done ? 'done' : ''} ${i === 2 ? 'boss' : ''}">
            <div class="blind-title">${name}</div>
            <div class="blind-target">${t('scoreAtLeast')}<br><b>${fmt(targetFor(state.ante, i))}</b></div>
            ${desc ? `<div class="blind-boss-desc">⚠ ${desc}</div>` : ''}
            <div class="blind-reward">${t('reward')} <span class="money">$${blindReward(i)}</span></div>
            ${done ? `<div class="blind-done">${t('defeated')}</div>` : ''}
            ${cur ? `<button class="btn btn-orange" id="btn-play-blind">${t('play')}</button>` : ''}
        </div>`;
    }).join('');
    showOverlay(`
        <div class="panel blind-select">
            <h2>${t('anteTitle', state.ante, state.endless)}</h2>
            <div class="blind-row">${cells}</div>
        </div>`);
    $('#btn-play-blind').onclick = startRound;
    save();
}

// ---------- rendering ----------
function cardHTML(card, opts = {}) {
    const s = SUITS[card.suit];
    const debuff = isDebuffed(card) ? ' debuffed' : '';
    const sel = state.selected.has(card.id) ? ' selected' : '';
    return `<div class="card ${s.color}${debuff}${sel}" data-card-id="${card.id}">
        <div class="card-rank">${rankLabel(card.rank)}</div>
        <div class="card-suit">${s.symbol}</div>
    </div>`;
}

function renderHand() {
    $('#hand').innerHTML = state.hand.map(c => cardHTML(c)).join('');
    document.querySelectorAll('#hand .card').forEach(el => {
        el.onclick = () => toggleSelect(+el.dataset.cardId);
    });
}

function renderPlayed() {
    $('#played').innerHTML = state.played.map(c => cardHTML(c)).join('');
}

function renderJokers() {
    const slots = [];
    for (let i = 0; i < JOKER_SLOTS; i++) {
        const j = state.jokers[i];
        slots.push(j
            ? `<div class="joker" title="${jokerDesc(j)}"><div class="joker-emoji">${j.emoji}</div><div class="joker-name">${j.name}</div><div class="joker-desc">${jokerDesc(j)}</div></div>`
            : `<div class="joker empty"></div>`);
    }
    $('#jokers').innerHTML = slots.join('');
}

function renderSidebar() {
    $('#blind-name').textContent = state.phase === 'blindSelect' ? '—' : blindName(state.blindIndex);
    $('#blind-name').className = 'blind-name' + (isBossRound() && state.phase !== 'blindSelect' ? ' boss' : '');
    $('#boss-desc').textContent = (isBossRound() && state.phase !== 'blindSelect') ? '⚠ ' + bossDesc(state.boss) : '';
    $('#target').textContent = state.target ? fmt(state.target) : '—';
    $('#round-score').textContent = fmt(state.roundScore);
    $('#hands-left').textContent = state.handsLeft;
    $('#discards-left').textContent = state.discardsLeft;
    $('#money-display').textContent = '$' + state.money;
    $('#ante-display').textContent = state.endless ? state.ante : `${state.ante} / 8`;
    $('#round-display').textContent = state.round;
    $('#deck-count').textContent = `${state.deck.length} / 52`;
}

function setScorebox(name, lvl, chips, mult) {
    $('#hand-name').textContent = `${handNameT(name)}  ${t('lvl', lvl)}`;
    $('#score-chips').textContent = fmt(Math.floor(chips));
    $('#score-mult').textContent = fmt(mult);
}
function clearScorebox() {
    $('#hand-name').textContent = '';
    $('#score-chips').textContent = '0';
    $('#score-mult').textContent = '0';
    $('#score-total').textContent = '';
}

function renderPreview() {
    const sel = selectedCards();
    if (sel.length === 0) { clearScorebox(); return; }
    const { name } = evaluate(sel);
    const base = handBase(name);
    setScorebox(name, base.lvl, base.chips, base.mult);
}

function renderButtons() {
    const playing = state.phase === 'playing';
    $('#btn-play').disabled = !playing || !canPlaySelection();
    $('#btn-discard').disabled = !playing || state.selected.size < 1 || state.discardsLeft <= 0;
    $('#btn-play').textContent =
        (isBossRound() && state.boss.type === 'five') ? t('playHandFive') : t('playHand');
    $('#btn-discard').textContent = t('discard');
}

function renderAll() {
    renderHand();
    renderPlayed();
    renderJokers();
    renderSidebar();
    renderButtons();
}

// popup floating text
function popup(anchorEl, text, cls) {
    const host = anchorEl || $('#played');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'popup ' + cls;
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.remove(), 800);
}

// ---------- overlays ----------
function showOverlay(html) {
    const ov = $('#overlay');
    ov.innerHTML = html;
    ov.classList.add('visible');
}
function hideOverlay() {
    overlayRenderer = null;
    $('#overlay').classList.remove('visible');
    $('#overlay').innerHTML = '';
}

// re-open whatever overlay the current phase requires (after a temporary overlay closes)
function restoreOverlayForPhase() {
    hideOverlay();
    switch (state.phase) {
        case 'blindSelect': showBlindSelect(); break;
        case 'shop': renderShop(); break;
        case 'cashout': winRound(); break;
        case 'gameover': gameOver(); break;
        case 'won': winRun(); break;
        // playing/scoring: no overlay
    }
}

function showHandLevels() {
    overlayRenderer = showHandLevels;
    const rows = Object.keys(HAND_TYPES).map(name => {
        const b = handBase(name);
        return `<div class="hl-row"><span class="hl-name">${handNameT(name)}</span><span class="hl-lvl">${t('lvl', b.lvl)}</span>
            <span class="hl-score"><b class="chips-c">${b.chips}</b> × <b class="mult-c">${b.mult}</b></span></div>`;
    }).join('');
    showOverlay(`<div class="panel hand-levels"><h2>${t('pokerHandsTitle')}</h2>${rows}
        <button class="btn btn-blue" id="btn-close-hl">${t('close')}</button></div>`);
    $('#btn-close-hl').onclick = restoreOverlayForPhase;
}

function confirmNewRun() {
    if (state.phase === 'scoring') return; // don't interrupt the animation
    overlayRenderer = confirmNewRun;
    showOverlay(`<div class="panel confirm-newrun">
        <h2>${t('confirmNewRunTitle')}</h2>
        <p>${t('confirmNewRunText')}</p>
        <button class="btn btn-red big" id="btn-confirm-newrun">${t('newRun')}</button>
        <button class="btn btn-dark big" id="btn-cancel-newrun">${t('cancel')}</button>
    </div>`);
    $('#btn-confirm-newrun').onclick = newRun;
    $('#btn-cancel-newrun').onclick = restoreOverlayForPhase;
}

// ---------- help drawer (always available) ----------
function renderHelp() {
    $('#help-content').innerHTML = `<h2>❓ ${t('howToPlay')}</h2>` + t('rulesHtml');
}
function toggleHelp() {
    const drawer = $('#help-drawer');
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) renderHelp();
}

// ---------- language ----------
function applyStaticI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = t(el.dataset.i18n);
    });
    $('#btn-lang-de').classList.toggle('active', LANG === 'de');
    $('#btn-lang-en').classList.toggle('active', LANG === 'en');
    document.documentElement.lang = LANG;
}

function onLangChange() {
    applyStaticI18n();
    renderAll();
    if (state.phase === 'playing') renderPreview();
    if (overlayRenderer && $('#overlay').classList.contains('visible')) overlayRenderer();
    if ($('#help-drawer').classList.contains('open')) renderHelp();
}

// ---------- init ----------
document.addEventListener('DOMContentLoaded', () => {
    $('#btn-play').onclick = playHand;
    $('#btn-discard').onclick = discardSelected;
    $('#btn-sort-rank').onclick = () => { state.sortMode = 'rank'; sortHand(); renderHand(); };
    $('#btn-sort-suit').onclick = () => { state.sortMode = 'suit'; sortHand(); renderHand(); };
    $('#btn-hand-levels').onclick = showHandLevels;
    $('#btn-mute').onclick = () => {
        muted = !muted;
        $('#btn-mute').textContent = muted ? '🔇' : '🔊';
    };
    $('#btn-help').onclick = toggleHelp;
    $('#btn-help-close').onclick = toggleHelp;
    $('#btn-lang-de').onclick = () => setLang('de');
    $('#btn-lang-en').onclick = () => setLang('en');
    $('#btn-newrun-top').onclick = confirmNewRun;
    applyStaticI18n();
    if (loadSave()) resume();
    else newRun();
});
