// main.js — Glassreef Banner game loop: input, turn flow, abilities, enemy phase,
// animation queue, particles, and deterministic ?shot= staging for screenshots.
import { CAMPAIGN, skirmishMap, TERRAIN, terrainAt } from './maps.js';
import { makeUnit, classDef, unitLabel } from './units.js';
import { computeMoveRange, pathTo, canAttackFrom, threatTiles, unitAt, key, manhattan, hasLineOfSight } from './pathfinding.js';
import { forecastAttack, resolveAttack, hurtUnit, healUnit } from './combat.js';
import { chooseEnemyAction } from './enemy-ai.js';
import { BOARD, drawBoard, tileCenter } from './render-board.js';
import { drawTopBar, drawRightPanel, drawTerrainLegend, drawTitleScreen, drawEndScreen } from './render-panels.js';
import { playSfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const state = {
  screen: 'title', phase: 'player', turn: 1, seed: Number(params.get('seed') || 7),
  map: CAMPAIGN[0], missionIndex: 0, units: [], selected: null, inspected: null,
  mode: null, moveRange: null, attackTiles: null, abilityTiles: null, threat: null,
  forecast: null, previewLines: [], log: [], floaters: [], particles: [], buttons: [],
  hover: null, hoverTerrain: '', pathPreview: null, actingUnit: null, busy: false,
  anim: null, enemyQueue: [], enemyTimer: 0,
  campaignTitles: CAMPAIGN.map(m => m.title),
  campaignBriefs: [...CAMPAIGN.map(m => m.briefing), 'Seeded random reef. Same squad, new shoreline, real danger.'],
  stats: { kills: 0, losses: 0, damageDealt: 0, shotsFired: 0, shotsHit: 0, combos: 0 },
  rng: mulberry32(7),
};

function log(text) { state.log.push(text); if (state.log.length > 40) state.log.shift(); }

function applyEvents(events) {
  for (const e of events) {
    if (e.type === 'log') log(e.text);
    else if (e.type === 'floater') {
      const { cx, cy } = tileCenter(e.unit.x, e.unit.y);
      state.floaters.push({ x: cx, y: cy - 38, text: e.text, color: e.color, life: 1.4 });
      if (e.text.startsWith('-') || e.text.startsWith('CRIT')) {
        state.stats.shotsHit += e.unit.side === 'E' ? 1 : 0;
        if (e.unit.side === 'E') state.stats.damageDealt += parseInt(e.text.replace(/\D/g, '')) || 0;
      }
      if (e.text === 'MISS') playSfx('miss');
      else if (e.text.startsWith('CRIT')) playSfx('crit');
      else if (e.text.startsWith('-')) playSfx('hit');
      else if (e.text.startsWith('+')) playSfx('heal');
    } else if (e.type === 'burst') {
      const { cx, cy } = tileCenter(e.unit.x, e.unit.y);
      const n = e.big ? 42 : 16;
      for (let i = 0; i < n; i++) {
        const a = state.rng() * Math.PI * 2, sp = 30 + state.rng() * (e.big ? 150 : 90);
        state.particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
          r: 2 + state.rng() * 3, color: e.color, life: 0.9 });
      }
    }
  }
}

function startMission(index) {
  state.missionIndex = index;
  state.rng = mulberry32(state.seed + index * 101);
  state.map = index < 3 ? CAMPAIGN[index] : skirmishMap(mulberry32(state.seed * 31 + 5));
  state.units = [
    ...state.map.players.map(([cls, name, x, y]) => makeUnit('P', cls, name, x, y)),
    ...state.map.enemies.map(([cls, name, x, y]) => makeUnit('E', cls, name, x, y)),
  ];
  state.screen = 'battle'; state.phase = 'player'; state.turn = 1;
  state.selected = null; state.inspected = null; state.mode = null;
  state.moveRange = state.attackTiles = state.abilityTiles = state.threat = state.forecast = null;
  state.floaters = []; state.particles = []; state.enemyQueue = []; state.busy = false;
  state.stats = { kills: 0, losses: 0, damageDealt: 0, shotsFired: 0, shotsHit: 0, combos: 0 };
  state.log = [];
  log(state.map.title);
  log(state.map.objective);
  log('Select a hero — blue tiles are movement, red is weapon range.');
  playSfx('turn');
}

