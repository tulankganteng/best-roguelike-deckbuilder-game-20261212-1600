// Paper Leviathan — all art is folded from canvas paths at runtime.
// Origami facets: every creature is flat triangles with a darker fold
// shade, so the whole sea looks cut from one sheet of paper.

export const PAL = {
  ink: '#0b2e3a', deep: '#06222b', sea: '#0d4356', seaHi: '#14657e',
  foam: '#cfe8e4', paper: '#f4ead2', paperDim: '#e2d3ac', coral: '#ff7a5c',
  gold: '#f2b64f', teal: '#2ec4a6', violet: '#8a7bd8', red: '#e5484d',
  green: '#57c785', sky1: '#0a3444', sky2: '#16607a', moon: '#f7ecd0',
};

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function poly(c, pts, fill) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

// Faceted origami shape from triangles sharing a centre point.
function facets(c, cx, cy, s, tris) {
  for (const [pts, fill] of tris) {
    poly(c, pts.map(([x, y]) => [cx + x * s, cy + y * s]), fill);
  }
}

export function drawBackdrop(c, W, H, t, mood = 'sea') {
  const g = c.createLinearGradient(0, 0, 0, H);
  if (mood === 'boss') { g.addColorStop(0, '#1c1030'); g.addColorStop(0.55, '#2c1a44'); g.addColorStop(1, '#0d2b3a'); }
  else if (mood === 'map') { g.addColorStop(0, '#0a2e3f'); g.addColorStop(1, '#071e29'); }
  else { g.addColorStop(0, PAL.sky2); g.addColorStop(0.5, PAL.sky1); g.addColorStop(1, PAL.deep); }
  c.fillStyle = g; c.fillRect(0, 0, W, H);

  // moon + halo
  const mx = W * 0.82, my = H * 0.16;
  const halo = c.createRadialGradient(mx, my, 10, mx, my, 190);
  halo.addColorStop(0, 'rgba(247,236,208,0.5)');
  halo.addColorStop(1, 'rgba(247,236,208,0)');
  c.fillStyle = halo; c.fillRect(mx - 200, my - 200, 400, 400);
  c.fillStyle = PAL.moon;
  c.beginPath(); c.arc(mx, my, 44, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(190,170,130,0.35)';
  c.beginPath(); c.arc(mx - 14, my - 8, 8, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(mx + 16, my + 14, 6, 0, Math.PI * 2); c.fill();

  // stars (deterministic scatter)
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W, y = (i * 97.7) % (H * 0.45);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
    c.globalAlpha = tw * 0.8;
    c.fillRect(x, y, 2, 2);
  }
  c.globalAlpha = 1;

  // distant paper islands
  c.fillStyle = 'rgba(10,52,68,0.9)';
  for (const [ix, iw, ih] of [[60, 300, 70], [W - 420, 380, 95], [W * 0.38, 240, 52]]) {
    poly(c, [[ix, H * 0.62], [ix + iw * 0.4, H * 0.62 - ih], [ix + iw * 0.62, H * 0.62 - ih * 0.55],
             [ix + iw, H * 0.62]], 'rgba(10,52,68,0.9)');
  }

  // layered waves
  for (let layer = 0; layer < 4; layer++) {
    const baseY = H * (0.60 + layer * 0.105);
    const amp = 7 + layer * 4;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y = baseY + Math.sin(x * 0.012 + t * (0.7 + layer * 0.25) + layer * 2.1) * amp
                      + Math.sin(x * 0.03 - t * 1.1) * amp * 0.35;
      c.lineTo(x, y);
    }
    c.lineTo(W, H); c.closePath();
    const cols = ['#0e4a5f', '#0c3d50', '#0a3142', '#082735'];
    c.fillStyle = mood === 'boss' ? ['#241640', '#1c1136', '#150c2b', '#0e0820'][layer] : cols[layer];
    c.fill();
    // foam crest flecks
    c.fillStyle = 'rgba(207,232,228,0.35)';
    for (let x = (layer * 53) % 90; x < W; x += 90) {
      const y = baseY + Math.sin(x * 0.012 + t * (0.7 + layer * 0.25) + layer * 2.1) * amp;
      c.fillRect(x, y - 1, 22 - layer * 3, 2);
    }
  }
}

