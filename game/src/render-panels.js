// render-panels.js — everything around the board: turn-order bar, unit card,
// itemised damage forecast, action buttons, battle log, legend, title & end screens.
import { classDef, PLAYER_CLASSES } from './units.js';
import { TERRAIN, terrainAt } from './maps.js';
import { initiativeOrder } from './enemy-ai.js';
import { drawUnitSilhouette } from './render-board.js';
import { isMuted } from './audio.js';

export const PANEL = { x: 844, w: 420 };
const INK = '#eaf4fb', DIM = '#9fc3d8', GOLD = '#ffd166';

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,32,48,0.94)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(127,224,195,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 22);
  }
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = '#082233'; ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = GOLD; ctx.font = 'bold 25px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('⚑ GLASSREEF BANNER', 16, 30);
  ctx.fillStyle = INK; ctx.font = 'bold 15px system-ui';
  ctx.fillText(state.map.title, 16, 53);
  ctx.fillStyle = state.phase === 'player' ? '#7fe0c3' : '#ff9e9e';
  ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'right';
  const phaseText = state.phase === 'player' ? 'YOUR TURN' : state.phase === 'enemy' ? 'ENEMY TURN' : '';
  ctx.fillText(`Turn ${state.turn} · ${phaseText}`, 1264, 28);
  ctx.fillStyle = DIM; ctx.font = '13px system-ui';
  ctx.fillText(`Foes left ${state.units.filter(u => u.side === 'E' && !u.dead).length}` +
    ` · Sound ${isMuted() ? 'off (M)' : 'on (M)'} · Seed ${state.seed}`, 1264, 50);
  drawTurnOrder(ctx, state);
}

// Initiative chips: fastest first, spent units dimmed, acting side ringed.
export function drawTurnOrder(ctx, state) {
  const order = initiativeOrder(state.units);
  const chipW = 34, total = order.length * (chipW + 4);
  let x = 640 - total / 2;
  ctx.fillStyle = DIM; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('TURN ORDER ▸', 640, 15);
  for (const u of order) {
    const d = classDef(u.cls);
    const spent = u.side === 'P' ? (u.moved && u.acted) : state.phase === 'player';
    ctx.save();
    if (spent && u.side === 'P') ctx.globalAlpha = 0.4;
    ctx.fillStyle = u.side === 'P' ? 'rgba(53,196,255,0.22)' : 'rgba(255,90,90,0.22)';
    ctx.beginPath(); ctx.roundRect(x, 19, chipW, 40, 7); ctx.fill();
    ctx.strokeStyle = state.actingUnit === u ? '#ffe45e' : (u.side === 'P' ? '#35c4ff' : '#ff5a5a');
    ctx.lineWidth = state.actingUnit === u ? 3 : 1.4; ctx.stroke();
    ctx.fillStyle = d.color; ctx.font = 'bold 13px system-ui';
    ctx.fillText(u.name.slice(0, 4), x + chipW / 2, 37);
    ctx.fillStyle = INK; ctx.font = '10px system-ui';
    ctx.fillText(`${u.hp}hp`, x + chipW / 2, 52);
    ctx.restore();
    x += chipW + 4;
  }
}