function clearTargeting() {
  state.mode = null; state.attackTiles = null; state.abilityTiles = null;
  state.forecast = null; state.previewLines = []; state.pathPreview = null;
}

function selectUnit(unit) {
  state.selected = unit; state.inspected = unit; clearTargeting();
  state.moveRange = unit && unit.side === 'P' && !unit.moved && state.phase === 'player'
    ? computeMoveRange(state.map, state.units, unit) : null;
  if (unit) { playSfx('select'); refreshAttackTiles(); }
}

function refreshAttackTiles() {
  const u = state.selected;
  state.attackTiles = null;
  if (!u || u.acted || state.phase !== 'player') return;
  const tiles = new Set();
  for (const e of state.units.filter(v => !v.dead && v.side === 'E')) {
    if (canAttackFrom(state.map, u, u.x, u.y, e)) tiles.add(key(e.x, e.y));
  }
  if (tiles.size) state.attackTiles = tiles;
}

function animateMove(unit, path, done) {
  if (path.length <= 1) { done && done(); return; }
  state.busy = true;
  state.anim = { unit, path, seg: 0, t: 0, done };
  playSfx('move');
}

function finishUnit(unit) {
  unit.moved = true; unit.acted = true;
  if (state.selected === unit) { clearTargeting(); state.moveRange = null; }
  checkEnd();
  const next = state.units.find(u => u.side === 'P' && !u.dead && !(u.moved && u.acted));
  if (next && state.screen === 'battle' && state.phase === 'player') selectUnit(next);
}

function checkEnd() {
  if (state.screen !== 'battle') return;
  const foes = state.units.some(u => u.side === 'E' && !u.dead);
  const heroes = state.units.some(u => u.side === 'P' && !u.dead);
  if (!foes) { state.screen = 'victory'; playSfx('victory'); }
  else if (!heroes) { state.screen = 'defeat'; playSfx('defeat'); }
}

function playerAttack(target) {
  const u = state.selected;
  const events = [];
  state.stats.shotsFired++;
  if (target.marked > 0) state.stats.combos++;
  resolveAttack(state, u, target, events);
  applyEvents(events);
  u.acted = true; u.moved = true;
  finishUnit(u);
}

function abilityTilesFor(u) {
  const kind = classDef(u.cls).ability.kind;
  const tiles = new Set();
  for (let x = 0; x < BOARD.cols; x++) for (let y = 0; y < BOARD.rows; y++) {
    const dist = manhattan(u.x, u.y, x, y);
    const occ = unitAt(state.units, x, y);
    if (kind === 'push' && occ?.side === 'E' && dist === 1) tiles.add(key(x, y));
    if (kind === 'mark' && occ?.side === 'E' && dist <= 4 && hasLineOfSight(state.map, u.x, u.y, x, y)) tiles.add(key(x, y));
    if (kind === 'swap' && occ?.side === 'P' && occ !== u && dist <= 4) tiles.add(key(x, y));
    if (kind === 'ignite' && terrainAt(state.map, x, y) === 'v' && dist <= 4) tiles.add(key(x, y));
    if (kind === 'guard' && occ?.side === 'P' && dist <= 1) tiles.add(key(x, y));
    if (kind === 'dash') { /* handled as extra move range */ }
  }
  return tiles;
}