export function drawBoat(c, x, y, s, t, hurt = 0) {
  const bob = Math.sin(t * 1.6) * 5;
  const tilt = Math.sin(t * 1.6 + 0.6) * 0.03;
  c.save(); c.translate(x, y + bob); c.rotate(tilt);
  if (hurt > 0) c.translate((Math.random() - 0.5) * 8 * hurt, 0);
  // wake
  c.fillStyle = 'rgba(207,232,228,0.25)';
  c.beginPath(); c.ellipse(0, 34 * s, 95 * s, 13 * s, 0, 0, Math.PI * 2); c.fill();
  // hull: folded paper boat
  facets(c, 0, 0, s, [
    [[[-95, 0], [0, 38], [-38, 0]], '#e8dcc0'],
    [[[95, 0], [38, 0], [0, 38]], '#d9c9a3'],
    [[[-38, 0], [0, 38], [38, 0]], '#f4ead2'],
    [[[-95, 0], [-38, 0], [-58, -26]], '#cbb98f'],
    [[[95, 0], [58, -26], [38, 0]], '#cbb98f'],
  ]);
  // sail: a crane wing
  facets(c, 0, 0, s, [
    [[[0, -118], [0, -6], [64, -6]], '#fdf6e0'],
    [[[0, -118], [-52, -6], [0, -6]], '#e9dcba'],
    [[[0, -118], [30, -64], [64, -6]], '#f4ead2'],
  ]);
  c.strokeStyle = '#8a6d3b'; c.lineWidth = 3 * s;
  c.beginPath(); c.moveTo(0, -122 * s); c.lineTo(0, -2 * s); c.stroke();
  // pennant
  const fl = Math.sin(t * 6) * 4;
  poly(c, [[0, -122 * s], [34 * s, (-114 + fl) * s], [0, -104 * s]], PAL.coral);
  // the Folder: hooded figure with a lantern
  facets(c, -34 * s, -34 * s, s, [
    [[[-14, 30], [14, 30], [0, -22]], '#14657e'],
    [[[0, -22], [14, 30], [4, 30]], '#0d4356'],
  ]);
  c.fillStyle = '#f2c99b';
  c.beginPath(); c.arc(-34 * s, -62 * s, 11 * s, 0, Math.PI * 2); c.fill();
  poly(c, [[-48 * s, -58 * s], [-20 * s, -58 * s], [-34 * s, -84 * s]], '#0d4356');
  const lx = -6 * s, ly = -30 * s + Math.sin(t * 2.4) * 3;
  const lg = c.createRadialGradient(lx, ly, 2, lx, ly, 46 * s);
  lg.addColorStop(0, 'rgba(242,182,79,0.85)'); lg.addColorStop(1, 'rgba(242,182,79,0)');
  c.fillStyle = lg; c.fillRect(lx - 50 * s, ly - 50 * s, 100 * s, 100 * s);
  c.fillStyle = PAL.gold; rr(c, lx - 6 * s, ly - 8 * s, 12 * s, 16 * s, 3 * s); c.fill();
  c.restore();
}

