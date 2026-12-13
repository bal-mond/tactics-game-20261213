// combat.js — the damage forecast the player reads before committing, and resolution.
// Every modifier is itemised so a miss always explains itself in the log.
import { TERRAIN, terrainAt } from './maps.js';
import { classDef, unitLabel } from './units.js';
import { canAttackFrom, manhattan } from './pathfinding.js';

export function forecastAttack(map, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const a = classDef(attacker.cls), d = classDef(defender.cls);
  const mods = [];
  let hit = a.hit, dmg = a.atk;
  const dist = manhattan(fromX, fromY, defender.x, defender.y);

  if (terrainAt(map, fromX, fromY) === '^') { hit += 10; mods.push('High glass +10 hit'); }
  const defTerrain = TERRAIN[terrainAt(map, defender.x, defender.y)];
  if (defender.marked > 0) {
    hit += 25; mods.push('Prism Mark +25 hit, pierces cover');
  } else if (defTerrain.hitTaken !== 0) {
    hit += defTerrain.hitTaken;
    mods.push(`${defTerrain.name} ${defTerrain.hitTaken > 0 ? '+' : ''}${defTerrain.hitTaken} hit`);
  }
  if (attacker.cls === 'skirmisher' && dist === 1 &&
      terrainAt(map, defender.x, defender.y) !== '.') {
    dmg += 4; mods.push('Flank strike +4 dmg');
  }
  if (attacker.cls === 'reefbow' && defender.marked > 0) { dmg += 3; mods.push('Marked pierce +3 dmg'); }
  const defTotal = d.def + defTerrain.defBonus + (defender.shielded > 0 ? 6 : 0);
  if (defTerrain.defBonus) mods.push(`${defTerrain.name} +${defTerrain.defBonus} DEF`);
  if (defender.shielded > 0) mods.push('Glass Guard +6 DEF');
  dmg = Math.max(1, dmg - defTotal);
  hit = Math.max(5, Math.min(100, hit));

  let counter = null;
  if (canAttackFrom(map, defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    const cHit = Math.max(5, Math.min(100,
      d.hit + (terrainAt(map, defender.x, defender.y) === '^' ? 10 : 0) +
      TERRAIN[terrainAt(map, fromX, fromY)].hitTaken));
    const cDmg = Math.max(1, d.atk - (a.def + TERRAIN[terrainAt(map, fromX, fromY)].defBonus +
      (attacker.shielded > 0 ? 6 : 0)));
    counter = { hit: cHit, dmg: cDmg, crit: d.crit };
  }
  return { hit, dmg, crit: a.crit, counter, mods, kills: dmg >= defender.hp };
}

// Why did that shot miss? The single biggest penalty, named in plain words.
export function missReason(map, attacker, defender) {
  if (defender.marked > 0) return 'even through the Prism Mark';
  const t = TERRAIN[terrainAt(map, defender.x, defender.y)];
  if (t.hitTaken <= -20) return `kelp cover swallowed it (${t.hitTaken} hit)`;
  if (t.hitTaken < 0) return `${t.name.toLowerCase()} turned it aside (${t.hitTaken} hit)`;
  if (defender.cls === 'wraith') return 'the wraith was simply not there';
  return 'a clean dodge';
}

export function resolveAttack(state, attacker, defender, events) {
  const f = forecastAttack(state.map, attacker, defender);
  const roll = Math.floor(state.rng() * 100);
  const label = unitLabel(attacker), target = unitLabel(defender);
  if (roll < f.hit) {
    const crit = state.rng() * 100 < f.crit;
    const dealt = crit ? Math.round(f.dmg * 1.6) : f.dmg;
    hurtUnit(state, defender, dealt, events, crit ? 'CRIT ' : '');
    events.push({ type: 'log', text: `${label} hits ${target} for ${dealt}${crit ? ' (critical!)' : ''} [${roll} < ${f.hit}%]` });
    if (defender.marked > 0) defender.marked = 0;
  } else {
    events.push({ type: 'floater', unit: defender, text: 'MISS', color: '#cfd8e3' });
    events.push({ type: 'log', text: `${label} misses ${target} — ${missReason(state.map, attacker, defender)} [${roll} ≥ ${f.hit}%]` });
  }
  if (!defender.dead && f.counter) {
    const cRoll = Math.floor(state.rng() * 100);
    if (cRoll < f.counter.hit) {
      hurtUnit(state, attacker, f.counter.dmg, events, '');
      events.push({ type: 'log', text: `${target} counters for ${f.counter.dmg} [${cRoll} < ${f.counter.hit}%]` });
    } else {
      events.push({ type: 'floater', unit: attacker, text: 'MISS', color: '#cfd8e3' });
      events.push({ type: 'log', text: `${target}'s counter misses — ${missReason(state.map, defender, attacker)}` });
    }
  }
  return f;
}

export function hurtUnit(state, unit, amount, events, prefix = '') {
  unit.hp -= amount;
  unit.flash = 1;
  events.push({ type: 'floater', unit, text: `${prefix}-${amount}`, color: prefix ? '#ffd166' : '#ff8fa3' });
  events.push({ type: 'burst', unit, color: '#ff8fa3' });
  if (unit.hp <= 0 && !unit.dead) {
    unit.hp = 0; unit.dead = true;
    events.push({ type: 'log', text: `${unitLabel(unit)} falls!` });
    events.push({ type: 'burst', unit, color: '#ffffff', big: true });
    if (unit.side === 'E') state.stats.kills++; else state.stats.losses++;
  }
}

export function healUnit(unit, amount, events) {
  const healed = Math.min(amount, unit.maxHp - unit.hp);
  if (healed <= 0) return 0;
  unit.hp += healed;
  events.push({ type: 'floater', unit, text: `+${healed}`, color: '#8dffb0' });
  return healed;
}
