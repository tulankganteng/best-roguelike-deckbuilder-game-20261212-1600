// Paper Leviathan — card pool, enemies, relics, events.
// You are the last folder of the Origami Fleet. The sea turned to paper,
// the paper turned hungry, and something vast is folding itself awake
// below the tide. Every card is a page you fold into a weapon, a sail,
// a shield. Sink the Leviathan before the tide finishes folding you.

export const CARDS = {
  // starter deck
  crease:   { name: 'Crease Cut', cost: 1, type: 'attack', rarity: 'starter', icon: 'blade',
              text: 'Deal 6 damage.', up: 'Deal 9 damage.', dmg: 6, dmgUp: 9 },
  fold:     { name: 'Fold Guard', cost: 1, type: 'skill', rarity: 'starter', icon: 'shield',
              text: 'Gain 5 Block.', up: 'Gain 8 Block.', block: 5, blockUp: 8 },
  // commons
  dart:     { name: 'Paper Dart', cost: 0, type: 'attack', rarity: 'common', icon: 'dart',
              text: 'Deal 4 damage.', up: 'Deal 6 damage.', dmg: 4, dmgUp: 6 },
  crane:    { name: 'Crane Dive', cost: 1, type: 'attack', rarity: 'common', icon: 'crane',
              text: 'Deal 8 damage. Draw 1 card.', up: 'Deal 11 damage. Draw 1 card.', dmg: 8, dmgUp: 11, draw: 1 },
  sail:     { name: 'Raise Sail', cost: 1, type: 'skill', rarity: 'common', icon: 'sail',
              text: 'Gain 7 Block. Draw 1 card.', up: 'Gain 10 Block. Draw 1 card.', block: 7, blockUp: 10, draw: 1 },
  brine:    { name: 'Brine Splash', cost: 1, type: 'skill', rarity: 'common', icon: 'drop',
              text: 'Apply 3 Brine (poison).', up: 'Apply 5 Brine (poison).', poison: 3, poisonUp: 5 },
  gust:     { name: 'Tailwind', cost: 0, type: 'skill', rarity: 'common', icon: 'wind',
              text: 'Gain 1 Ink. Exhaust.', up: 'Gain 2 Ink. Exhaust.', energy: 1, energyUp: 2, exhaust: true },
  rip:      { name: 'Rip Current', cost: 2, type: 'attack', rarity: 'common', icon: 'wave',
              text: 'Deal 7 damage to ALL enemies.', up: 'Deal 10 damage to ALL enemies.', dmg: 7, dmgUp: 10, all: true },
  brace:    { name: 'Hull Brace', cost: 2, type: 'skill', rarity: 'common', icon: 'hull',
              text: 'Gain 12 Block.', up: 'Gain 16 Block.', block: 12, blockUp: 16 },
  jab:      { name: 'Ink Jab', cost: 1, type: 'attack', rarity: 'common', icon: 'pen',
              text: 'Deal 5 damage. Apply 1 Weak.', up: 'Deal 7 damage. Apply 2 Weak.', dmg: 5, dmgUp: 7, weak: 1, weakUp: 2 },
  // uncommons
  swan:     { name: 'Swan Formation', cost: 2, type: 'attack', rarity: 'uncommon', icon: 'swan',
              text: 'Deal 5 damage 3 times.', up: 'Deal 7 damage 3 times.', dmg: 5, dmgUp: 7, hits: 3 },
  soaked:   { name: 'Soaked Pages', cost: 1, type: 'skill', rarity: 'uncommon', icon: 'book',
              text: 'Apply 2 Vulnerable. Draw 1 card.', up: 'Apply 3 Vulnerable. Draw 1 card.', vuln: 2, vulnUp: 3, draw: 1 },
  origami:  { name: 'Origami Armor', cost: 1, type: 'power', rarity: 'uncommon', icon: 'armor',
              text: 'At the start of your turn, gain 3 Block.', up: 'At the start of your turn, gain 5 Block.', power: 'armor', powerN: 3, powerNUp: 5 },
  sharpen:  { name: 'Sharpen Edge', cost: 1, type: 'power', rarity: 'uncommon', icon: 'edge',
              text: 'Gain 2 Strength.', up: 'Gain 3 Strength.', power: 'strength', powerN: 2, powerNUp: 3 },
  tide:     { name: 'Second Tide', cost: 1, type: 'skill', rarity: 'uncommon', icon: 'tide',
              text: 'Draw 3 cards. Exhaust.', up: 'Draw 4 cards. Exhaust.', draw: 3, drawUp: 4, exhaust: true },
  anchor:   { name: 'Drop Anchor', cost: 2, type: 'attack', rarity: 'uncommon', icon: 'anchor',
              text: 'Deal 14 damage. Apply 2 Weak.', up: 'Deal 19 damage. Apply 2 Weak.', dmg: 14, dmgUp: 19, weak: 2 },
  lantern:  { name: 'Storm Lantern', cost: 1, type: 'skill', rarity: 'uncommon', icon: 'lantern',
              text: 'Gain 6 Block. Gain 1 Ink.', up: 'Gain 9 Block. Gain 1 Ink.', block: 6, blockUp: 9, energy: 1 },
  sting:    { name: 'Jelly Sting', cost: 1, type: 'attack', rarity: 'uncommon', icon: 'jelly',
              text: 'Deal 4 damage. Apply 4 Brine.', up: 'Deal 6 damage. Apply 6 Brine.', dmg: 4, dmgUp: 6, poison: 4, poisonUp: 6 },
  // rares
  leviathan:{ name: 'Leviathan Fold', cost: 3, type: 'attack', rarity: 'rare', icon: 'whale',
              text: 'Deal 24 damage.', up: 'Deal 32 damage.', dmg: 24, dmgUp: 32 },
  maelstrom:{ name: 'Maelstrom', cost: 3, type: 'attack', rarity: 'rare', icon: 'vortex',
              text: 'Deal 12 damage to ALL enemies. Draw 2 cards.', up: 'Deal 16 damage to ALL enemies. Draw 2 cards.', dmg: 12, dmgUp: 16, all: true, draw: 2 },
  phoenix:  { name: 'Paper Phoenix', cost: 2, type: 'power', rarity: 'rare', icon: 'phoenix',
              text: 'At the start of your turn, deal 6 damage to ALL enemies.', up: 'At the start of your turn, deal 9 damage to ALL enemies.', power: 'phoenix', powerN: 6, powerNUp: 9 },
  unsinkable:{ name: 'Unsinkable', cost: 2, type: 'skill', rarity: 'rare', icon: 'unsink',
              text: 'Gain 18 Block. Gain 2 Strength.', up: 'Gain 24 Block. Gain 2 Strength.', block: 18, blockUp: 24, strength: 2 },
  thousand: { name: 'Thousand Cranes', cost: 2, type: 'skill', rarity: 'rare', icon: 'cranes',
              text: 'Heal 10 HP. Draw 2 cards. Exhaust.', up: 'Heal 14 HP. Draw 2 cards. Exhaust.', heal: 10, healUp: 14, draw: 2, exhaust: true },
  // curse-ish status card enemies shuffle in
  soggy:    { name: 'Soggy Page', cost: 1, type: 'skill', rarity: 'status', icon: 'soggy',
              text: 'Exhaust. (It drips. It does nothing.)', up: 'Exhaust. (Still dripping.)', exhaust: true },
};