function useAbility(tx, ty) {
  const u = state.selected, kind = classDef(u.cls).ability.kind;
  const target = unitAt(state.units, tx, ty);
  const events = [];
  if (kind === 'mark' && target) {
    target.marked = 2; state.stats.combos++;
    events.push({ type: 'floater', unit: target, text: '◎ MARKED', color: '#ffd166' });
    log(`${unitLabel(u)} marks ${unitLabel(target)}: +25 hit, cover pierced.`);
    playSfx('mark');
  } else if (kind === 'push' && target) {
    const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
    let cx = target.x, cy = target.y, hazard = null;
    for (let step = 0; step < 2; step++) {
      const nx = cx + dx, ny = cy + dy, ch = terrainAt(state.map, nx, ny);
      if (ch === '~') { hazard = 'deep water'; break; }
      if (ch === '#' || unitAt(state.units, nx, ny)) { hazard = 'collision'; break; }
      cx = nx; cy = ny;
      if (ch === 'v') hazard = 'ember vent';
    }
    target.x = cx; target.y = cy; target.px = cx; target.py = cy;
    playSfx('push');
    if (hazard === 'deep water') {
      hurtUnit(state, target, 8, events); state.stats.combos++;
      log(`${unitLabel(u)} shoves ${unitLabel(target)} into deep water: 8 damage, washed ashore!`);
    } else if (hazard === 'ember vent') {
      hurtUnit(state, target, 6, events); state.stats.combos++;
      log(`${unitLabel(u)} shoves ${unitLabel(target)} onto an ember vent: 6 damage!`);
    } else if (hazard === 'collision') {
      hurtUnit(state, target, 4, events);
      log(`${unitLabel(u)} slams ${unitLabel(target)} into an obstacle: 4 damage.`);
    } else log(`${unitLabel(u)} shoves ${unitLabel(target)} back 2 tiles.`);
  } else if (kind === 'swap' && target) {
    [u.x, target.x] = [target.x, u.x]; [u.y, target.y] = [target.y, u.y];
    u.px = u.x; u.py = u.y; target.px = target.x; target.py = target.y;
    healUnit(u, 5, events); healUnit(target, 5, events); state.stats.combos++;
    log(`${unitLabel(u)} swaps with ${unitLabel(target)} — both mend 5 HP. Rescue complete.`);
    playSfx('heal');
  } else if (kind === 'ignite') {
    playSfx('ignite'); state.stats.combos++;
    log(`${unitLabel(u)} detonates the ember vent!`);
    for (const v of state.units.filter(v => !v.dead && manhattan(tx, ty, v.x, v.y) <= 1)) {
      hurtUnit(state, v, 9, events);
      log(`  Vent blast catches ${unitLabel(v)} for 9.`);
    }
    const { cx, cy } = tileCenter(tx, ty);
    for (let i = 0; i < 46; i++) {
      const a = state.rng() * Math.PI * 2, sp = 60 + state.rng() * 190;
      state.particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
        r: 2.5 + state.rng() * 4, color: i % 2 ? '#ffb347' : '#ff6b35', life: 1 });
    }
  } else if (kind === 'guard' && target) {
    target.shielded = 2; u.overwatch = true; state.stats.combos++;
    events.push({ type: 'floater', unit: target, text: '⛨ GUARDED', color: '#c9b8ff' });
    events.push({ type: 'floater', unit: u, text: '◉ OVERWATCH', color: '#7fe0c3' });
    log(`${unitLabel(u)} guards ${unitLabel(target)} (+6 DEF) and takes Overwatch.`);
    playSfx('select');
  } else return;
  applyEvents(events);
  u.cooldown = classDef(u.cls).ability.cd;
  u.acted = true; u.moved = true;
  finishUnit(u);
}

function startAbility() {
  const u = state.selected;
  if (!u || u.acted || u.cooldown > 0) return;
  const ab = classDef(u.cls).ability;
  if (ab.kind === 'dash') {
    state.mode = 'dash';
    state.moveRange = computeMoveRange(state.map, state.units, u, 0);
    // dash budget: recompute with move capped at 4 by filtering cost
    for (const [k, v] of state.moveRange) if (v.cost > 4) state.moveRange.delete(k);
    state.previewLines = [`✦ ${ab.name}: ${ab.desc}`, 'Click a blue tile to dash there.'];
    playSfx('click');
    return;
  }
  state.mode = 'ability';
  state.abilityTiles = abilityTilesFor(u);
  state.previewLines = [`✦ ${ab.name} (cooldown ${ab.cd})`, ab.desc,
    state.abilityTiles.size ? 'Click a gold target.' : 'No valid target in range right now.'];
  playSfx('click');
}