export function drawUnitCard(ctx, state, y) {
  const u = state.inspected || state.selected;
  panelBox(ctx, PANEL.x, y, PANEL.w, 148, u ? 'UNIT' : 'UNIT — click a unit');
  if (!u) {
    ctx.fillStyle = DIM; ctx.font = '15px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('Blue ring = your squad. Red ring = raiders.', PANEL.x + 14, y + 52);
    ctx.fillText('Select a hero: blue = move, red = attack range,', PANEL.x + 14, y + 76);
    ctx.fillText('gold = ability targets. Hover a foe for forecast.', PANEL.x + 14, y + 100);
    ctx.fillText(state.map.objective, PANEL.x + 14, y + 128);
    return;
  }
  const d = classDef(u.cls);
  drawUnitSilhouette(ctx, u, PANEL.x + 52, y + 84, 1.5, 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.font = 'bold 21px system-ui';
  ctx.fillText(`${u.name} — ${d.name}`, PANEL.x + 104, y + 48);
  ctx.fillStyle = DIM; ctx.font = '14px system-ui';
  ctx.fillText(`${d.weapon} · ${u.side === 'P' ? 'Glassreef squad' : 'Reef raider'}`, PANEL.x + 104, y + 70);
  ctx.fillStyle = INK; ctx.font = 'bold 15px system-ui';
  ctx.fillText(`HP ${u.hp}/${u.maxHp}   Move ${d.move}   ATK ${d.atk}   DEF ${d.def}`, PANEL.x + 104, y + 94);
  ctx.fillText(`Hit ${d.hit}%   Crit ${d.crit}%   Range ${d.range[0]}–${d.range[1]}   Speed ${d.speed}`, PANEL.x + 104, y + 116);
  const t = TERRAIN[terrainAt(state.map, u.x, u.y)];
  ctx.fillStyle = GOLD; ctx.font = '13.5px system-ui';
  const status = [u.marked > 0 && '◎ MARKED', u.shielded > 0 && '⛨ GUARDED', u.overwatch && '◉ OVERWATCH']
    .filter(Boolean).join('  ');
  ctx.fillText(`On ${t.name}. ${status}`, PANEL.x + 14, y + 140);
  if (d.ability) {
    ctx.fillStyle = '#7fe0c3'; ctx.font = 'bold 13.5px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(`${d.ability.name}${u.cooldown > 0 ? ` (cd ${u.cooldown})` : ' ready'}`, PANEL.x + PANEL.w - 14, y + 140);
  }
}

export function drawForecast(ctx, state, y) {
  panelBox(ctx, PANEL.x, y, PANEL.w, 196, '⚔ DAMAGE FORECAST — before you commit');
  ctx.textAlign = 'left';
  const fc = state.forecast;
  if (!fc) {
    ctx.fillStyle = DIM; ctx.font = '15px system-ui';
    const lines = state.previewLines && state.previewLines.length ? state.previewLines : [
      'Hover or select a target to preview the trade:',
      'hit chance, damage, crit, counter-attack, and',
      'every terrain / Mark / Guard modifier itemised.',
      '',
      'Combos: Prism Mark → pierce cover · Banner',
      'Shove → vent or deep water · Glass Guard →',
      'Overwatch · Riptide Swap → rescue + heal.',
    ];
    lines.slice(0, 7).forEach((l, i) => ctx.fillText(l, PANEL.x + 14, y + 52 + i * 21));
    return;
  }
  const { attacker, defender, f } = fc;
  ctx.fillStyle = INK; ctx.font = 'bold 17px system-ui';
  ctx.fillText(`${attacker.name} → ${defender.name}`, PANEL.x + 14, y + 50);
  ctx.fillStyle = f.hit >= 80 ? '#57e389' : f.hit >= 55 ? GOLD : '#ff9e9e';
  ctx.font = 'bold 30px system-ui';
  ctx.fillText(`${f.hit}% hit`, PANEL.x + 14, y + 86);
  ctx.fillStyle = INK; ctx.font = 'bold 21px system-ui';
  ctx.fillText(`${f.dmg} dmg${f.kills ? '  ☠ LETHAL' : ''}`, PANEL.x + 170, y + 86);
  ctx.fillStyle = DIM; ctx.font = '15px system-ui';
  ctx.fillText(`crit ${f.crit}% (×1.6) · foe HP ${defender.hp} → ${Math.max(0, defender.hp - f.dmg)}`, PANEL.x + 14, y + 112);
  if (f.counter) {
    ctx.fillStyle = '#ff9e9e'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(`Counter: ${f.counter.hit}% for ${f.counter.dmg} dmg back at ${attacker.name}`, PANEL.x + 14, y + 136);
  } else {
    ctx.fillStyle = '#7fe0c3'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('No counter — out of their range. Safe shot.', PANEL.x + 14, y + 136);
  }
  ctx.fillStyle = GOLD; ctx.font = '13.5px system-ui';
  const mods = f.mods.length ? f.mods : ['No modifiers — clean shot on open sand'];
  mods.slice(0, 2).forEach((m, i) => ctx.fillText('· ' + m, PANEL.x + 14, y + 160 + i * 19));
}

export function drawActionButtons(ctx, state, y) {
  const u = state.selected;
  const d = u ? classDef(u.cls) : null;
  const defs = [
    { id: 'attack', label: '⚔ Attack (A)', enabled: !!u && !u.acted && state.phase === 'player' },
    { id: 'ability', label: d?.ability ? `✦ ${d.ability.name} (Q)` : '✦ Ability (Q)',
      enabled: !!u && !u.acted && u.cooldown === 0 && state.phase === 'player' },
    { id: 'wait', label: '⏳ Wait (W)', enabled: !!u && state.phase === 'player' },
    { id: 'endturn', label: '▶ End Turn (Space)', enabled: state.phase === 'player' },
  ];
  const bw = (PANEL.w - 12) / 2;
  defs.forEach((b, i) => {
    const bx = PANEL.x + (i % 2) * (bw + 12), by = y + Math.floor(i / 2) * 48;
    ctx.fillStyle = b.enabled ? (state.mode === b.id ? '#7a5b12' : '#14425e') : 'rgba(20,40,55,0.6)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 42, 9); ctx.fill();
    ctx.strokeStyle = b.enabled ? GOLD : 'rgba(159,195,216,0.3)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = b.enabled ? INK : DIM; ctx.font = 'bold 15.5px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + bw / 2, by + 27);
    state.buttons.push({ ...b, x: bx, y: by, w: bw, h: 42 });
  });
}