export const STARTER_DECK = ['crease','crease','crease','crease','crease',
                             'fold','fold','fold','fold','crane','brine'];

export const ENEMIES = {
  gull:     { name: 'Gutter Gull', hp: [24, 30], kind: 'gull',
              moves: [ { kind: 'attack', n: 7, w: 3 }, { kind: 'attack', n: 4, hits: 2, w: 2 }, { kind: 'buff', n: 2, w: 1 } ] },
  crab:     { name: 'Ledger Crab', hp: [34, 42], kind: 'crab',
              moves: [ { kind: 'attack', n: 9, w: 3 }, { kind: 'defend', n: 10, w: 2 }, { kind: 'attack', n: 13, w: 1 } ] },
  eel:      { name: 'Ink Eel', hp: [28, 36], kind: 'eel',
              moves: [ { kind: 'attack', n: 6, w: 2 }, { kind: 'debuff', n: 1, w: 2 }, { kind: 'attack', n: 11, w: 2 } ] },
  squid:    { name: 'Footnote Squid', hp: [40, 48], kind: 'squid',
              moves: [ { kind: 'attack', n: 8, hits: 2, w: 2 }, { kind: 'soggy', n: 1, w: 1 }, { kind: 'attack', n: 15, w: 2 } ] },
  monk:     { name: 'Drowned Archivist', hp: [46, 56], kind: 'monk',
              moves: [ { kind: 'attack', n: 12, w: 3 }, { kind: 'buff', n: 3, w: 1 }, { kind: 'defend', n: 14, w: 2 } ] },
  turtle:   { name: 'Bastion Turtle', hp: [58, 70], kind: 'turtle',
              moves: [ { kind: 'defend', n: 16, w: 2 }, { kind: 'attack', n: 16, w: 2 }, { kind: 'buff', n: 2, w: 1 } ] },
  // elites
  kraken:   { name: 'Kraken of Margins', hp: [95, 110], kind: 'kraken', elite: true,
              moves: [ { kind: 'attack', n: 9, hits: 3, w: 3 }, { kind: 'soggy', n: 2, w: 1 }, { kind: 'attack', n: 22, w: 2 } ] },
  admiral:  { name: 'The Pale Admiral', hp: [105, 120], kind: 'admiral', elite: true,
              moves: [ { kind: 'attack', n: 18, w: 3 }, { kind: 'buff', n: 3, w: 2 }, { kind: 'defend', n: 20, w: 1 } ] },
  // boss
  leviathan:{ name: 'THE PAPER LEVIATHAN', hp: [210, 210], kind: 'leviathan', boss: true,
              moves: [ { kind: 'attack', n: 16, hits: 2, w: 3 }, { kind: 'soggy', n: 2, w: 1 },
                       { kind: 'buff', n: 4, w: 1 }, { kind: 'attack', n: 30, w: 2 }, { kind: 'defend', n: 25, w: 1 } ] },
};