function endPlayerTurn() {
  if (state.phase !== 'player' || state.busy) return;
  clearTargeting(); state.moveRange = null; state.selected = null;
  state.phase = 'enemy';
  log(`— Enemy turn ${state.turn}: the raiders move —`);
  state.enemyQueue = state.units.filter(u => u.side === 'E' && !u.dead);
  state.enemyTimer = 0.45;
  playSfx('turn');
}

function runEnemyStep() {
  const unit = state.enemyQueue.shift();
  if (!unit || unit.dead) { if (!state.enemyQueue.length) startPlayerTurn(); return; }
  state.actingUnit = unit; state.inspected = unit;
  const plan = chooseEnemyAction(state, unit);
  const range = computeMoveRange(state.map, state.units, unit);
  const path = pathTo(range, plan.moveTo.x, plan.moveTo.y);
  animateMove(unit, path, () => {
    unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
    // Overwatch interrupt: a guarding Bulwark shoots movers in range 2.
    const watcher = state.units.find(u => u.side === 'P' && !u.dead && u.overwatch &&
      manhattan(u.x, u.y, unit.x, unit.y) <= 2 && hasLineOfSight(state.map, u.x, u.y, unit.x, unit.y));
    const events = [];
    if (watcher && !unit.dead) {
      watcher.overwatch = false; state.stats.combos++;
      const f = forecastAttack(state.map, watcher, unit);
      if (state.rng() * 100 < f.hit) {
        hurtUnit(state, unit, f.dmg, events);
        log(`◉ Overwatch! ${unitLabel(watcher)} shoots ${unitLabel(unit)} for ${f.dmg} as it moves.`);
      } else {
        events.push({ type: 'floater', unit, text: 'MISS', color: '#cfd8e3' });
        log(`◉ Overwatch shot from ${unitLabel(watcher)} misses ${unitLabel(unit)}.`);
      }
    }
    if (!unit.dead && plan.heal && !plan.heal.dead) {
      healUnit(plan.heal, 8, events);
      log(`${unitLabel(unit)} mends ${unitLabel(plan.heal)} for 8 HP. Burst the Cantor first!`);
    } else if (!unit.dead && plan.target && !plan.target.dead) {
      log(`${unitLabel(unit)} ${plan.reason}.`);
      resolveAttack(state, unit, plan.target, events);
    } else if (!unit.dead) log(`${unitLabel(unit)} ${plan.reason}.`);
    applyEvents(events);
    state.actingUnit = null;
    checkEnd();
    state.enemyTimer = 0.55;
  });
}

function startPlayerTurn() {
  state.turn++;
  state.phase = 'player';
  const events = [];
  for (const u of state.units.filter(u => !u.dead)) {
    if (u.cooldown > 0) u.cooldown--;
    if (u.marked > 0) u.marked--;
    if (u.shielded > 0) u.shielded--;
    const ch = terrainAt(state.map, u.x, u.y);
    if (ch === 's') { if (healUnit(u, 6, events)) log(`${unitLabel(u)} rests at the tide shrine: +6 HP.`); }
    if (ch === 'v') { hurtUnit(state, u, 6, events); log(`${unitLabel(u)} stands on an ember vent: 6 damage!`); }
  }
  const caller = state.units.find(u => u.cls === 'tidecaller' && !u.dead);
  if (caller) for (const ally of state.units.filter(u => u.side === 'P' && !u.dead && u !== caller &&
      manhattan(u.x, u.y, caller.x, caller.y) === 1)) {
    if (healUnit(ally, 3, events)) log(`Tidecaller's aura mends ${unitLabel(ally)} for 3 HP.`);
  }
  for (const u of state.units) { u.moved = false; u.acted = false; }
  applyEvents(events);
  log(`— Your turn ${state.turn}. Objective: ${state.map.objective}`);
  playSfx('turn');
  checkEnd();
  const first = state.units.find(u => u.side === 'P' && !u.dead);
  if (first && state.screen === 'battle') selectUnit(first);
}

