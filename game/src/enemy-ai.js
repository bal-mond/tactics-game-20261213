// enemy-ai.js — how the reef raiders think: score every reachable tile + target,
// prefer kills, respect hazards, use cover and height, never suicide into vents.
import { terrainAt } from './maps.js';
import { classDef } from './units.js';
import { computeMoveRange, canAttackFrom, manhattan, key } from './pathfinding.js';
import { forecastAttack } from './combat.js';

function tileSafety(map, x, y) {
  const ch = terrainAt(map, x, y);
  if (ch === 'v') return -30;          // standing on a vent hurts
  if (ch === 'f') return 9;            // kelp cover
  if (ch === '^') return 8;            // high glass
  if (ch === 's') return 7;            // shrine heals
  if (ch === '=') return -4;           // exposed bridge
  return 0;
}

// Returns {moveTo:{x,y}, target:unit|null, heal:unit|null, reason:string}
export function chooseEnemyAction(state, unit) {
  const { map, units } = state;
  const foes = units.filter(u => !u.dead && u.side !== unit.side);
  const allies = units.filter(u => !u.dead && u.side === unit.side);
  const range = computeMoveRange(map, units, unit);

  // The Cantor mends its choir before it sings anyone apart.
  if (unit.cls === 'cantor') {
    const wounded = allies.filter(a => a !== unit && a.hp < a.maxHp * 0.6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded && manhattan(unit.x, unit.y, wounded.x, wounded.y) <= 3) {
      return { moveTo: { x: unit.x, y: unit.y }, target: null, heal: wounded,
               reason: 'mends its choir' };
    }
  }

  let best = null;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const safety = tileSafety(map, x, y);
    for (const foe of foes) {
      if (!canAttackFrom(map, unit, x, y, foe)) continue;
      const f = forecastAttack(map, unit, foe, x, y);
      let score = f.dmg * (f.hit / 100) * 10 + safety;
      if (f.kills) score += 120;                       // secure the kill
      if (foe.hp < foe.maxHp * 0.4) score += 18;       // finish the wounded
      if (foe.cls === 'tidecaller' || foe.cls === 'reefbow') score += 10; // kill support
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 6;
      if (foe.overwatch) score -= 14;                  // respect overwatch
      if (!best || score > best.score) {
        best = { score, moveTo: { x, y }, target: foe, heal: null,
                 reason: f.kills ? 'goes for the kill' : 'attacks from ' + terrainName(map, x, y) };
      }
    }
  }
  if (best) return best;

  // No shot: advance toward the nearest foe, ending on the safest tile that
  // still closes distance (ranged units keep their preferred standoff).
  const d = classDef(unit.cls);
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const nearest = Math.min(...foes.map(f => manhattan(x, y, f.x, f.y)));
    const want = d.range[1] > 1 ? Math.abs(nearest - d.range[1]) : nearest;
    const score = -want * 10 + tileSafety(map, x, y);
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  return { moveTo: bestTile, target: null, heal: null, reason: 'advances' };
}

function terrainName(map, x, y) {
  return { f: 'kelp cover', '^': 'high glass', s: 'the shrine', '=': 'the bridge' }[terrainAt(map, x, y)] || 'open sand';
}

export function initiativeOrder(units) {
  return units.filter(u => !u.dead)
    .slice()
    .sort((a, b) => classDef(b.cls).speed - classDef(a.cls).speed || a.id - b.id);
}
