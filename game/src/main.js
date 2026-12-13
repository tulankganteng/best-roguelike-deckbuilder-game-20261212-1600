// Paper Leviathan — a roguelike deckbuilder.
// Fold a deck, chart a drowned map, and sink the thing that is folding
// the sea. Mouse: click a card, click a target. Keys: 1-9 play a card,
// E end turn, D view deck, M mute, Esc cancel.
//
// Run structure: 8 floors of branching rooms (battle / elite / event /
// rest / shop) ending in the boss. Win a fight, draft 1 of 3 cards,
// gather relics and gold, upgrade at campfires, die and start over
// with a fresh seed. A full run takes about ten minutes.

import { CARDS, STARTER_DECK, ENEMIES, RELICS, EVENTS } from './data.js';
import { PAL, rr, drawBackdrop, drawBoat, drawCreature, drawIcon, drawCard, wrapText } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const cv = document.getElementById('game');
const c = cv.getContext('2d');
const W = 1280, H = 720;

// ---------- seeded RNG ----------
const params = new URLSearchParams(location.search);
let seed = parseInt(params.get('seed') || '', 10);
if (!Number.isFinite(seed)) seed = (Math.random() * 1e9) | 0;
let rngState = seed >>> 0 || 1;
function rnd() {
  rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5;
  rngState >>>= 0;
  return rngState / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------- run state ----------
const FLOORS = 8;
let G = null;          // whole-run state
let screen = 'title';  // title | map | combat | reward | shop | rest | event | pick | over | win
let mouse = { x: -99, y: -99 };
let buttons = [];      // rebuilt every frame: {x,y,w,h,label,fn,opts}
let floaters = [];     // {x,y,text,color,t}
let particles = [];    // {x,y,vx,vy,t,life,color,size}
let shake = 0;
let banner = null;     // {text, t}
let deckOverlay = false;
let overlayBtnIdx = -1; // buttons from this index belong to the deck overlay
let pickState = null;  // card-grid picker (remove / upgrade)
let startTime = performance.now();

function newRun() {
  G = {
    hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map((id) => ({ id, up: false })),
    relics: [], floor: -1, nodeId: null,
    map: genMap(), kills: 0, cardsPlayed: 0, turns: 0,
    combat: null, reward: null, shop: null, event: null,
    seenRelics: new Set(),
  };
  screen = 'map';
  banner = { text: 'Chart your course, Folder.', t: 0 };
}

function genMap() {
  // Branching chart: each floor holds 3-4 rooms, edges drift at most
  // one column sideways, boss alone on the last floor.
  const nodes = [];
  const byFloor = [];
  for (let f = 0; f < FLOORS; f++) {
    const count = f === FLOORS - 1 ? 1 : f === 0 ? 3 : ri(3, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      const node = {
        id: nodes.length, floor: f, col: i,
        x: count === 1 ? 0.5 : 0.16 + (0.68 * i) / (count - 1) + (rnd() - 0.5) * 0.04,
        y: 0.90 - (0.78 * f) / (FLOORS - 1),
        type: 'battle', next: [], done: false,
      };
      nodes.push(node); row.push(node);
    }
    byFloor.push(row);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = byFloor[f], nxt = byFloor[f + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rnd() < 0.55) node.next.push(sorted[1].id);
    }
    // every next-floor room must be reachable from somewhere
    for (const node of nxt) {
      if (!cur.some((p) => p.next.includes(node.id))) {
        const near = [...cur].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
        near.next.push(node.id);
      }
    }
  }
  for (const node of nodes) {
    if (node.floor === FLOORS - 1) node.type = 'boss';
    else if (node.floor === 0) node.type = 'battle';
    else if (node.floor === FLOORS - 2) node.type = rnd() < 0.6 ? 'rest' : 'shop';
    else {
      const r = rnd();
      node.type = r < 0.46 ? 'battle' : r < 0.60 ? 'elite' : r < 0.74 ? 'event'
                : r < 0.87 ? 'rest' : 'shop';
    }
  }
  return nodes;
}

function reachableNodes() {
  if (G.floor < 0) return G.map.filter((n) => n.floor === 0);
  const cur = G.map[G.nodeId];
  return cur.next.map((id) => G.map[id]);
}

function hasRelic(id) { return G.relics.some((r) => r.id === id); }
function gainRelic(specific) {
  const pool = RELICS.filter((r) => !hasRelic(r.id));
  if (!pool.length) { G.gold += 50; return null; }
  const relic = specific || pick(pool);
  G.relics.push(relic);
  if (relic.id === 'sailcloth') { G.maxHp += 12; G.hp = Math.min(G.maxHp, G.hp + 12); }
  return relic;
}

function draftChoices(n = 3, forceRarity = null) {
  const ids = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter' && CARDS[id].rarity !== 'status');
  const out = [];
  while (out.length < n) {
    let rarity = forceRarity;
    if (!rarity) {
      const r = rnd();
      rarity = r < 0.58 ? 'common' : r < 0.88 ? 'uncommon' : 'rare';
    }
    const pool = ids.filter((id) => CARDS[id].rarity === rarity && !out.includes(id));
    if (pool.length) out.push(pick(pool));
  }
  return out.map((id) => ({ id, up: false }));
}

// ---------- combat ----------
function encounterFor(node) {
  if (node.type === 'boss') return ['leviathan'];
  if (node.type === 'elite') return [pick(['kraken', 'admiral'])];
  const f = node.floor;
  const table = [
    [['gull'], ['gull', 'gull'], ['crab']],
    [['gull', 'eel'], ['crab'], ['eel', 'eel']],
    [['squid'], ['crab', 'gull'], ['monk']],
    [['squid', 'eel'], ['turtle'], ['monk', 'gull']],
    [['monk', 'squid'], ['turtle', 'eel'], ['squid', 'squid']],
    [['turtle', 'monk'], ['squid', 'monk'], ['turtle', 'squid']],
    [['monk', 'monk'], ['turtle', 'squid']],
  ];
  return pick(table[Math.min(f, table.length - 1)]);
}

function startCombat(node) {
  const foes = encounterFor(node).map((kind, i) => {
    const def = ENEMIES[kind];
    const hp = ri(def.hp[0], def.hp[1]) + (node.type === 'battle' ? node.floor * 2 : 0);
    return {
      kind, def, name: def.name, hp, maxHp: hp, block: 0,
      strength: 0, weak: hasRelic('bell') ? 1 : 0, vuln: 0, poison: 0,
      intent: null, hurt: 0, flash: 0, idx: i,
    };
  });
  G.combat = {
    node, foes, turn: 0, energy: 3, maxEnergy: 3,
    drawPile: shuffle(G.deck.map((card) => ({ ...card }))),
    hand: [], discard: [], exhaustPile: [],
    block: hasRelic('compass') ? 8 : 0, strength: 0,
    powers: { armor: 0, phoenix: 0 },
    selected: -1, busy: false, over: false, firstAttackUsed: false,
    log: [],
  };
  for (const foe of foes) rollIntent(foe);
  screen = 'combat';
  banner = { text: node.type === 'boss' ? 'THE PAPER LEVIATHAN RISES'
             : node.type === 'elite' ? 'An elite blocks the channel!' : 'Battle!', t: 0 };
  sfx.bell();
  startPlayerTurn(true);
}