// ---------- input ----------
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 720 / r.height };
}
function tileAtPos(p) {
  const x = Math.floor((p.x - BOARD.x) / BOARD.tile), y = Math.floor((p.y - BOARD.y) / BOARD.tile);
  return x >= 0 && x < BOARD.cols && y >= 0 && y < BOARD.rows ? { x, y } : null;
}

canvas.addEventListener('mousemove', ev => {
  const p = canvasPos(ev), t = tileAtPos(p);
  state.hover = t;
  state.pathPreview = null;
  if (state.screen !== 'battle' || !t) { state.hoverTerrain = ''; return; }
  const terr = TERRAIN[terrainAt(state.map, t.x, t.y)];
  state.hoverTerrain = `${terr.name}: ${terr.note}`;
  const occ = unitAt(state.units, t.x, t.y);
  if (occ) state.inspected = occ;
  else if (state.selected) state.inspected = state.selected;
  const u = state.selected;
  if (u && state.phase === 'player' && !state.busy) {
    if (state.moveRange?.has(key(t.x, t.y)) && !(t.x === u.x && t.y === u.y)) {
      state.pathPreview = pathTo(state.moveRange, t.x, t.y);
    }
    if (occ?.side === 'E' && !u.acted && canAttackFrom(state.map, u, u.x, u.y, occ)) {
      state.forecast = { attacker: u, defender: occ, f: forecastAttack(state.map, u, occ) };
    } else if (state.mode !== 'ability') state.forecast = null;
  }
});

canvas.addEventListener('click', ev => {
  const p = canvasPos(ev);
  const btn = state.buttons.find(b => b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  const t = tileAtPos(p);
  if (!t) return;
  const occ = unitAt(state.units, t.x, t.y);
  const u = state.selected;

  if (state.mode === 'ability' && state.abilityTiles?.has(key(t.x, t.y))) { useAbility(t.x, t.y); return; }
  if (u && occ?.side === 'E' && !u.acted && canAttackFrom(state.map, u, u.x, u.y, occ)) {
    playerAttack(occ); return;
  }
  if (u && state.moveRange?.has(key(t.x, t.y)) && !(t.x === u.x && t.y === u.y)) {
    const path = pathTo(state.moveRange, t.x, t.y);
    const wasDash = state.mode === 'dash';
    clearTargeting(); state.moveRange = null;
    animateMove(u, path, () => {
      u.x = t.x; u.y = t.y;
      if (wasDash) { u.cooldown = classDef(u.cls).ability.cd; log(`${unitLabel(u)} foam-dashes across the reef.`); }
      else u.moved = true;
      state.inspected = u;
      refreshAttackTiles();
      if (!state.attackTiles && u.acted) finishUnit(u);
      else if (!state.attackTiles && u.cooldown > 0 && wasDash) { /* may still wait */ }
    });
    return;
  }
  if (occ?.side === 'P') selectUnit(occ);
  else if (occ) { state.inspected = occ; playSfx('click'); }
});

function handleButton(id) {
  playSfx('click');
  if (id.startsWith('mission')) startMission(Number(id.slice(7)));
  else if (id === 'attack') {
    const u = state.selected;
    if (u) {
      state.mode = 'attack'; refreshAttackTiles();
      state.previewLines = state.attackTiles
        ? ['Click a red-ringed foe. Hover first to read the forecast.']
        : ['No foe in weapon range from here — move first, or use an ability.'];
    }
  }
  else if (id === 'ability') startAbility();
  else if (id === 'wait' && state.selected) { log(`${unitLabel(state.selected)} waits.`); finishUnit(state.selected); }
  else if (id === 'endturn') endPlayerTurn();
  else if (id === 'next') startMission(state.missionIndex + 1);
  else if (id === 'retry') startMission(state.missionIndex);
  else if (id === 'menu') { state.screen = 'title'; }
}

window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (state.screen === 'title') {
    if (['1', '2', '3', '4'].includes(k)) startMission(Number(k) - 1);
    return;
  }
  if (state.screen !== 'battle') {
    if (k === 'enter' || k === ' ') handleButton(state.missionIndex < 2 && state.screen === 'victory' ? 'next' : 'retry');
    return;
  }
  if (k === ' ') { ev.preventDefault(); endPlayerTurn(); }
  else if (k === 'a') handleButton('attack');
  else if (k === 'q') handleButton('ability');
  else if (k === 'w') handleButton('wait');
  else if (k === 'escape') { clearTargeting(); if (state.selected) selectUnit(state.selected); }
  else if (k === 't') {
    state.threat = state.threat ? null : new Set(state.units
      .filter(u => u.side === 'E' && !u.dead).flatMap(u => [...threatTiles(state.map, state.units, u)]));
    log(state.threat ? 'Enemy threat range shown (pale red).' : 'Threat range hidden.');
  }
  else if (k === 'r' && state.missionIndex === 3) { state.seed++; startMission(3); }
  else if (k === 'tab') {
    ev.preventDefault();
    const heroes = state.units.filter(u => u.side === 'P' && !u.dead && !(u.moved && u.acted));
    if (heroes.length) {
      const i = heroes.indexOf(state.selected);
      selectUnit(heroes[(i + 1) % heroes.length]);
    }
  }
});

