// render-board.js — draws the reef: terrain, overlays, paths and unit silhouettes.
// Overlays are translucent tints with bright rims, so the board always shows through.
import { terrainAt } from './maps.js';
import { classDef } from './units.js';
import { key } from './pathfinding.js';

export const BOARD = { x: 16, y: 72, tile: 58, cols: 14, rows: 10 };
export const tileCenter = (x, y) => ({
  cx: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  cy: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});

function hash(x, y, n = 0) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const TILE_FILL = {
  '.': ['#e8d9ae', '#dfcd9c'], 'f': ['#3f7d5a', '#356b4d'], '^': ['#bfe3ea', '#a5d2de'],
  '~': ['#1d6f8e', '#185f7c'], '=': ['#a97c50', '#96693f'], 's': ['#cfe8d8', '#b9dcc6'],
  'v': ['#5a4638', '#4c3a2f'], '#': ['#6b7a8d', '#5b687a'],
};

export function drawTerrainTile(ctx, map, x, y, time) {
  const { tile } = BOARD;
  const px = BOARD.x + x * tile, py = BOARD.y + y * tile;
  const ch = terrainAt(map, x, y);
  const [c1, c2] = TILE_FILL[ch];
  ctx.fillStyle = (x + y) % 2 ? c1 : c2;
  ctx.fillRect(px, py, tile, tile);
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, tile, tile); ctx.clip();

  if (ch === '.') { // glass-sand sparkle
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 6 + hash(x, y, i) * 46, py + 6 + hash(y, x, i) * 46, 2, 2);
  } else if (ch === 'f') { // kelp fronds
    for (let i = 0; i < 5; i++) {
      const fx = px + 8 + hash(x, y, i) * 42, sway = Math.sin(time / 700 + i + x) * 3;
      ctx.strokeStyle = i % 2 ? '#2c5c40' : '#57a06e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(fx, py + tile - 4);
      ctx.quadraticCurveTo(fx + sway, py + 30, fx + sway * 2, py + 8 + hash(y, x, i) * 14); ctx.stroke();
    }
  } else if (ch === '^') { // high glass shards
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 3; i++) {
      const sx = px + 10 + i * 16, sh = 18 + hash(x, y, i) * 22;
      ctx.beginPath(); ctx.moveTo(sx, py + tile - 6); ctx.lineTo(sx + 6, py + tile - 6 - sh);
      ctx.lineTo(sx + 12, py + tile - 6); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#0f5b73'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('▲', px + tile - 5, py + 16);
  } else if (ch === '~') { // deep water waves
    ctx.strokeStyle = 'rgba(180,235,255,0.65)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let r = 0; r < 3; r++) {
      const wy = py + 14 + r * 16, off = Math.sin(time / 600 + r + x * 1.3) * 4;
      ctx.beginPath();
      for (let wx = 0; wx <= tile; wx += 6) ctx.lineTo(px + wx, wy + Math.sin((wx + off * 4) / 9) * 2.5);
      ctx.stroke();
    }
  } else if (ch === '=') { // driftwood planks
    ctx.strokeStyle = 'rgba(60,38,18,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * 14.5); ctx.lineTo(px + tile, py + i * 14.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,240,210,0.35)'; ctx.fillRect(px + 4, py + 3, tile - 8, 4);
  } else if (ch === 's') { // tide shrine
    ctx.strokeStyle = '#2e8b6e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + tile / 2, py + tile / 2, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2e8b6e'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✚', px + tile / 2, py + tile / 2 + 7);
  } else if (ch === 'v') { // ember vent
    const glow = 0.55 + Math.sin(time / 300 + x * 2 + y) * 0.25;
    const g = ctx.createRadialGradient(px + 29, py + 32, 2, px + 29, py + 32, 26);
    g.addColorStop(0, `rgba(255,190,80,${glow})`); g.addColorStop(0.5, 'rgba(240,90,40,0.55)');
    g.addColorStop(1, 'rgba(120,40,20,0)');
    ctx.fillStyle = g; ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('♨', px + tile / 2, py + 24);
  } else if (ch === '#') { // reef wall
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(px + 6, py + tile); ctx.lineTo(px + 16, py + 12);
    ctx.lineTo(px + 32, py + 26); ctx.lineTo(px + 44, py + 8); ctx.lineTo(px + tile - 4, py + tile);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,45,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(23,42,58,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function tintTile(ctx, x, y, fill, rim) {
  const { tile } = BOARD;
  const px = BOARD.x + x * tile, py = BOARD.y + y * tile;
  ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
  ctx.strokeStyle = rim; ctx.lineWidth = 2.5;
  ctx.strokeRect(px + 2.5, py + 2.5, tile - 5, tile - 5);
}

export function drawOverlays(ctx, state, time) {
  const pulse = 0.5 + Math.sin(time / 280) * 0.14;
  if (state.threat) for (const k of state.threat) {
    const [x, y] = k.split(',').map(Number);
    tintTile(ctx, x, y, 'rgba(255,70,70,0.13)', 'rgba(255,90,90,0.35)');
  }
  if (state.moveRange) for (const k of state.moveRange.keys()) {
    const [x, y] = k.split(',').map(Number);
    tintTile(ctx, x, y, `rgba(64,170,255,${pulse * 0.42})`, 'rgba(120,210,255,0.95)');
  }
  if (state.attackTiles) for (const k of state.attackTiles) {
    const [x, y] = k.split(',').map(Number);
    tintTile(ctx, x, y, `rgba(255,64,64,${pulse * 0.5})`, 'rgba(255,110,110,1)');
  }
  if (state.abilityTiles) for (const k of state.abilityTiles) {
    const [x, y] = k.split(',').map(Number);
    tintTile(ctx, x, y, `rgba(255,209,102,${pulse * 0.5})`, 'rgba(255,209,102,1)');
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([2, 9]); ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (state.hover) {
    const { tile } = BOARD;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(BOARD.x + state.hover.x * tile + 1, BOARD.y + state.hover.y * tile + 1, tile - 2, tile - 2);
  }
}

// Distinct silhouette per class: body + signature weapon/banner, team ring beneath.
export function drawUnitSilhouette(ctx, unit, cx, cy, scale = 1, time = 0) {
  const d = classDef(unit.cls);
  const bob = Math.sin(time / 500 + unit.id * 1.7) * 1.6 * scale;
  cy += bob;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // team ring + shadow
  ctx.fillStyle = 'rgba(10,25,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'P' ? '#35c4ff' : '#ff5a5a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.stroke();
  const body = unit.flash > 0.4 ? '#ffffff' : d.color;
  ctx.fillStyle = body; ctx.strokeStyle = d.trim; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  const shape = d.shape;
  if (shape === 'shield' || shape === 'brute' || shape === 'maul') {
    ctx.beginPath(); ctx.moveTo(-14, 18); ctx.lineTo(-16, -8); ctx.quadraticCurveTo(0, -20, 16, -8);
    ctx.lineTo(14, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (shape === 'wraith' || shape === 'cantor') {
    ctx.beginPath(); ctx.moveTo(-12, 18); ctx.quadraticCurveTo(-16, -14, 0, -20);
    ctx.quadraticCurveTo(16, -14, 12, 18); ctx.lineTo(6, 12); ctx.lineTo(0, 18); ctx.lineTo(-6, 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-10, 18); ctx.lineTo(-8, -6); ctx.quadraticCurveTo(0, -14, 8, -6);
    ctx.lineTo(10, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // head
  ctx.fillStyle = unit.side === 'P' ? '#ffe3c2' : '#d8dee6';
  ctx.beginPath(); ctx.arc(0, -14, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // signature gear
  ctx.strokeStyle = d.trim; ctx.fillStyle = d.trim; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (shape === 'lance' || shape === 'pike') {
    ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(12, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -38); ctx.lineTo(7, -28); ctx.lineTo(17, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = unit.side === 'P' ? '#ffd166' : '#ff8fa3'; // banner pennant
    ctx.beginPath(); ctx.moveTo(12, -30); ctx.lineTo(26, -25); ctx.lineTo(12, -20); ctx.closePath(); ctx.fill();
  } else if (shape === 'bow') {
    ctx.beginPath(); ctx.arc(13, -4, 17, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(13 + Math.cos(-1.25) * 17, -4 + Math.sin(-1.25) * 17);
    ctx.lineTo(13 + Math.cos(1.25) * 17, -4 + Math.sin(1.25) * 17); ctx.stroke();
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(24, -4); ctx.stroke();
  } else if (shape === 'staff' || shape === 'cantor') {
    ctx.beginPath(); ctx.moveTo(-13, 16); ctx.lineTo(-13, -26); ctx.stroke();
    ctx.fillStyle = shape === 'cantor' ? '#c39bff' : '#8ecbff';
    ctx.beginPath(); ctx.arc(-13, -30, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (shape === 'brand') {
    ctx.beginPath(); ctx.moveTo(11, 14); ctx.lineTo(15, -16); ctx.stroke();
    ctx.fillStyle = '#ff7b33';
    ctx.beginPath(); ctx.moveTo(15, -30); ctx.quadraticCurveTo(24, -18, 15, -12);
    ctx.quadraticCurveTo(7, -18, 15, -30); ctx.fill();
  } else if (shape === 'shield') {
    ctx.fillStyle = d.trim;
    ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(22, -8); ctx.lineTo(20, 12);
    ctx.quadraticCurveTo(13, 18, 7, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2ff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('✦', 14, 4);
  } else if (shape === 'knives') {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 10, 2); ctx.lineTo(s * 20, -10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 20, -10); ctx.lineTo(s * 16, -16); ctx.lineTo(s * 24, -14);
      ctx.closePath(); ctx.fill();
    }
  } else if (shape === 'hook') {
    ctx.beginPath(); ctx.moveTo(12, 14); ctx.lineTo(12, -18);
    ctx.quadraticCurveTo(12, -28, 20, -26); ctx.stroke();
  } else if (shape === 'spitter') {
    ctx.fillStyle = '#8fbf4d';
    ctx.beginPath(); ctx.ellipse(10, -6, 9, 12, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (shape === 'maul') {
    ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(17, -20); ctx.stroke();
    ctx.fillRect(8, -30, 19, 11); ctx.strokeRect(8, -30, 19, 11);
  } else if (shape === 'wraith') {
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath(); ctx.moveTo(13, -26); ctx.lineTo(19, -8); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawUnitOnBoard(ctx, unit, state, time) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  const spent = unit.side === 'P' && state.phase === 'player' && unit.moved && unit.acted;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  if (state.selected === unit) {
    const r = 25 + Math.sin(time / 220) * 2.5;
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy + 2, r, 0, Math.PI * 2); ctx.stroke();
  }
  drawUnitSilhouette(ctx, unit, cx, cy - 2, 1, time);
  ctx.restore();
  // HP bar + name
  const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(8,20,32,0.78)'; ctx.fillRect(cx - w / 2 - 1, cy + 22, w + 2, 13);
  ctx.fillStyle = frac > 0.5 ? '#57e389' : frac > 0.25 ? '#ffd166' : '#ff5a5a';
  ctx.fillRect(cx - w / 2, cy + 23, w * frac, 5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`${unit.name} ${unit.hp}`, cx, cy + 34.5);
  // status badges
  let bx = cx - 22;
  const badge = (txt, bg) => {
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, cy - 30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10222f'; ctx.font = 'bold 10px system-ui'; ctx.fillText(txt, bx, cy - 26.5);
    bx += 17;
  };
  if (unit.marked > 0) badge('◎', '#ffd166');
  if (unit.shielded > 0) badge('⛨', '#c9b8ff');
  if (unit.overwatch) badge('◉', '#7fe0c3');
}

export function drawBoard(ctx, state, time) {
  const { x, y, tile, cols, rows } = BOARD;
  ctx.fillStyle = '#0d2b3d';
  ctx.fillRect(x - 6, y - 6, cols * tile + 12, rows * tile + 12);
  for (let ty = 0; ty < rows; ty++)
    for (let tx = 0; tx < cols; tx++) drawTerrainTile(ctx, state.map, tx, ty, time);
  drawOverlays(ctx, state, time);
  const sorted = state.units.filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnitOnBoard(ctx, u, state, time);
  // particles + floating combat text
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = 'bold 21px system-ui';
    ctx.strokeStyle = 'rgba(8,20,32,0.9)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