function rollIntent(foe) {
  const moves = foe.def.moves;
  const total = moves.reduce((s, m) => s + m.w, 0);
  let r = rnd() * total;
  for (const m of moves) { r -= m.w; if (r <= 0) { foe.intent = m; return; } }
  foe.intent = moves[0];
}

function drawCards(n) {
  const cb = G.combat;
  for (let i = 0; i < n; i++) {
    if (!cb.drawPile.length) {
      if (!cb.discard.length) return;
      cb.drawPile = shuffle(cb.discard.splice(0));
      floater(150, 560, 'Reshuffled!', PAL.foam);
    }
    if (cb.hand.length >= 10) return;
    cb.hand.push(cb.drawPile.pop());
    sfx.draw();
  }
}

function startPlayerTurn(first = false) {
  const cb = G.combat;
  cb.turn++; G.turns++;
  cb.block = first ? cb.block : 0;
  cb.energy = cb.maxEnergy + (first && hasRelic('pearl') ? 1 : 0);
  if (cb.powers.armor) { cb.block += cb.powers.armor; floater(300, 430, `+${cb.powers.armor} Block`, PAL.teal); }
  if (cb.powers.phoenix) {
    for (const foe of aliveFoes()) damageFoe(foe, cb.powers.phoenix, true);
    checkCombatEnd();
    if (cb.over) return;
  }
  drawCards(5 + (first && hasRelic('bottle') ? 1 : 0));
  cb.selected = -1;
  if (!first) sfx.turn();
}

function aliveFoes() { return G.combat.foes.filter((f) => f.hp > 0); }

function foePos(foe) {
  const foes = G.combat.foes;
  if (foe.def.boss) return { x: 880, y: 330, s: 1.25 };
  const spots = foes.length === 1 ? [[880, 320, 1.15]]
    : foes.length === 2 ? [[760, 310, 1.0], [1010, 330, 1.0]]
    : [[660, 320, 0.9], [880, 300, 0.95], [1090, 330, 0.9]];
  const [x, y, s] = spots[foe.idx] || spots[0];
  return { x, y, s };
}

function floater(x, y, text, color = '#fff', big = false) {
  floaters.push({ x, y, text, color, t: 0, big });
}
function burst(x, y, color, n = 16, speed = 220) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, v = speed * (0.3 + rnd() * 0.7);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
                     t: 0, life: 0.5 + rnd() * 0.5, color, size: 2 + rnd() * 4 });
  }
}

function damageFoe(foe, amount, pierceBlock = false) {
  let dmg = amount;
  if (foe.vuln > 0) dmg = Math.floor(dmg * 1.5);
  if (!pierceBlock && foe.block > 0) {
    const absorbed = Math.min(foe.block, dmg);
    foe.block -= absorbed; dmg -= absorbed;
    if (absorbed) floater(foePos(foe).x, foePos(foe).y - 90, `Blocked ${absorbed}`, '#9db8c0');
  }
  foe.hp -= dmg;
  foe.hurt = 1; foe.flash = 1;
  const p = foePos(foe);
  floater(p.x + ri(-24, 24), p.y - 110, `-${dmg}`, dmg >= 15 ? PAL.gold : '#fff', dmg >= 15);
  burst(p.x, p.y - 20, PAL.coral, dmg >= 15 ? 26 : 14);
  if (dmg >= 15) { shake = Math.max(shake, 7); sfx.bigHit(); } else sfx.hit();
  if (foe.hp <= 0) {
    G.kills++;
    burst(p.x, p.y, PAL.paper, 42, 320);
    floater(p.x, p.y - 140, `${foe.name} sunk!`, PAL.gold, true);
    sfx.coin();
  }
}