const CREATURES = {
  gull(c, s, t) {
    const flap = Math.sin(t * 7) * 16;
    facets(c, 0, 0, s, [
      [[[-8, 0], [-78, -34 - flap], [-30, 16]], '#dfe6ea'],
      [[[8, 0], [30, 16], [78, -34 - flap]], '#c3ced6'],
      [[[-26, 26], [26, 26], [0, -26]], '#f4f7f8'],
      [[[0, -26], [26, 26], [6, 26]], '#dde5ea'],
    ]);
    poly(c, [[8 * s, -22 * s], [34 * s, -14 * s], [8 * s, -8 * s]], PAL.gold);
    c.fillStyle = PAL.ink; c.beginPath(); c.arc(2 * s, -18 * s, 3.4 * s, 0, Math.PI * 2); c.fill();
  },
  crab(c, s, t) {
    const snap = Math.sin(t * 3.2) * 6;
    facets(c, 0, 10, s, [
      [[[-52, 22], [52, 22], [30, -26]], '#c94f42'],
      [[[-52, 22], [-30, -26], [30, -26]], '#e0685a'],
      [[[-30, -26], [0, -40], [30, -26]], '#a83e33'],
    ]);
    for (const dir of [-1, 1]) {
      facets(c, dir * 72 * s, (-24 - snap * dir) * s, s, [
        [[[0, 0], [dir * 34, -26], [dir * 8, 22]], '#e0685a'],
        [[[0, 0], [dir * 40, 12], [dir * 8, 22]], '#c94f42'],
      ]);
      c.strokeStyle = '#a83e33'; c.lineWidth = 5 * s;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(dir * 44 * s, (18 + i * 4) * s);
        c.lineTo(dir * (72 + i * 8) * s, (44 + i * 6) * s);
        c.stroke();
      }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(dir * 16 * s, -44 * s, 8 * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.ink; c.beginPath(); c.arc(dir * 16 * s, -44 * s, 3.6 * s, 0, Math.PI * 2); c.fill();
    }
  },
  eel(c, s, t) {
    c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x = -70 + i * 22, y = Math.sin(t * 3 + i * 0.9) * 16;
      c.fillStyle = i % 2 ? '#2a7f8f' : '#3599ab';
      c.beginPath(); c.arc(x * s, y * s, (17 - Math.abs(i - 5) * 1.6) * s, 0, Math.PI * 2); c.fill();
    }
    const hx = 74, hy = Math.sin(t * 3 + 6 * 0.9) * 16;
    poly(c, [[(hx - 4) * s, (hy - 12) * s], [(hx + 30) * s, hy * s], [(hx - 4) * s, (hy + 12) * s]], '#3599ab');
    c.fillStyle = '#ffe08a'; c.beginPath(); c.arc((hx + 6) * s, (hy - 5) * s, 4 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = PAL.ink; c.beginPath(); c.arc((hx + 7) * s, (hy - 5) * s, 2 * s, 0, Math.PI * 2); c.fill();
  },
  squid(c, s, t) {
    const pulse = 1 + Math.sin(t * 2.6) * 0.05;
    facets(c, 0, -10, s * pulse, [
      [[[-36, 34], [36, 34], [0, -78]], '#8a7bd8'],
      [[[0, -78], [36, 34], [10, 34]], '#7563c4'],
      [[[-36, 34], [-10, 34], [0, -78]], '#9d8fe0'],
    ]);
    c.strokeStyle = '#7563c4'; c.lineWidth = 7 * s; c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * 14 * s, 24 * s);
      c.quadraticCurveTo((i * 20 + Math.sin(t * 4 + i) * 10) * s, 58 * s,
                         (i * 26 + Math.sin(t * 4 + i + 1) * 14) * s, 88 * s);
      c.stroke();
    }
    for (const dir of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(dir * 15 * s, 6 * s, 9 * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.ink; c.beginPath(); c.arc(dir * 15 * s, 7 * s, 4.4 * s, 0, Math.PI * 2); c.fill();
    }
  },
  monk(c, s, t) {
    const sway = Math.sin(t * 1.8) * 4;
    facets(c, sway * s, 0, s, [
      [[[-40, 78], [40, 78], [0, -58]], '#3d5a66'],
      [[[0, -58], [40, 78], [8, 78]], '#2e454f'],
      [[[-40, 78], [-8, 78], [0, -58]], '#4a6b78'],
    ]);
    c.fillStyle = '#cfe0d8'; c.beginPath(); c.arc(sway * s, -44 * s, 17 * s, 0, Math.PI * 2); c.fill();
    poly(c, [[(sway - 24) * s, -34 * s], [(sway + 24) * s, -34 * s], [sway * s, -86 * s]], '#2e454f');
    c.fillStyle = '#57c785';
    c.beginPath(); c.arc((sway - 6) * s, -46 * s, 3 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc((sway + 6) * s, -46 * s, 3 * s, 0, Math.PI * 2); c.fill();
    // the ledger he still keeps
    c.save(); c.translate((sway + 30) * s, 22 * s); c.rotate(-0.18);
    c.fillStyle = PAL.paper; rr(c, -20 * s, -26 * s, 40 * s, 52 * s, 3 * s); c.fill();
    c.strokeStyle = '#9a8a66'; c.lineWidth = 2 * s;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-13 * s, (-14 + i * 10) * s); c.lineTo(13 * s, (-14 + i * 10) * s); c.stroke(); }
    c.restore();
  },
  turtle(c, s, t) {
    facets(c, 0, 8, s, [
      [[[-84, 34], [84, 34], [52, -38]], '#4a7d5a'],
      [[[-84, 34], [-52, -38], [52, -38]], '#5d9470'],
      [[[-40, -38], [40, -38], [0, -64]], '#3c6a4c'],
      [[[-84, 34], [-40, -38], [0, 34]], '#548a66'],
      [[[84, 34], [0, 34], [40, -38]], '#548a66'],
    ]);
    c.strokeStyle = '#2f5240'; c.lineWidth = 3 * s;
    c.beginPath(); c.moveTo(-52 * s, -38 * s); c.lineTo(52 * s, -38 * s); c.stroke();
    const hx = 96, hy = -6 + Math.sin(t * 1.4) * 4;
    c.fillStyle = '#7fae8c'; c.beginPath(); c.arc(hx * s, hy * s, 19 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = PAL.ink; c.beginPath(); c.arc((hx + 7) * s, (hy - 5) * s, 3.4 * s, 0, Math.PI * 2); c.fill();
    for (const dir of [-1, 1]) {
      facets(c, dir * 62 * s, 44 * s, s, [[[[0, 0], [dir * 40, 16], [dir * 6, 24]], '#7fae8c']]);
    }
    // a tiny lighthouse folded onto the shell
    facets(c, -18 * s, -86 * s, s, [
      [[[-11, 26], [11, 26], [7, -22]], '#e8dcc0'],
      [[[7, -22], [11, 26], [0, 26]], '#c94f42'],
    ]);
    const lg = c.createRadialGradient(-18 * s, -116 * s, 2, -18 * s, -116 * s, 52 * s);
    lg.addColorStop(0, 'rgba(242,182,79,0.9)'); lg.addColorStop(1, 'rgba(242,182,79,0)');
    c.fillStyle = lg; c.fillRect(-74 * s, -172 * s, 112 * s, 112 * s);
    c.fillStyle = PAL.gold; c.beginPath(); c.arc(-18 * s, -116 * s, 7 * s, 0, Math.PI * 2); c.fill();
  },
  kraken(c, s, t) {
    CREATURES.squid(c, s * 1.5, t);
    c.strokeStyle = '#5d4da8'; c.lineWidth = 13 * s; c.lineCap = 'round';
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(dir * 46 * s, 40 * s);
      c.quadraticCurveTo(dir * 130 * s, (10 + Math.sin(t * 2.2 + dir) * 22) * s,
                         dir * 118 * s, (-72 + Math.cos(t * 2.6 + dir) * 18) * s);
      c.stroke();
    }
  },
  admiral(c, s, t) {
    const sway = Math.sin(t * 1.5) * 3;
    facets(c, sway * s, 0, s, [
      [[[-44, 84], [44, 84], [0, -52]], '#233246'],
      [[[0, -52], [44, 84], [10, 84]], '#182635'],
    ]);
    c.fillStyle = '#e9e2d0'; c.beginPath(); c.arc(sway * s, -40 * s, 18 * s, 0, Math.PI * 2); c.fill();
    // bicorne hat
    facets(c, sway * s, -62 * s, s, [
      [[[-46, 8], [46, 8], [0, -26]], '#141f2c'],
      [[[0, -26], [46, 8], [10, 8]], '#0e1620'],
    ]);
    c.fillStyle = PAL.gold; c.beginPath(); c.arc(sway * s, -66 * s, 6 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8fd8ff';
    c.beginPath(); c.arc((sway - 6) * s, -42 * s, 3.2 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc((sway + 6) * s, -42 * s, 3.2 * s, 0, Math.PI * 2); c.fill();
    // sabre
    c.save(); c.translate((sway + 46) * s, 6 * s); c.rotate(-0.7 + Math.sin(t * 2) * 0.08);
    c.fillStyle = '#d7dee6'; poly(c, [[0, 0], [86 * s, -7 * s], [92 * s, 0], [0, 7 * s]], '#d7dee6');
    c.fillStyle = PAL.gold; rr(c, -8 * s, -5 * s, 10 * s, 18 * s, 3 * s); c.fill();
    c.restore();
    // epaulettes
    for (const dir of [-1, 1]) {
      c.fillStyle = PAL.gold;
      c.beginPath(); c.ellipse((sway + dir * 34) * s, -30 * s, 15 * s, 8 * s, dir * 0.4, 0, Math.PI * 2); c.fill();
    }
  },
  leviathan(c, s, t) {
    // A whale folded from the first page of the world.
    const sway = Math.sin(t * 1.1) * 6;
    facets(c, sway * s, 0, s, [
      [[[-190, 30], [150, -70], [190, 40]], '#e8eef2'],
      [[[-190, 30], [-60, 96], [190, 40]], '#c9d6de'],
      [[[150, -70], [190, 40], [60, 84]], '#dbe6ec'],
      [[[-190, 30], [-60, 96], [-120, 10]], '#b7c9d4'],
    ]);
    // tail fluke, rooted into the body's rear point
    const tw = Math.sin(t * 1.7) * 12;
    facets(c, (sway - 168) * s, (18 + tw) * s, s, [
      [[[24, 12], [-78, -52], [-44, 8]], '#dbe6ec'],
      [[[24, 12], [-44, 8], [-70, 66]], '#c9d6de'],
      [[[24, 12], [-20, -18], [-44, 8]], '#e8eef2'],
    ]);
    // dorsal fold + fin
    facets(c, 0, 0, s, [
      [[[10, -52], [70, -128], [96, -44]], '#dbe6ec'],
      [[[40, 66], [96, 128], [118, 52]], '#b7c9d4'],
    ]);
    // the eye: a gold seal stamped in wax
    c.fillStyle = PAL.gold; c.beginPath(); c.arc((sway + 128) * s, -6 * s, 17 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7a2d1e'; c.beginPath(); c.arc((sway + 128) * s, -6 * s, 8 * s, 0, Math.PI * 2); c.fill();
    // mouth crease with paper teeth
    c.strokeStyle = '#7d97a6'; c.lineWidth = 4 * s;
    c.beginPath(); c.moveTo((sway + 66) * s, 52 * s); c.quadraticCurveTo((sway + 140) * s, 66 * s, (sway + 188) * s, 38 * s); c.stroke();
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const tx = sway + 96 + i * 15, ty = 58 - i * 2.4;
      poly(c, [[tx * s, ty * s], [(tx + 9) * s, ty * s], [(tx + 4) * s, (ty + 16) * s]], '#ffffff');
    }
    // barnacle pages stuck to its flank
    for (const [bx, by, br] of [[-40, 6, 0.4], [16, 30, -0.3], [-96, 34, 0.9]]) {
      c.save(); c.translate((sway + bx) * s, by * s); c.rotate(br);
      c.fillStyle = 'rgba(244,234,210,0.9)'; rr(c, -13 * s, -17 * s, 26 * s, 34 * s, 2 * s); c.fill();
      c.restore();
    }
  },
};

export function drawCreature(c, kind, x, y, s, t, hurt = 0, flash = 0) {
  c.save();
  c.translate(x, y + Math.sin(t * 1.5 + x * 0.01) * 5);
  if (hurt > 0) c.translate((Math.random() - 0.5) * 10 * hurt, (Math.random() - 0.5) * 6 * hurt);
  // shadow on the water
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.ellipse(0, 86 * s, 92 * s, 15 * s, 0, 0, Math.PI * 2); c.fill();
  (CREATURES[kind] || CREATURES.gull)(c, s, t);
  if (flash > 0) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = `rgba(255,90,70,${0.45 * flash})`;
    c.fillRect(-260 * s, -220 * s, 520 * s, 420 * s);
    c.globalCompositeOperation = 'source-over';
  }
  c.restore();
}