// ---------- frame ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const time = SHOT ? 1400 : now;
  if (!SHOT) update(dt);
  draw(time);
  requestAnimationFrame(frame);
}

function update(dt) {
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  state.floaters = state.floaters.filter(f => (f.life -= dt) > 0);
  for (const f of state.floaters) f.y -= dt * 34;
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  if (state.anim) {
    const a = state.anim;
    a.t += dt * 5.2;
    while (a.t >= 1 && a.seg < a.path.length - 1) { a.t -= 1; a.seg++; }
    const from = a.path[a.seg], to = a.path[Math.min(a.seg + 1, a.path.length - 1)];
    a.unit.px = from.x + (to.x - from.x) * Math.min(1, a.t);
    a.unit.py = from.y + (to.y - from.y) * Math.min(1, a.t);
    if (a.seg >= a.path.length - 1) {
      a.unit.px = a.unit.x = to.x; a.unit.py = a.unit.y = to.y;
      const done = a.done; state.anim = null; state.busy = false;
      done && done();
    }
  } else if (state.phase === 'enemy' && state.screen === 'battle') {
    state.enemyTimer -= dt;
    if (state.enemyTimer <= 0) runEnemyStep();
  }
}

function draw(time) {
  ctx.fillStyle = '#07202f'; ctx.fillRect(0, 0, 1280, 720);
  if (state.screen === 'title') { drawTitleScreen(ctx, state, time); return; }
  drawTopBar(ctx, state);
  drawBoard(ctx, state, time);
  drawRightPanel(ctx, state);
  drawTerrainLegend(ctx, state);
  if (state.screen === 'victory' || state.screen === 'defeat') drawEndScreen(ctx, state);
}