function damagePlayer(amount, source) {
  const cb = G.combat;
  let dmg = amount;
  if (source && source.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (cb.block > 0) {
    const absorbed = Math.min(cb.block, dmg);
    cb.block -= absorbed; dmg -= absorbed;
    if (absorbed) floater(300, 400, `Blocked ${absorbed}`, '#9db8c0');
  }
  if (dmg > 0) {
    G.hp -= dmg;
    shake = Math.max(shake, 9);
    floater(300, 360, `-${dmg}`, PAL.red, true);
    burst(300, 430, PAL.red, 20);
    sfx.hurt();
  } else sfx.block();
}

function cardNeedsTarget(def) {
  return !def.all && (def.dmg !== undefined || def.poison !== undefined ||
                      def.weak !== undefined || def.vuln !== undefined);
}

function playCard(handIdx, target) {
  const cb = G.combat;
  const card = cb.hand[handIdx];
  if (!card || cb.over || cb.busy) return;
  const def = CARDS[card.id];
  if (def.cost > cb.energy) { sfx.deny(); floater(640, 600, 'Not enough Ink!', PAL.coral); return; }
  if (cardNeedsTarget(def) && (!target || target.hp <= 0)) {
    cb.selected = handIdx; sfx.select(); return;
  }
  cb.energy -= def.cost;
  cb.hand.splice(handIdx, 1);
  cb.selected = -1;
  G.cardsPlayed++;
  sfx.play();
  const v = (key) => (card.up && def[key + 'Up'] !== undefined ? def[key + 'Up'] : def[key]);

  if (def.dmg !== undefined) {
    let dmg = v('dmg') + cb.strength;
    if (def.type === 'attack' && !cb.firstAttackUsed && hasRelic('quill')) dmg += 4;
    if (def.type === 'attack') cb.firstAttackUsed = true;
    const hits = def.hits || 1;
    const targets = def.all ? aliveFoes() : [target];
    for (let h = 0; h < hits; h++)
      for (const foe of targets) if (foe.hp > 0) damageFoe(foe, dmg);
  }
  const targets = def.all ? aliveFoes() : target ? [target] : [];
  for (const foe of targets) {
    if (def.poison) { foe.poison += v('poison'); floater(foePos(foe).x, foePos(foe).y - 150, `Brine +${v('poison')}`, PAL.green); sfx.poison(); }
    if (def.weak) { foe.weak += v('weak'); floater(foePos(foe).x, foePos(foe).y - 150, `Weak +${v('weak')}`, PAL.violet); }
    if (def.vuln) { foe.vuln += v('vuln'); floater(foePos(foe).x, foePos(foe).y - 150, `Vulnerable +${v('vuln')}`, PAL.coral); }
  }
  if (def.block) { cb.block += v('block'); floater(300, 430, `+${v('block')} Block`, PAL.teal); sfx.block(); }
  if (def.energy) { cb.energy += v('energy'); floater(640, 620, `+${v('energy')} Ink`, PAL.teal); }
  if (def.strength) { cb.strength += def.strength; floater(300, 390, `Strength +${def.strength}`, PAL.gold); sfx.power(); }
  if (def.heal) {
    const healed = Math.min(G.maxHp - G.hp, v('heal'));
    G.hp += healed; floater(300, 380, `+${healed} HP`, PAL.green, true); sfx.heal();
  }
  if (def.power) {
    if (def.power === 'strength') cb.strength += v('powerN');
    else cb.powers[def.power] += v('powerN');
    floater(300, 350, def.name + '!', PAL.violet, true); sfx.power();
  }
  if (def.draw) drawCards(v('draw'));

  if (def.exhaust || def.type === 'power') cb.exhaustPile.push(card);
  else cb.discard.push(card);
  checkCombatEnd();
}

function endTurn() {
  const cb = G.combat;
  if (cb.over || cb.busy) return;
  cb.busy = true;
  cb.selected = -1;
  cb.discard.push(...cb.hand.splice(0));
  // Brine ticks, then each foe acts on its telegraphed intent.
  let delay = 350;
  for (const foe of aliveFoes()) {
    if (foe.poison > 0) {
      setTimeout(() => {
        if (screen !== 'combat' || foe.hp <= 0) return;
        foe.hp -= foe.poison;
        foe.hurt = 1;
        floater(foePos(foe).x, foePos(foe).y - 120, `Brine -${foe.poison}`, PAL.green);
        sfx.poison();
        foe.poison = Math.max(0, foe.poison - 1);
        if (foe.hp <= 0) { G.kills++; burst(foePos(foe).x, foePos(foe).y, PAL.paper, 36, 300); }
        checkCombatEnd();
      }, delay);
      delay += 420;
    }
  }
  for (const foe of aliveFoes()) {
    setTimeout(() => {
      if (screen !== 'combat' || G.combat.over || foe.hp <= 0) return;
      foe.block = 0;
      const m = foe.intent;
      const p = foePos(foe);
      if (m.kind === 'attack') {
        const hits = m.hits || 1;
        for (let h = 0; h < hits; h++)
          setTimeout(() => { if (screen === 'combat' && !G.combat.over) damagePlayer(m.n + foe.strength, foe); checkCombatEnd(); }, h * 300);
      } else if (m.kind === 'defend') {
        foe.block += m.n; floater(p.x, p.y - 130, `+${m.n} Block`, PAL.teal); sfx.block();
      } else if (m.kind === 'buff') {
        foe.strength += m.n; floater(p.x, p.y - 130, `Strength +${m.n}`, PAL.gold); sfx.power();
      } else if (m.kind === 'debuff') {
        G.combat.strength -= 1; floater(300, 380, 'Strength -1', PAL.violet); sfx.poison();
      } else if (m.kind === 'soggy') {
        for (let i = 0; i < m.n; i++) G.combat.discard.push({ id: 'soggy', up: false });
        floater(640, 560, `${m.n} Soggy Page shuffled in!`, PAL.violet); sfx.poison();
      }
      if (foe.weak > 0) foe.weak--;
      if (foe.vuln > 0) foe.vuln--;
      rollIntent(foe);
    }, delay);
    delay += 750;
  }
  setTimeout(() => {
    if (screen !== 'combat' || G.combat.over) return;
    G.combat.busy = false;
    startPlayerTurn();
  }, delay + 250);
}

function checkCombatEnd() {
  const cb = G.combat;
  if (!cb || cb.over) return;
  if (G.hp <= 0) {
    G.hp = 0; cb.over = true;
    sfx.lose();
    setTimeout(() => { screen = 'over'; }, 900);
    return;
  }
  if (aliveFoes().length === 0) {
    cb.over = true;
    const node = cb.node;
    node.done = true;
    if (hasRelic('net')) G.hp = Math.min(G.maxHp, G.hp + 4);
    if (node.type === 'boss') {
      sfx.win();
      setTimeout(() => { screen = 'win'; }, 1100);
      return;
    }
    let gold = node.type === 'elite' ? ri(38, 55) : ri(14, 26);
    if (hasRelic('coin')) gold = Math.floor(gold * 1.25);
    G.gold += gold;
    G.reward = {
      gold,
      cards: draftChoices(3),
      relic: node.type === 'elite' ? gainRelic() : null,
      node,
    };
    sfx.win();
    setTimeout(() => { if (screen === 'combat') screen = 'reward'; }, 1000);
  }
}

// ---------- rooms ----------
function enterNode(node) {
  G.floor = node.floor;
  G.nodeId = node.id;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node);
  } else if (node.type === 'rest') {
    node.done = true; screen = 'rest'; sfx.heal();
  } else if (node.type === 'shop') {
    node.done = true;
    const cards = draftChoices(5).map((card) => ({
      card, price: CARDS[card.id].rarity === 'rare' ? ri(140, 175)
                 : CARDS[card.id].rarity === 'uncommon' ? ri(85, 115) : ri(45, 70),
      sold: false,
    }));
    const relicPool = RELICS.filter((r) => !hasRelic(r.id));
    G.shop = {
      cards,
      relic: relicPool.length ? { relic: pick(relicPool), price: ri(150, 190), sold: false } : null,
      removePrice: 75, removed: false,
    };
    screen = 'shop'; sfx.coin();
  } else if (node.type === 'event') {
    node.done = true;
    G.event = { ...pick(EVENTS), resolved: null };
    screen = 'event'; sfx.bell();
  }
}

function resolveEvent(choice) {
  const ev = G.event;
  let msg = '';
  if (choice.fx === 'rare') {
    const card = draftChoices(1, 'rare')[0];
    G.deck.push(card);
    msg = `You unfold ${CARDS[card.id].name} and add it to your deck.`;
  } else if (choice.fx === 'smash') {
    G.gold += 60; G.hp = Math.max(1, G.hp - 6);
    msg = 'Gold spills out. So does a little of you. (+60 gold, -6 HP)';
  } else if (choice.fx === 'drift') {
    const healed = Math.min(G.maxHp - G.hp, 8); G.hp += healed;
    msg = `The tide rocks you gently. (+${healed} HP)`;
  } else if (choice.fx === 'remove') {
    openPicker('remove', 'Choose a page to tear out of your deck', () => {
      ev.resolved = 'The ghost nods and folds your page into the chart.';
      screen = 'event';
    });
    return;
  } else if (choice.fx === 'upgrade') {
    const pool = G.deck.filter((card) => !card.up);
    if (pool.length) {
      const card = pick(pool); card.up = true;
      msg = `${CARDS[card.id].name} is refolded, sharper than before. (Upgraded!)`;
    } else msg = 'Every page already gleams. The ghost shrugs.';
  } else if (choice.fx === 'relic') {
    G.hp = Math.max(1, G.hp - 10);
    const relic = gainRelic();
    msg = relic ? `Bleeding, you pry free the ${relic.name}. (-10 HP)` : 'Only gold down there. (+50 gold)';
  } else if (choice.fx === 'gold') {
    G.gold += 40; msg = 'A slow, safe channel. Someone left 40 gold in a buoy.';
  } else {
    msg = 'You sail on. The paper sea keeps its secrets.';
  }
  ev.resolved = msg;
  sfx.select();
}

function openPicker(mode, title, onDone) {
  pickState = { mode, title, onDone };
  screen = 'pick';
}

// ---------- shared UI ----------
function button(x, y, w, h, label, fn, opts = {}) {
  buttons.push({ x, y, w, h, label, fn, opts });
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  c.save();
  if (opts.ghost) {
    rr(c, x, y, w, h, 10);
    c.fillStyle = hover ? 'rgba(46,196,166,0.25)' : 'rgba(10,52,68,0.55)';
    c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(207,232,228,0.5)'; c.stroke();
    c.fillStyle = PAL.foam;
  } else {
    rr(c, x, y, w, h, 12);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hover ? '#ffb59a' : PAL.coral);
    g.addColorStop(1, hover ? '#ff8a68' : '#e85f41');
    c.fillStyle = opts.disabled ? '#5d737c' : g; c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(11,46,58,0.6)'; c.stroke();
    c.fillStyle = '#fff8ec';
  }
  c.font = `bold ${opts.font || 19}px Georgia, serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + 1, w - 14);
  c.restore();
  return hover;
}

function panel(x, y, w, h, alpha = 0.82) {
  rr(c, x, y, w, h, 16);
  c.fillStyle = `rgba(7,30,41,${alpha})`; c.fill();
  c.lineWidth = 2; c.strokeStyle = 'rgba(242,182,79,0.55)'; c.stroke();
}

function titleText(text, x, y, size = 44, color = PAL.paper) {
  c.save();
  c.font = `bold ${size}px Georgia, serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.restore();
}