// Small glyph icons drawn with paths — one per card/relic/intent.
export function drawIcon(c, icon, x, y, s, color = PAL.ink) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 2.4;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const P = (pts, fill = true) => {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); if (fill) c.fill(); else c.stroke();
  };
  switch (icon) {
    case 'blade': P([[-3, 12], [10, -12], [12, -4], [2, 12]]); c.beginPath(); c.moveTo(-8, 8); c.lineTo(2, 14); c.stroke(); break;
    case 'shield': P([[0, -13], [11, -8], [11, 2], [0, 14], [-11, 2], [-11, -8]]); break;
    case 'dart': P([[12, -10], [-10, 2], [-2, 3], [0, 11]]); break;
    case 'crane': case 'swan': case 'cranes':
      P([[-13, 6], [2, -2], [13, -12], [6, 2], [12, 8], [-2, 8]]); break;
    case 'sail': P([[0, -14], [0, 12], [12, 12]]); P([[0, -9], [-10, 12], [0, 12]]); break;
    case 'drop': c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(10, 0, 8, 6);
      c.quadraticCurveTo(6, 13, 0, 13); c.quadraticCurveTo(-6, 13, -8, 6);
      c.quadraticCurveTo(-10, 0, 0, -14); c.fill(); break;
    case 'wind': for (const dy of [-7, 0, 7]) { c.beginPath(); c.moveTo(-12, dy);
      c.quadraticCurveTo(4, dy - 5, 11, dy); c.quadraticCurveTo(14, dy + 5, 8, dy + 6); c.stroke(); } break;
    case 'wave': case 'tide': c.beginPath(); c.moveTo(-14, 6);
      c.quadraticCurveTo(-7, -10, 0, 2); c.quadraticCurveTo(7, -12, 14, 4);
      c.lineTo(14, 12); c.lineTo(-14, 12); c.closePath(); c.fill(); break;
    case 'hull': P([[-14, -4], [14, -4], [8, 11], [-8, 11]]); c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -14); c.stroke(); break;
    case 'pen': P([[8, -13], [13, -8], [-4, 9], [-11, 12], [-8, 5]]); break;
    case 'book': rr(c, -10, -13, 20, 26, 2); c.stroke();
      c.beginPath(); c.moveTo(0, -13); c.lineTo(0, 13); c.stroke(); break;
    case 'armor': P([[-11, -8], [0, -14], [11, -8], [9, 10], [0, 14], [-9, 10]]); break;
    case 'edge': P([[-12, 12], [12, -12], [12, -2], [-2, 12]]); break;
    case 'anchor': c.beginPath(); c.arc(0, -9, 4.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 12); c.moveTo(-8, -1); c.lineTo(8, -1);
      c.moveTo(-12, 4); c.quadraticCurveTo(-12, 13, 0, 13); c.quadraticCurveTo(12, 13, 12, 4); c.stroke(); break;
    case 'lantern': rr(c, -8, -9, 16, 20, 3); c.stroke();
      c.beginPath(); c.arc(0, 1, 4.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(-4, -9); c.quadraticCurveTo(0, -16, 4, -9); c.stroke(); break;
    case 'jelly': c.beginPath(); c.arc(0, -2, 11, Math.PI, 0); c.closePath(); c.fill();
      for (const dx of [-7, 0, 7]) { c.beginPath(); c.moveTo(dx, 0);
        c.quadraticCurveTo(dx + 4, 7, dx, 13); c.stroke(); } break;
    case 'whale': P([[-14, 2], [-4, -8], [10, -8], [14, 0], [6, 9], [-8, 9]]);
      P([[-14, 2], [-20, -6], [-18, 6]]); break;
    case 'vortex': for (let r = 12; r > 2; r -= 4) { c.beginPath();
      c.arc(0, 0, r, r * 0.4, r * 0.4 + 4.2); c.stroke(); } break;
    case 'phoenix': P([[0, -14], [5, -2], [14, -8], [8, 4], [12, 12], [0, 7], [-12, 12], [-8, 4], [-14, -8], [-5, -2]]); break;
    case 'unsink': P([[-13, 4], [13, 4], [8, 13], [-8, 13]]);
      c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -12); c.moveTo(-7, -5); c.lineTo(7, -5); c.stroke(); break;
    case 'soggy': rr(c, -9, -13, 18, 26, 2); c.stroke();
      c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(0, 1, 9, 6); c.stroke(); break;
    case 'compass': c.beginPath(); c.arc(0, 0, 12, 0, Math.PI * 2); c.stroke();
      P([[0, -10], [3.5, 0], [0, 10], [-3.5, 0]]); break;
    case 'bottle': rr(c, -6, -4, 12, 17, 4); c.stroke();
      c.beginPath(); c.moveTo(-3, -4); c.lineTo(-3, -12); c.lineTo(3, -12); c.lineTo(3, -4); c.stroke(); break;
    case 'pearl': c.beginPath(); c.arc(0, 2, 9, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(-3, -1, 2.6, 0, Math.PI * 2); c.fill(); break;
    case 'net': for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(i * 8 - 6, -12); c.lineTo(i * 8 + 6, 12); c.stroke();
      c.beginPath(); c.moveTo(i * 8 + 6, -12); c.lineTo(i * 8 - 6, 12); c.stroke(); } break;
    case 'coin': c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.stroke();
      c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('G', 0, 1); break;
    case 'heart': c.beginPath(); c.moveTo(0, 12);
      c.bezierCurveTo(-16, 0, -11, -13, 0, -6);
      c.bezierCurveTo(11, -13, 16, 0, 0, 12); c.fill(); break;
    case 'bell': P([[-9, 8], [-6, -6], [0, -12], [6, -6], [9, 8]]);
      c.beginPath(); c.arc(0, 12, 3, 0, Math.PI * 2); c.fill(); break;
    case 'sword': P([[2, -14], [6, -10], [-6, 8], [-10, 4]]); break;
    case 'buff': c.beginPath(); c.moveTo(0, -13); c.lineTo(9, -2); c.lineTo(4, -2);
      c.lineTo(4, 12); c.lineTo(-4, 12); c.lineTo(-4, -2); c.lineTo(-9, -2); c.closePath(); c.fill(); break;
    case 'debuff': c.beginPath(); c.moveTo(0, 13); c.lineTo(9, 2); c.lineTo(4, 2);
      c.lineTo(4, -12); c.lineTo(-4, -12); c.lineTo(-4, 2); c.lineTo(-9, 2); c.closePath(); c.fill(); break;
    case 'camp': P([[0, -13], [7, 2], [3, 2], [9, 12], [-9, 12], [-3, 2], [-7, 2]]); break;
    case 'shop': rr(c, -11, -3, 22, 15, 2); c.stroke();
      c.beginPath(); c.arc(0, -3, 7, Math.PI, 0); c.stroke(); break;
    case 'skull': c.beginPath(); c.arc(0, -3, 10, 0, Math.PI * 2); c.fill();
      rr(c, -6, 4, 12, 8, 2); c.fill(); break;
    case 'question': c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center';
      c.textBaseline = 'middle'; c.fillText('?', 0, 1); break;
    case 'crown': P([[-13, 9], [-13, -6], [-6, 1], [0, -12], [6, 1], [13, -6], [13, 9]]); break;
    default: c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