export function drawBattleLog(ctx, state, y) {
  panelBox(ctx, PANEL.x, y, PANEL.w, 118, 'BATTLE LOG — why every shot landed or missed');
  ctx.font = '13px system-ui'; ctx.textAlign = 'left';
  const lines = state.log.slice(-5);
  lines.forEach((l, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    ctx.fillText(l.length > 56 ? l.slice(0, 55) + '…' : l, PANEL.x + 14, y + 48 + i * 17);
  });
}

export function drawTerrainLegend(ctx, state) {
  const y = 662;
  ctx.fillStyle = 'rgba(10,32,48,0.94)';
  ctx.beginPath(); ctx.roundRect(10, y, 818, 50, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(127,224,195,0.45)'; ctx.stroke();
  const items = [
    ['#3f7d5a', 'Kelp cover −20 hit'], ['#bfe3ea', '▲ High glass +10 hit +1 rng'],
    ['#1d6f8e', 'Deep water'], ['#a97c50', 'Bridge exposed'], ['#cfe8d8', '✚ Shrine heals'],
    ['#c25a2a', '♨ Vent hazard'], ['#6b7a8d', 'Wall blocks sight'],
  ];
  ctx.textAlign = 'left'; ctx.font = 'bold 12.5px system-ui';
  let x = 22;
  ctx.fillStyle = GOLD; ctx.fillText('TERRAIN', x, y + 20); x += 62;
  for (const [c, label] of items) {
    ctx.fillStyle = c; ctx.fillRect(x, y + 9, 14, 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.strokeRect(x, y + 9, 14, 14);
    ctx.fillStyle = INK; ctx.fillText(label, x + 19, y + 21);
    x += 19 + ctx.measureText(label).width + 14;
  }
  ctx.fillStyle = DIM; ctx.font = '12.5px system-ui';
  ctx.fillText(state.hoverTerrain || 'Click hero → blue move · red attack · gold ability · Esc cancel · T enemy threat · H help',
    22, y + 41);
}

export function drawRightPanel(ctx, state) {
  state.buttons = [];
  drawUnitCard(ctx, state, 72);
  drawForecast(ctx, state, 228);
  drawActionButtons(ctx, state, 432);
  drawBattleLog(ctx, state, 534);
}

export function drawTitleScreen(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#0a3550'); g.addColorStop(0.6, '#0d5a72'); g.addColorStop(1, '#0a2e42');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // glass shards backdrop
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % 1280, h = 60 + (i * 97) % 190;
    ctx.fillStyle = `rgba(160,230,240,${0.05 + (i % 4) * 0.03})`;
    ctx.beginPath(); ctx.moveTo(x, 720); ctx.lineTo(x + 26, 720 - h); ctx.lineTo(x + 54, 720);
    ctx.closePath(); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('⚑ GLASSREEF BANNER', 640, 96);
  ctx.fillStyle = INK; ctx.font = '19px system-ui';
  ctx.fillText('Turn-based tactics on a drowned glass reef — cover, height, vents and combos decide every fight.', 640, 130);

  state.buttons = [];
  const missions = [...state.campaignTitles, 'Skirmish — Uncharted Reef (seeded)'];
  missions.forEach((title, i) => {
    const bx = 90, by = 168 + i * 92, bw = 560, bh = 78;
    ctx.fillStyle = 'rgba(8,34,51,0.92)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = 'bold 21px system-ui';
    ctx.fillText(title, bx + 20, by + 34);
    ctx.fillStyle = DIM; ctx.font = '14.5px system-ui';
    ctx.fillText(state.campaignBriefs[i], bx + 20, by + 60);
    state.buttons.push({ id: 'mission' + i, x: bx, y: by, w: bw, h: bh, enabled: true });
  });

  // squad roster with silhouettes
  panelBox(ctx, 690, 168, 500, 356, 'YOUR SQUAD — 6 classes, abilities that combine');
  Object.entries(PLAYER_CLASSES).forEach(([cls, d], i) => {
    const y = 216 + i * 52;
    drawUnitSilhouette(ctx, { cls, side: 'P', id: i + 1, flash: 0 }, 736, y + 8, 0.85, time);
    ctx.textAlign = 'left'; ctx.fillStyle = d.color; ctx.font = 'bold 16px system-ui';
    ctx.fillText(`${d.name} · ${d.weapon}`, 776, y);
    ctx.fillStyle = DIM; ctx.font = '12.5px system-ui';
    const short = { shove: 'push foes into vents / deep water', mark: '+25 hit, pierces cover',
      swap: 'swap with ally, heal both', ignite: 'detonate an ember vent',
      guard: '+6 DEF ally + Overwatch', dash: 'move again, cross shallows' }[d.ability.id];
    ctx.fillText(`Move ${d.move} · Range ${d.range[0]}–${d.range[1]} · ✦ ${d.ability.name}: ${short}`, 776, y + 19);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = '15.5px system-ui';
  ctx.fillText('Click a mission to deploy. Mouse + keyboard: A attack · Q ability · W wait · Space end turn · T threat · M mute', 640, 580);
  ctx.fillStyle = DIM; ctx.font = '14px system-ui';
  ctx.fillText('Every attack shows an itemised forecast first — hit %, damage, counter, and exactly why a shot missed.', 640, 608);
  ctx.fillText('Mark → pierce cover · Shove → vent / deep water · Guard → Overwatch · Swap → rescue · Ignite the vents.', 640, 634);
}

export function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(5,18,28,0.72)'; ctx.fillRect(0, 0, 1280, 720);
  panelBox(ctx, 340, 150, 600, 400, null);
  ctx.textAlign = 'center';
  const win = state.screen === 'victory';
  ctx.fillStyle = win ? GOLD : '#ff9e9e'; ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(win ? '⚑ VICTORY' : 'THE BANNER FALLS', 640, 240);
  ctx.fillStyle = INK; ctx.font = '18px system-ui';
  ctx.fillText(state.map.title, 640, 282);
  ctx.font = '16.5px system-ui'; ctx.fillStyle = DIM;
  const s = state.stats;
  const lines = [
    `Turns taken: ${state.turn}    Raiders defeated: ${s.kills}    Heroes fallen: ${s.losses}`,
    `Damage dealt: ${s.damageDealt}    Shots hit: ${s.shotsHit}/${s.shotsFired}` +
      (s.shotsFired ? ` (${Math.round(100 * s.shotsHit / s.shotsFired)}%)` : ''),
    `Combos landed (mark / shove / vent / overwatch): ${s.combos}`,
    win ? 'The reef is quiet — for one more tide.' : 'The kelp keeps what it catches. Try new ground.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 640, 330 + i * 32));
  state.buttons = [];
  const defs = win && state.missionIndex < 2
    ? [{ id: 'next', label: '▶ Next Mission' }, { id: 'menu', label: 'Campaign Map' }]
    : [{ id: 'retry', label: '↻ Fight Again' }, { id: 'menu', label: 'Campaign Map' }];
  defs.forEach((b, i) => {
    const bx = 440 + i * 220, by = 478;
    ctx.fillStyle = '#14425e'; ctx.beginPath(); ctx.roundRect(bx, by, 200, 48, 10); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = 'bold 17px system-ui';
    ctx.fillText(b.label, bx + 100, by + 31);
    state.buttons.push({ ...b, x: bx, y: by, w: 200, h: 48, enabled: true });
  });
}