export const RELICS = [
  { id: 'compass', name: 'Brass Compass', icon: 'compass', text: 'Start each combat with 8 Block.' },
  { id: 'quill',   name: 'Iron Quill', icon: 'pen', text: 'Your first Attack each combat deals +4 damage.' },
  { id: 'bottle',  name: 'Message Bottle', icon: 'bottle', text: 'Draw 1 extra card on turn 1.' },
  { id: 'pearl',   name: 'Tide Pearl', icon: 'pearl', text: 'Gain 1 extra Ink on turn 1.' },
  { id: 'net',     name: 'Mending Net', icon: 'net', text: 'Heal 4 HP after each combat.' },
  { id: 'coin',    name: 'Sunken Doubloon', icon: 'coin', text: 'Gain 25% more gold.' },
  { id: 'sailcloth', name: 'Sailcloth Heart', icon: 'heart', text: 'Max HP +12. Heal 12.' },
  { id: 'bell',    name: 'Fog Bell', icon: 'bell', text: 'Enemies start combat with 1 Weak.' },
];

export const EVENTS = [
  { title: 'A Bottle on the Tide', icon: 'bottle',
    body: 'A corked bottle bobs against your hull. Inside, a page folded\ninto a perfect crane — and something that ticks.',
    choices: [
      { label: 'Unfold the crane', hint: 'Gain a random rare card', fx: 'rare' },
      { label: 'Smash the bottle', hint: 'Gain 60 gold, lose 6 HP', fx: 'smash' },
      { label: 'Let it drift', hint: 'Heal 8 HP', fx: 'drift' },
    ] },
  { title: 'The Cartographer\'s Ghost', icon: 'compass',
    body: 'A translucent figure charts coastlines that no longer exist.\n"One fold for the road, sailor?"',
    choices: [
      { label: 'Trade a page', hint: 'Remove a card from your deck', fx: 'remove' },
      { label: 'Ask for bearings', hint: 'Upgrade a random card', fx: 'upgrade' },
      { label: 'Sail on', hint: 'Nothing happens', fx: 'none' },
    ] },
  { title: 'A Reef of Razors', icon: 'blade',
    body: 'The channel narrows between reefs of folded steel.\nThe long way is safe. The short way glitters.',
    choices: [
      { label: 'Take the short way', hint: 'Lose 10 HP, gain a relic', fx: 'relic' },
      { label: 'Take the long way', hint: 'Gain 40 gold', fx: 'gold' },
    ] },
];