const RARITY_COL = { starter: '#9db8c0', common: '#7fb3c8', uncommon: '#2ec4a6', rare: '#f2b64f', status: '#8a7bd8' };
const TYPE_COL = { attack: '#c94f42', skill: '#14657e', power: '#7a5fa8' };

// One card, drawn centred at (x, y) with width w. Returns nothing;
// hit-testing lives in main.js using the same geometry.
export function drawCard(c, card, def, x, y, w, { hover = false, playable = true, selected = false, dim = false } = {}) {
  const h = w * 1.42;
  c.save();
  c.translate(x, y);
  if (selected) { c.shadowColor = PAL.gold; c.shadowBlur = 26; }
  else if (hover && playable) { c.shadowColor = 'rgba(46,196,166,0.8)'; c.shadowBlur = 20; }
  else { c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 10; c.shadowOffsetY = 5; }
  // body: parchment with a folded corner
  rr(c, -w / 2, -h / 2, w, h, 12);
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#fdf6e0'); g.addColorStop(1, '#ecdcb4');
  c.fillStyle = g; c.fill();
  c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.lineWidth = selected ? 4 : 2.5;
  c.strokeStyle = selected ? PAL.gold : RARITY_COL[def.rarity] || '#999';
  rr(c, -w / 2, -h / 2, w, h, 12); c.stroke();
  poly(c, [[w / 2 - 22, -h / 2], [w / 2, -h / 2 + 22], [w / 2 - 22, -h / 2 + 22]], 'rgba(180,155,105,0.55)');

  // art window
  const aw = w - 22, ah = h * 0.34;
  rr(c, -aw / 2, -h / 2 + 30, aw, ah, 8);
  const ag = c.createLinearGradient(0, -h / 2 + 30, 0, -h / 2 + 30 + ah);
  ag.addColorStop(0, '#16607a'); ag.addColorStop(1, '#0a3444');
  c.fillStyle = ag; c.fill();
  c.save();
  rr(c, -aw / 2, -h / 2 + 30, aw, ah, 8); c.clip();
  c.fillStyle = 'rgba(207,232,228,0.5)';
  c.beginPath();
  for (let px = -aw / 2; px <= aw / 2; px += 8) {
    const py = -h / 2 + 30 + ah - 12 + Math.sin(px * 0.09) * 4;
    px === -aw / 2 ? c.moveTo(px, py) : c.lineTo(px, py);
  }
  c.lineTo(aw / 2, -h / 2 + 30 + ah); c.lineTo(-aw / 2, -h / 2 + 30 + ah); c.closePath(); c.fill();
  drawIcon(c, def.icon, 0, -h / 2 + 30 + ah / 2 - 4, w / 62, '#f4ead2');
  c.restore();

  // name banner
  c.fillStyle = PAL.ink;
  c.font = `bold ${Math.max(13, w * 0.105)}px Georgia, serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const name = def.name + (card.up ? '+' : '');
  c.fillText(name, 4, -h / 2 + 16, w - 44);

  // type ribbon
  const ty = -h / 2 + 36 + ah;
  c.fillStyle = TYPE_COL[def.type] || '#555';
  rr(c, -34, ty, 68, 17, 8); c.fill();
  c.fillStyle = '#fff';
  c.font = `bold 10.5px Verdana, sans-serif`;
  c.fillText(def.type.toUpperCase(), 0, ty + 9);

  // rules text
  c.fillStyle = '#33424a';
  c.font = `${Math.max(11.5, w * 0.088)}px Georgia, serif`;
  const text = card.up ? def.up : def.text;
  wrapText(c, text, 0, ty + 32, w - 26, Math.max(15, w * 0.115));

  // cost orb (Ink)
  const cx = -w / 2 + 3, cy = -h / 2 + 3;
  const og = c.createRadialGradient(cx - 5, cy - 6, 3, cx, cy, 21);
  og.addColorStop(0, playable ? '#7fe3c8' : '#9db8c0');
  og.addColorStop(1, playable ? '#12836a' : '#5d737c');
  c.fillStyle = og;
  c.beginPath(); c.arc(cx, cy, 19, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2.5; c.strokeStyle = '#0b2e3a'; c.stroke();
  c.fillStyle = '#fff';
  c.font = 'bold 21px Georgia, serif';
  c.fillText(String(def.cost), cx, cy + 1);

  if (dim || !playable) {
    rr(c, -w / 2, -h / 2, w, h, 12);
    c.fillStyle = dim ? 'rgba(6,34,43,0.55)' : 'rgba(6,34,43,0.38)';
    c.fill();
  }
  c.restore();
}

export function wrapText(c, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (c.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => c.fillText(l, x, y + i * lineH));
  return lines.length;
}