// ---------- deterministic screenshot staging (real game state, real renderer) ----------
function stageShot(name) {
  if (name === 'title') { state.screen = 'title'; return; }
  if (name === 'cover') {
    startMission(1); state.turn = 4;
    const by = n => state.units.find(u => u.name === n);
    const place = (n, x, y, hp) => { const u = by(n); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Mira', 5, 5, 24); place('Hessa', 4, 4, 33); place('Ondine', 3, 6);
    place('Pell', 4, 6, 19); place('Rook', 4, 7);
    const brute = place('Dredge Brute', 8, 4, 27); brute.marked = 2;
    const husks = state.units.filter(u => u.name === 'Husk');
    husks[0].x = husks[0].px = 9; husks[0].y = husks[0].py = 6;
    husks[1].x = husks[1].px = 7; husks[1].y = husks[1].py = 7;
    place('Spitter', 11, 2); place('Gale Lancer', 10, 8, 18);
    place('Wraith', 12, 5);
    const sef = place('Sef', 3, 7); // on high glass, range 4
    by('Mira').shielded = 2; by('Hessa').overwatch = true;
    selectUnit(sef);
    const spitter = state.units.find(u => u.name === 'Spitter');
    // forecast vs a foe in range from high glass: use the Husk at 7,7 (dist 4)
    const husk = state.units.filter(u => u.name === 'Husk')[1];
    state.forecast = { attacker: sef, defender: husk, f: forecastAttack(state.map, sef, husk) };
    state.inspected = sef;
    state.threat = threatTiles(state.map, state.units, brute);
    log('◎ Sef marks the Dredge Brute: +25 hit, cover pierced.');
    log('Hessa guards Mira (+6 DEF) and takes Overwatch ◉.');
    log('Spitter misses Pell — kelp cover swallowed it (-20 hit) [71 ≥ 60%]');
    log('Your turn 4. Sef holds high glass: +10 hit, range 4.');
    const { cx, cy } = tileCenter(8, 4);
    state.floaters.push({ x: cx, y: cy - 44, text: '◎ MARKED', color: '#ffd166', life: 1.4 });
    return;
  }
  if (name === 'combat') {
    startMission(2); state.turn = 6; state.phase = 'player';
    const by = n => state.units.find(u => u.name === n);
    const place = (n, x, y, hp) => { const u = by(n); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Mira', 7, 6, 18); place('Hessa', 4, 7, 29); place('Ondine', 3, 8);
    place('Sef', 4, 6); place('Pell', 9, 5, 15);
    const cantor = place('Drowned Cantor', 11, 2, 22); cantor.marked = 2;
    place('Dredge Brute', 8, 3, 19); place('Wraith', 9, 4); place('Gale Lancer', 10, 6, 12);
    place('Spitter', 12, 5); place('Husk', 11, 7);
    const rook = place('Rook', 10, 4);
    selectUnit(rook);
    state.mode = 'ability';
    state.abilityTiles = abilityTilesFor(rook);
    state.previewLines = ['✦ Vent Ignition (cooldown 3)',
      'Detonate an ember vent in range 4: 9 damage',
      'to every unit beside it. Gold = vent targets.',
      'The Cantor is ◎ MARKED — burst it before it',
      'mends its choir again.'];
    state.inspected = rook;
    log('CRIT! Pell flanks the Gale Lancer for 15 [12 < 94%]');
    log('Wraith misses Mira — high glass turned it aside (-10 hit)');
    log('Drowned Cantor mends Dredge Brute for 8 HP.');
    log('Your turn 6. Rook can ignite the vent beside the choir.');
    const c1 = tileCenter(10, 6), c2 = tileCenter(7, 6);
    state.floaters.push({ x: c1.cx, y: c1.cy - 44, text: 'CRIT -15', color: '#ffd166', life: 1.4 });
    state.floaters.push({ x: c2.cx, y: c2.cy - 44, text: 'MISS', color: '#cfd8e3', life: 1.4 });
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      state.particles.push({ x: c1.cx + Math.cos(a) * 26, y: c1.cy + Math.sin(a) * 18,
        vx: 0, vy: 0, r: 3, color: i % 2 ? '#ffb347' : '#ff8fa3', life: 0.9 });
    }
    return;
  }
  if (name === 'victory') {
    startMission(0); state.turn = 7;
    const by = n => state.units.find(u => u.name === n);
    const place = (n, x, y, hp) => { const u = by(n); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Mira', 9, 4, 21); place('Sef', 8, 2); place('Ondine', 8, 6);
    place('Pell', 11, 5, 16); place('Rook', 9, 7); place('Hessa', 10, 3, 30);
    for (const e of state.units.filter(u => u.side === 'E')) { e.dead = true; e.hp = 0; }
    state.stats = { kills: 6, losses: 0, damageDealt: 118, shotsFired: 14, shotsHit: 11, combos: 5 };
    state.screen = 'victory';
    log('The last raider falls. The shallows are yours.');
    return;
  }
}

if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