function bodyText(text, x, y, size = 18, color = PAL.foam, align = 'center') {
  c.save();
  c.font = `${size}px Georgia, serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillStyle = color;
  text.split('\n').forEach((line, i) => c.fillText(line, x, y + i * (size + 7)));
  c.restore();
}

function drawTopBar() {
  if (!G) return;
  c.save();
  rr(c, 0, -14, W, 58, 12);
  c.fillStyle = 'rgba(6,34,43,0.88)'; c.fill();
  c.strokeStyle = 'rgba(242,182,79,0.4)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(0, 44); c.lineTo(W, 44); c.stroke();
  c.textBaseline = 'middle';
  // HP
  drawIcon(c, 'heart', 36, 22, 0.85, PAL.red);
  c.font = 'bold 19px Georgia, serif'; c.textAlign = 'left'; c.fillStyle = '#fff';
  c.fillText(`${G.hp} / ${G.maxHp}`, 58, 23);
  // gold
  drawIcon(c, 'coin', 196, 22, 0.85, PAL.gold);
  c.fillStyle = PAL.gold;
  c.fillText(`${G.gold}`, 218, 23);
  // floor
  c.fillStyle = PAL.foam; c.font = '17px Georgia, serif';
  c.fillText(G.floor < 0 ? 'The Drowned Chart' : `Floor ${G.floor + 1} of ${FLOORS}`, 320, 23);
  // relics
  G.relics.forEach((relic, i) => {
    const x = 560 + i * 44;
    c.beginPath(); c.arc(x, 22, 17, 0, Math.PI * 2);
    c.fillStyle = 'rgba(242,182,79,0.16)'; c.fill();
    c.strokeStyle = 'rgba(242,182,79,0.6)'; c.lineWidth = 1.5; c.stroke();
    drawIcon(c, relic.icon, x, 22, 0.72, PAL.gold);
    if (Math.hypot(mouse.x - x, mouse.y - 22) < 19) {
      panel(x - 130, 52, 260, 64, 0.94);
      bodyText(relic.name, x, 72, 16, PAL.gold);
      c.font = '13.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = PAL.foam;
      wrapText(c, relic.text, x, 94, 240, 17);
    }
  });
  c.restore();
  button(W - 252, 6, 118, 34, `Deck (${G.deck.length})`, () => { deckOverlay = true; sfx.select(); },
         { ghost: true, font: 15 });
  button(W - 122, 6, 108, 34, isMuted() ? 'Sound: off' : 'Sound: on',
         () => setMuted(!isMuted()), { ghost: true, font: 15 });
}

function drawDeckOverlay() {
  c.fillStyle = 'rgba(4,20,27,0.9)'; c.fillRect(0, 0, W, H);
  titleText(`Your Deck — ${G.deck.length} pages`, W / 2, 56, 34);
  const sorted = [...G.deck].sort((a, b) => CARDS[a.id].cost - CARDS[b.id].cost ||
                                            CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  const perRow = 7, cw = 148;
  sorted.forEach((card, i) => {
    const x = W / 2 + (i % perRow - (perRow - 1) / 2) * (cw + 14);
    const y = 210 + Math.floor(i / perRow) * 226;
    drawCard(c, card, CARDS[card.id], x, y, cw, {});
  });
  overlayBtnIdx = buttons.length;
  button(W / 2 - 90, H - 62, 180, 44, 'Close (Esc)', () => { deckOverlay = false; });
}

// ---------- screens ----------
function drawTitle(t) {
  drawBackdrop(c, W, H, t);
  // the Leviathan looms behind the title
  drawCreature(c, 'leviathan', 880, 250 + Math.sin(t * 0.8) * 10, 1.05, t);
  drawBoat(c, 300, 520, 1.15, t);
  titleText('PAPER LEVIATHAN', W / 2, 118, 76, PAL.paper);
  bodyText('a roguelike deckbuilder of the drowned chart', W / 2, 168, 21, PAL.gold);
  panel(120, 216, 470, 252, 0.72);
  bodyText(
    'The sea turned to paper. The paper turned hungry.\n' +
    'You are the last Folder of the Origami Fleet.\n\n' +
    '• Draft a deck of folded pages, room by room\n' +
    '• Read enemy intents — every foe telegraphs its move\n' +
    '• Spend Ink wisely: 3 a turn, hand of 5\n' +
    '• Eight floors of battles, elites, shrines and shops\n' +
    '• Sink THE PAPER LEVIATHAN, or be folded into it',
    355, 262, 17.5, PAL.foam);
  button(W / 2 - 150, 540, 300, 62, 'Set Sail  ⛵', () => { newRun(); sfx.bell(); }, { font: 26 });
  bodyText('Click a card, then a target  •  Keys 1-9 play cards  •  E end turn  •  D deck  •  M mute',
           W / 2, 640, 16, 'rgba(207,232,228,0.85)');
  bodyText(`seed ${seed}`, W / 2, 690, 13, 'rgba(207,232,228,0.5)');
}

const NODE_STYLE = {
  battle: { icon: 'sword', label: 'Battle', color: '#e0685a' },
  elite:  { icon: 'skull', label: 'Elite', color: '#c94f42' },
  event:  { icon: 'question', label: 'Mystery', color: PAL.violet },
  rest:   { icon: 'camp', label: 'Campfire', color: PAL.gold },
  shop:   { icon: 'shop', label: 'Shop', color: PAL.teal },
  boss:   { icon: 'crown', label: 'THE LEVIATHAN', color: '#ff5c48' },
};

function drawMap(t) {
  drawBackdrop(c, W, H, t, 'map');
  titleText('The Drowned Chart', W / 2, 82, 36);
  bodyText('Choose your next room. The Leviathan waits at the top of the chart.', W / 2, 116, 16.5,
           'rgba(207,232,228,0.85)');
  const px = (n) => 150 + n.x * (W - 300);
  const py = (n) => 128 + n.y * (H - 190);
  const reach = new Set(reachableNodes().map((n) => n.id));
  // routes
  for (const node of G.map) {
    for (const nextId of node.next) {
      const nxt = G.map[nextId];
      const active = node.id === G.nodeId || (G.floor < 0 && node.floor === 0);
      c.strokeStyle = node.done && nxt.done ? 'rgba(242,182,79,0.75)'
                    : active && reach.has(nextId) ? 'rgba(46,196,166,0.85)'
                    : 'rgba(157,184,192,0.32)';
      c.lineWidth = active && reach.has(nextId) ? 3.5 : 2;
      c.setLineDash([7, 7]);
      c.lineDashOffset = -t * 26;
      c.beginPath();
      c.moveTo(px(node), py(node));
      c.quadraticCurveTo((px(node) + px(nxt)) / 2, (py(node) + py(nxt)) / 2 - 12, px(nxt), py(nxt));
      c.stroke();
      c.setLineDash([]);
    }
  }
  for (const node of G.map) {
    const x = px(node), y = py(node);
    const style = NODE_STYLE[node.type];
    const isReach = reach.has(node.id);
    const isHere = node.id === G.nodeId;
    const r = node.type === 'boss' ? 40 : 27;
    const hover = isReach && Math.hypot(mouse.x - x, mouse.y - y) < r + 8;
    if (isReach) {
      const pulse = 1 + Math.sin(t * 4) * 0.1;
      c.beginPath(); c.arc(x, y, (r + 9) * pulse, 0, Math.PI * 2);
      c.fillStyle = 'rgba(46,196,166,0.22)'; c.fill();
    }
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = node.done ? '#274b57' : isHere ? PAL.gold : '#0e3d50';
    c.fill();
    c.lineWidth = hover ? 4 : 2.5;
    c.strokeStyle = isReach ? PAL.teal : style.color;
    c.stroke();
    drawIcon(c, style.icon, x, y, node.type === 'boss' ? 1.5 : 1.05,
             node.done ? 'rgba(207,232,228,0.45)' : style.color);
    if (node.done) {
      c.strokeStyle = PAL.teal; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + r - 13, y - r + 4); c.lineTo(x + r - 6, y - r + 12);
      c.lineTo(x + r + 5, y - r - 4); c.stroke();
    }
    if (hover || node.type === 'boss') {
      bodyText(style.label, x, y - r - 20, node.type === 'boss' ? 19 : 16,
               node.type === 'boss' ? '#ff8a75' : PAL.foam);
    }
    if (isReach) {
      buttons.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, circle: { x, y, r: r + 8 },
                     fn: () => enterNode(node) });
    }
  }
  drawBoat(c, 128, 618, 0.62, t);
  drawTopBar();
}

function intentLabel(foe) {
  const m = foe.intent;
  if (m.kind === 'attack') {
    const dmg = Math.max(0, m.n + foe.strength);
    const shown = foe.weak > 0 ? Math.floor(dmg * 0.75) : dmg;
    return { icon: 'sword', text: m.hits > 1 ? `${shown}×${m.hits}` : `${shown}`, color: '#ff8a75' };
  }
  if (m.kind === 'defend') return { icon: 'shield', text: `${m.n}`, color: PAL.teal };
  if (m.kind === 'buff') return { icon: 'buff', text: `+${m.n} Str`, color: PAL.gold };
  if (m.kind === 'debuff') return { icon: 'debuff', text: '-1 Str', color: PAL.violet };
  return { icon: 'soggy', text: `+${m.n} soggy`, color: PAL.violet };
}

function statusPips(x, y, foe) {
  const pips = [];
  if (foe.strength) pips.push([`Str ${foe.strength > 0 ? '+' : ''}${foe.strength}`, PAL.gold]);
  if (foe.weak) pips.push([`Weak ${foe.weak}`, PAL.violet]);
  if (foe.vuln) pips.push([`Vuln ${foe.vuln}`, PAL.coral]);
  if (foe.poison) pips.push([`Brine ${foe.poison}`, PAL.green]);
  c.font = 'bold 13px Verdana, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let cx = x - (pips.length - 1) * 42;
  for (const [label, color] of pips) {
    rr(c, cx - 38, y - 11, 76, 22, 11);
    c.fillStyle = 'rgba(6,34,43,0.85)'; c.fill();
    c.strokeStyle = color; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = color; c.fillText(label, cx, y + 1);
    cx += 84;
  }
}

function hpBar(x, y, w, hp, maxHp, block) {
  rr(c, x - w / 2, y, w, 17, 8);
  c.fillStyle = 'rgba(6,34,43,0.85)'; c.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    rr(c, x - w / 2 + 2, y + 2, (w - 4) * frac, 13, 6);
    c.fillStyle = frac > 0.5 ? PAL.green : frac > 0.25 ? PAL.gold : PAL.red;
    c.fill();
  }
  c.font = 'bold 13.5px Verdana, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(`${Math.max(0, hp)} / ${maxHp}`, x, y + 9);
  if (block > 0) {
    c.beginPath(); c.arc(x - w / 2 - 16, y + 8, 15, 0, Math.PI * 2);
    c.fillStyle = '#14657e'; c.fill();
    c.strokeStyle = PAL.teal; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 14px Verdana, sans-serif';
    c.fillText(String(block), x - w / 2 - 16, y + 9);
  }
}

function handLayout() {
  const cb = G.combat;
  const n = cb.hand.length;
  const cw = n > 7 ? 128 : 148;
  const spread = Math.min(880, n * (cw * 0.82));
  return cb.hand.map((card, i) => {
    const x = W / 2 + (n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1));
    const arc = Math.abs(i - (n - 1) / 2);
    const y = 604 + arc * arc * 3.2;
    const rot = (i - (n - 1) / 2) * 0.045;
    return { card, x, y, rot, w: cw };
  });
}

function drawCombat(t) {
  const cb = G.combat;
  drawBackdrop(c, W, H, t, cb.node.type === 'boss' ? 'boss' : 'sea');
  // player
  drawBoat(c, 300, 448, 1.12, t, shake > 4 ? 1 : 0);
  bodyText('The Folder', 300, 300, 18, PAL.paper);
  hpBar(300, 318, 190, G.hp, G.maxHp, cb.block);
  const pips = [];
  if (cb.strength) pips.push(`Str ${cb.strength > 0 ? '+' : ''}${cb.strength}`);
  if (cb.powers.armor) pips.push(`Armor ${cb.powers.armor}`);
  if (cb.powers.phoenix) pips.push(`Phoenix ${cb.powers.phoenix}`);
  if (pips.length) bodyText(pips.join('   •   '), 300, 352, 14.5, PAL.gold);

  // foes
  for (const foe of cb.foes) {
    if (foe.hp <= 0) continue;
    const p = foePos(foe);
    const targeted = cb.selected >= 0 && Math.hypot(mouse.x - p.x, mouse.y - p.y) < 130 * p.s;
    if (targeted || (cb.selected >= 0)) {
      c.beginPath(); c.arc(p.x, p.y - 10, (targeted ? 138 : 122) * p.s, 0, Math.PI * 2);
      c.strokeStyle = targeted ? PAL.gold : 'rgba(242,182,79,0.4)';
      c.lineWidth = targeted ? 4 : 2;
      c.setLineDash([10, 8]); c.lineDashOffset = -t * 40;
      c.stroke(); c.setLineDash([]);
    }
    drawCreature(c, foe.kind, p.x, p.y, p.s, t, foe.hurt, foe.flash);
    foe.hurt = Math.max(0, foe.hurt - 0.06);
    foe.flash = Math.max(0, foe.flash - 0.08);
    const topY = p.y - (foe.def.boss ? 215 : 168) * p.s;
    bodyText(foe.name, p.x, topY, foe.def.boss ? 21 : 17.5, '#fff');
    // intent bubble
    const intent = intentLabel(foe);
    const bw = 104;
    rr(c, p.x - bw / 2, topY + 16, bw, 34, 17);
    c.fillStyle = 'rgba(6,34,43,0.88)'; c.fill();
    c.strokeStyle = intent.color; c.lineWidth = 2; c.stroke();
    drawIcon(c, intent.icon, p.x - bw / 2 + 24, topY + 33, 0.8, intent.color);
    c.font = 'bold 17px Verdana, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = intent.color;
    c.fillText(intent.text, p.x - bw / 2 + 44, topY + 34);
    hpBar(p.x, p.y + 104 * p.s, foe.def.boss ? 300 : 190, foe.hp, foe.maxHp, foe.block);
    statusPips(p.x, p.y + 140 * p.s, foe);
    if (cb.selected >= 0) {
      buttons.push({ x: p.x - 130 * p.s, y: p.y - 150 * p.s, w: 260 * p.s, h: 290 * p.s,
                     fn: () => playCard(cb.selected, foe) });
    }
  }

  // piles
  const pile = (x, label, count, color) => {
    rr(c, x, 596, 76, 104, 10);
    c.fillStyle = 'rgba(10,52,68,0.8)'; c.fill();
    c.strokeStyle = color; c.lineWidth = 2; c.stroke();
    drawIcon(c, 'book', x + 38, 632, 1.1, color);
    c.font = 'bold 22px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#fff';
    c.fillText(String(count), x + 38, 668);
    bodyText(label, x + 38, 690, 13, 'rgba(207,232,228,0.85)');
  };
  pile(28, 'Draw pile', cb.drawPile.length, PAL.teal);
  pile(W - 104, 'Discard', cb.discard.length, '#9db8c0');
  if (cb.exhaustPile.length) bodyText(`Exhausted: ${cb.exhaustPile.length}`, W - 66, 578, 13, PAL.violet);

  // energy orbs
  const ex = 168, ey = 640;
  for (let i = 0; i < Math.max(cb.maxEnergy, cb.energy); i++) {
    const x = ex + i * 46;
    const on = i < cb.energy;
    const g = c.createRadialGradient(x - 6, ey - 7, 3, x, ey, 22);
    g.addColorStop(0, on ? '#7fe3c8' : '#41606c');
    g.addColorStop(1, on ? '#12836a' : '#223c46');
    c.beginPath(); c.arc(x, ey, 20, 0, Math.PI * 2);
    c.fillStyle = g; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#0b2e3a'; c.stroke();
  }
  bodyText(`Ink ${cb.energy}/${cb.maxEnergy}`, ex + 46, ey + 42, 15, PAL.teal);
  bodyText(`Turn ${cb.turn}`, 300, 92, 16, 'rgba(207,232,228,0.8)');

  // hand
  const layout = handLayout();
  let hoverIdx = -1;
  layout.forEach((slot, i) => {
    if (Math.abs(mouse.x - slot.x) < slot.w / 2 && Math.abs(mouse.y - slot.y) < slot.w * 0.71) hoverIdx = i;
  });
  layout.forEach((slot, i) => {
    const def = CARDS[slot.card.id];
    const playable = def.cost <= cb.energy && !cb.busy && !cb.over;
    const isHover = i === hoverIdx;
    const lift = cb.selected === i ? 64 : isHover ? 42 : 0;
    c.save();
    c.translate(slot.x, slot.y - lift);
    c.rotate(cb.selected === i || isHover ? 0 : slot.rot);
    drawCard(c, slot.card, def, 0, 0, isHover || cb.selected === i ? slot.w * 1.14 : slot.w,
             { hover: isHover, playable, selected: cb.selected === i });
    c.restore();
    if (i < 9) {
      c.beginPath(); c.arc(slot.x - slot.w / 2 + 14, slot.y - lift + slot.w * 0.71 - 14, 11, 0, Math.PI * 2);
      c.fillStyle = 'rgba(6,34,43,0.85)'; c.fill();
      c.fillStyle = PAL.foam; c.font = 'bold 12px Verdana, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(i + 1), slot.x - slot.w / 2 + 14, slot.y - lift + slot.w * 0.71 - 13);
    }
    buttons.push({
      x: slot.x - slot.w / 2, y: slot.y - lift - slot.w * 0.71, w: slot.w, h: slot.w * 1.42,
      fn: () => {
        if (cb.busy || cb.over) return;
        if (cb.selected === i) { cb.selected = -1; return; }
        if (def.cost > cb.energy) { sfx.deny(); floater(slot.x, slot.y - 150, 'Not enough Ink!', PAL.coral); return; }
        if (cardNeedsTarget(def)) { cb.selected = i; sfx.select(); }
        else playCard(i, null);
      },
    });
  });
  if (cb.selected >= 0) {
    bodyText('Choose a target…  (Esc to cancel)', W / 2, 470, 19, PAL.gold);
  }

  button(W - 238, 470, 196, 58, cb.busy ? 'Enemy turn…' : 'End Turn  (E)',
         () => endTurn(), { font: 21, disabled: cb.busy });
  drawTopBar();
}

function drawReward(t) {
  drawBackdrop(c, W, H, t);
  drawBoat(c, 220, 540, 0.95, t);
  titleText('Victory!', W / 2, 104, 52, PAL.gold);
  const r = G.reward;
  bodyText(`The channel is clear. You salvage ${r.gold} gold from the wreckage.`, W / 2, 152, 19);
  if (r.relic) {
    panel(W / 2 - 300, 180, 600, 74);
    drawIcon(c, r.relic.icon, W / 2 - 252, 217, 1.3, PAL.gold);
    bodyText(`Elite spoils — ${r.relic.name}`, W / 2 + 20, 204, 20, PAL.gold);
    bodyText(r.relic.text, W / 2 + 20, 232, 16.5);
  }
  bodyText('Draft one page into your deck:', W / 2, r.relic ? 284 : 226, 20, PAL.paper);
  const cy = r.relic ? 452 : 410;
  r.cards.forEach((card, i) => {
    const x = W / 2 + (i - 1) * 250;
    const hover = Math.abs(mouse.x - x) < 95 && Math.abs(mouse.y - cy) < 135;
    drawCard(c, card, CARDS[card.id], x, cy - (hover ? 14 : 0), hover ? 202 : 190, { hover });
    buttons.push({ x: x - 95, y: cy - 135, w: 190, h: 270, fn: () => {
      G.deck.push(card);
      sfx.coin();
      banner = { text: `${CARDS[card.id].name} added to your deck.`, t: 0 };
      screen = 'map';
    } });
  });
  button(W / 2 - 110, cy + 168, 220, 48, 'Skip draft', () => { screen = 'map'; sfx.select(); },
         { ghost: true });
  drawTopBar();
}

function drawRest(t) {
  drawBackdrop(c, W, H, t);
  // campfire on a paper island
  c.fillStyle = '#0a3142';
  c.beginPath(); c.ellipse(W / 2, 560, 420, 90, 0, 0, Math.PI * 2); c.fill();
  const flick = Math.sin(t * 11) * 6 + Math.sin(t * 23) * 3;
  for (const [dx, hgt, col] of [[0, 120, '#ff7a5c'], [-26, 84, '#f2b64f'], [26, 90, '#ff9a5c'], [0, 62, '#ffe08a']]) {
    c.beginPath();
    c.moveTo(W / 2 + dx - 30, 545);
    c.quadraticCurveTo(W / 2 + dx + flick, 545 - hgt, W / 2 + dx + 30, 545);
    c.closePath(); c.fillStyle = col; c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1;
  }
  c.strokeStyle = '#6b4a2b'; c.lineWidth = 13; c.lineCap = 'round';
  c.beginPath(); c.moveTo(W / 2 - 78, 556); c.lineTo(W / 2 + 70, 538); c.stroke();
  c.beginPath(); c.moveTo(W / 2 + 78, 556); c.lineTo(W / 2 - 70, 538); c.stroke();
  const glow = c.createRadialGradient(W / 2, 500, 10, W / 2, 500, 340);
  glow.addColorStop(0, 'rgba(242,182,79,0.35)'); glow.addColorStop(1, 'rgba(242,182,79,0)');
  c.fillStyle = glow; c.fillRect(W / 2 - 350, 150, 700, 560);
  drawBoat(c, 230, 560, 0.9, t);
  titleText('Campfire', W / 2, 116, 48, PAL.gold);
  bodyText('A dry page, a warm fire, a moment the sea is not folding.\nChoose one:', W / 2, 176, 18.5);
  const healAmt = Math.floor(G.maxHp * 0.3);
  button(W / 2 - 330, 250, 300, 76, `Rest — heal ${healAmt} HP`, () => {
    G.hp = Math.min(G.maxHp, G.hp + healAmt); sfx.heal();
    banner = { text: `Rested. +${healAmt} HP.`, t: 0 };
    screen = 'map';
  }, { font: 21 });
  button(W / 2 + 30, 250, 300, 76, 'Refold — upgrade a card', () => {
    openPicker('upgrade', 'Choose a page to upgrade', () => { screen = 'map'; });
  }, { font: 21 });
  drawTopBar();
}

function drawShop(t) {
  drawBackdrop(c, W, H, t);
  titleText('The Wandering Chandlery', W / 2, 92, 40, PAL.gold);
  bodyText('"Everything must go, sailor. The tide is coming in."', W / 2, 132, 17.5,
           'rgba(207,232,228,0.9)');
  const shop = G.shop;
  shop.cards.forEach((item, i) => {
    const x = 215 + i * 215, y = 330;
    const afford = G.gold >= item.price && !item.sold;
    const hover = afford && Math.abs(mouse.x - x) < 88 && Math.abs(mouse.y - y) < 125;
    drawCard(c, item.card, CARDS[item.card.id], x, y - (hover ? 12 : 0), hover ? 184 : 172,
             { hover, playable: afford, dim: item.sold });
    if (item.sold) bodyText('SOLD', x, y, 30, PAL.coral);
    else {
      drawIcon(c, 'coin', x - 34, y + 152, 0.8, afford ? PAL.gold : '#8a9aa0');
      bodyText(`${item.price} gold`, x + 14, y + 152, 18, afford ? PAL.gold : '#8a9aa0');
    }
    if (afford) buttons.push({ x: x - 88, y: y - 125, w: 176, h: 250, fn: () => {
      G.gold -= item.price; item.sold = true;
      G.deck.push(item.card); sfx.coin();
      banner = { text: `Bought ${CARDS[item.card.id].name}.`, t: 0 };
    } });
  });
  let bx = 215;
  if (shop.relic) {
    const item = shop.relic;
    const afford = G.gold >= item.price && !item.sold;
    panel(bx - 190, 540, 380, 96);
    drawIcon(c, item.relic.icon, bx - 140, 588, 1.25, PAL.gold);
    bodyText(item.relic.name, bx + 24, 568, 19, PAL.gold);
    bodyText(item.sold ? 'SOLD' : `${item.relic.text}  —  ${item.price} gold`, bx + 24, 600, 15.5);
    if (afford) buttons.push({ x: bx - 190, y: 540, w: 380, h: 96, fn: () => {
      G.gold -= item.price; item.sold = true;
      gainRelic(item.relic); sfx.coin();
      banner = { text: `Bought ${item.relic.name}.`, t: 0 };
    } });
  }
  const removeAfford = G.gold >= shop.removePrice && !shop.removed;
  button(700, 556, 330, 64,
         shop.removed ? 'Page torn out' : `Tear out a page — ${shop.removePrice} gold`,
         () => {
           if (!removeAfford) { sfx.deny(); return; }
           openPicker('remove', 'Choose a page to tear out', () => {
             G.gold -= shop.removePrice; shop.removed = true; screen = 'shop';
           });
         }, { font: 18, disabled: !removeAfford });
  button(W / 2 - 120, 656, 240, 50, 'Leave shop', () => { screen = 'map'; sfx.select(); });
  drawTopBar();
}

function drawEvent(t) {
  drawBackdrop(c, W, H, t);
  drawBoat(c, 240, 530, 1.0, t);
  const ev = G.event;
  panel(W / 2 - 360, 120, 720, 470, 0.86);
  drawIcon(c, ev.icon, W / 2, 196, 2.0, PAL.gold);
  titleText(ev.title, W / 2, 262, 36, PAL.paper);
  bodyText(ev.body, W / 2, 318, 18.5);
  if (ev.resolved) {
    bodyText(ev.resolved, W / 2, 420, 19, PAL.teal);
    button(W / 2 - 120, 486, 240, 54, 'Sail on', () => { screen = 'map'; sfx.select(); }, { font: 21 });
  } else {
    ev.choices.forEach((choice, i) => {
      button(W / 2 - 280, 392 + i * 66, 560, 54,
             `${choice.label}  —  ${choice.hint}`,
             () => resolveEvent(choice), { font: 17.5 });
    });
  }
  drawTopBar();
}

function drawPicker(t) {
  drawBackdrop(c, W, H, t, 'map');
  titleText(pickState.title, W / 2, 88, 32);
  const pool = G.deck
    .map((card, idx) => ({ card, idx }))
    .filter(({ card }) => pickState.mode === 'remove' || !card.up);
  if (!pool.length) {
    bodyText('Nothing here can be changed.', W / 2, 300, 20);
    button(W / 2 - 100, 360, 200, 50, 'Back', () => pickState.onDone());
    drawTopBar();
    return;
  }
  const perRow = 7, cw = 148;
  pool.forEach(({ card, idx }, i) => {
    const x = W / 2 + (i % perRow - (perRow - 1) / 2) * (cw + 14);
    const y = 238 + Math.floor(i / perRow) * 232;
    const hover = Math.abs(mouse.x - x) < cw / 2 && Math.abs(mouse.y - y) < cw * 0.71;
    drawCard(c, card, CARDS[card.id], x, y - (hover ? 10 : 0), hover ? cw * 1.08 : cw, { hover });
    buttons.push({ x: x - cw / 2, y: y - cw * 0.71, w: cw, h: cw * 1.42, fn: () => {
      if (pickState.mode === 'remove') {
        const [gone] = G.deck.splice(idx, 1);
        banner = { text: `${CARDS[gone.id].name} torn out of the deck.`, t: 0 };
      } else {
        card.up = true;
        banner = { text: `${CARDS[card.id].name} upgraded!`, t: 0 };
      }
      sfx.power();
      pickState.onDone();
    } });
  });
  drawTopBar();
}

function drawEnd(t, won) {
  drawBackdrop(c, W, H, t, won ? 'sea' : 'boss');
  if (won) {
    drawCreature(c, 'leviathan', 900, 470, 0.9, t);
    drawBoat(c, 330, 500, 1.2, t);
    titleText('THE SEA UNFOLDS', W / 2, 130, 60, PAL.gold);
    bodyText('The Leviathan sighs, and becomes a thousand harmless pages.\n' +
             'Somewhere, a harbour light comes back on.', W / 2, 208, 20);
  } else {
    drawCreature(c, 'leviathan', 860, 300, 1.1, t);
    titleText('FOLDED INTO THE DEEP', W / 2, 130, 54, '#ff8a75');
    bodyText('Your pages scatter. The tide keeps what it folds.\n' +
             'But every run teaches the hands a sharper crease.', W / 2, 208, 20);
  }
  const mins = Math.max(1, Math.round((performance.now() - startTime) / 60000));
  panel(W / 2 - 260, 280, 520, 170);
  bodyText(
    `Floors charted: ${Math.max(0, G.floor + 1)} of ${FLOORS}\n` +
    `Foes sunk: ${G.kills}    Cards played: ${G.cardsPlayed}    Turns: ${G.turns}\n` +
    `Deck: ${G.deck.length} pages    Relics: ${G.relics.length}    Gold: ${G.gold}\n` +
    `Time at sea: ~${mins} min    Seed: ${seed}`,
    W / 2, 318, 18.5);
  button(W / 2 - 150, 500, 300, 60, 'New Run', () => {
    seed = (Math.random() * 1e9) | 0;
    rngState = seed >>> 0 || 1;
    startTime = performance.now();
    newRun(); sfx.bell();
  }, { font: 24 });
  drawTopBar();
}

// ---------- fx + main loop ----------
function drawFx(dt) {
  for (const p of particles) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
    c.globalAlpha = Math.max(0, 1 - p.t / p.life);
    c.fillStyle = p.color;
    c.fillRect(p.x, p.y, p.size, p.size * 0.7);
  }
  particles = particles.filter((p) => p.t < p.life);
  c.globalAlpha = 1;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const f of floaters) {
    f.t += dt;
    const y = f.y - f.t * 56;
    c.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    c.font = `bold ${f.big ? 30 : 20}px Georgia, serif`;
    c.lineWidth = 4; c.strokeStyle = 'rgba(6,34,43,0.85)';
    c.strokeText(f.text, f.x, y);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, y);
  }
  floaters = floaters.filter((f) => f.t < 1.25);
  c.globalAlpha = 1;
  if (banner) {
    banner.t += dt;
    const a = banner.t < 0.25 ? banner.t / 0.25 : banner.t > 2.2 ? Math.max(0, 1 - (banner.t - 2.2) / 0.5) : 1;
    c.globalAlpha = a;
    panel(W / 2 - 330, 56, 660, 52, 0.88);
    bodyText(banner.text, W / 2, 83, 21, PAL.paper);
    c.globalAlpha = 1;
    if (banner.t > 2.8) banner = null;
  }
}

let lastTs = 0;
function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  buttons = [];
  c.save();
  if (shake > 0.2) {
    c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.86;
  } else shake = 0;
  if (screen === 'title') drawTitle(t);
  else if (screen === 'map') drawMap(t);
  else if (screen === 'combat') drawCombat(t);
  else if (screen === 'reward') drawReward(t);
  else if (screen === 'shop') drawShop(t);
  else if (screen === 'rest') drawRest(t);
  else if (screen === 'event') drawEvent(t);
  else if (screen === 'pick') drawPicker(t);
  else if (screen === 'over') drawEnd(t, false);
  else if (screen === 'win') drawEnd(t, true);
  if (deckOverlay && G) drawDeckOverlay();
  drawFx(dt);
  c.restore();
  requestAnimationFrame(frame);
}

// ---------- input ----------
function toGame(e) {
  const rect = cv.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}
cv.addEventListener('mousemove', (e) => { mouse = toGame(e); });
cv.addEventListener('click', (e) => {
  const p = toGame(e);
  mouse = p;
  // last-drawn buttons sit on top (hand cards over foe targets, etc.)
  const floorIdx = deckOverlay && overlayBtnIdx >= 0 ? overlayBtnIdx : 0;
  for (let i = buttons.length - 1; i >= floorIdx; i--) {
    const b = buttons[i];
    const hit = b.circle
      ? Math.hypot(p.x - b.circle.x, p.y - b.circle.y) < b.circle.r
      : p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    if (hit) { b.fn(); return; }
  }
  if (screen === 'combat' && G.combat.selected >= 0) G.combat.selected = -1;
});
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (key === 'escape') {
    if (deckOverlay) deckOverlay = false;
    else if (screen === 'combat') G.combat.selected = -1;
    return;
  }
  if (key === 'd' && G && screen !== 'title') { deckOverlay = !deckOverlay; return; }
  if (screen === 'title' && (key === 'enter' || key === ' ')) { newRun(); sfx.bell(); return; }
  if (screen === 'combat' && !deckOverlay) {
    const cb = G.combat;
    if (key === 'e' || key === 'enter') { endTurn(); return; }
    const n = parseInt(key, 10);
    if (n >= 1 && n <= cb.hand.length) {
      const card = cb.hand[n - 1];
      const def = CARDS[card.id];
      if (def.cost > cb.energy) { sfx.deny(); return; }
      if (cardNeedsTarget(def)) {
        const foes = aliveFoes();
        if (foes.length === 1) playCard(n - 1, foes[0]);
        else { cb.selected = n - 1; sfx.select(); }
      } else playCard(n - 1, null);
    }
  }
});
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.style.width = `${Math.floor(W * scale)}px`;
  cv.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- screenshot staging (?shot=title|map|combat|reward) ----------
function stageShot(kind) {
  if (kind === 'title') { screen = 'title'; return; }
  newRun();
  // a mid-run deck so screenshots show a real build, not the starter
  G.deck.push({ id: 'swan', up: true }, { id: 'soaked', up: false },
              { id: 'origami', up: false }, { id: 'maelstrom', up: false },
              { id: 'lantern', up: true }, { id: 'sting', up: false });
  G.relics.push(RELICS[0], RELICS[2], RELICS[5]);
  G.gold = 214; G.hp = 54;
  if (kind === 'map') {
    G.floor = 2;
    const node = G.map.find((n) => n.floor === 2);
    G.nodeId = node.id;
    G.map.filter((n) => n.floor < 2).forEach((n) => { n.done = rnd() < 0.5; });
    node.done = true;
    banner = null;
    screen = 'map';
  } else if (kind === 'combat' || kind === 'reward') {
    const node = G.map.find((n) => n.floor === 4);
    node.type = 'battle';
    G.floor = 4; G.nodeId = node.id;
    startCombat(node);
    const cb = G.combat;
    cb.foes = ['squid', 'monk'].map((kind2, i) => {
      const def = ENEMIES[kind2];
      return { kind: kind2, def, name: def.name, hp: kind2 === 'squid' ? 31 : 44,
               maxHp: kind2 === 'squid' ? 44 : 52, block: kind2 === 'monk' ? 10 : 0,
               strength: 0, weak: 0, vuln: kind2 === 'squid' ? 2 : 0,
               poison: kind2 === 'squid' ? 4 : 0,
               intent: kind2 === 'squid' ? { kind: 'attack', n: 8, hits: 2 } : { kind: 'attack', n: 12 },
               hurt: 0, flash: 0, idx: i };
    });
    cb.hand = [{ id: 'swan', up: true }, { id: 'fold', up: false }, { id: 'brine', up: false },
               { id: 'maelstrom', up: false }, { id: 'lantern', up: true }];
    cb.energy = 3; cb.block = 8; cb.turn = 3;
    cb.drawPile = G.deck.slice(0, 7).map((card) => ({ ...card }));
    cb.discard = G.deck.slice(7, 11).map((card) => ({ ...card }));
    banner = null;
    if (kind === 'reward') {
      G.reward = { gold: 24, cards: draftChoices(3), relic: RELICS[6], node };
      screen = 'reward';
    }
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
