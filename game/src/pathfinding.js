// pathfinding.js — movement ranges, paths, weapon reach and line of sight on the grid.
import { TERRAIN, terrainAt } from './maps.js';
import { classDef } from './units.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(units, x, y) {
  return units.find(u => !u.dead && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies can be passed through, enemies block,
// nobody may stop on an occupied tile. Returns Map key -> {cost, from}.
export function computeMoveRange(map, units, unit, extraMove = 0) {
  const budget = classDef(unit.cls).move + extraMove;
  const seen = new Map([[key(unit.x, unit.y), { cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > seen.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const ch = terrainAt(map, nx, ny);
      let step = TERRAIN[ch].cost;
      if (unit.cls === 'skirmisher' && ch === '~') step = 2; // foam-runner crosses shallows
      if (step >= 99) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue; // enemies block the path
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!seen.has(k) || cost < seen.get(k).cost) {
        seen.set(k, { cost, from: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Tiles you may actually stop on: reachable and unoccupied (or your own start).
  const stops = new Map();
  for (const [k, v] of seen) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(units, x, y);
    if (!occ || occ === unit) stops.set(k, v);
  }
  return stops;
}

export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.get(k)?.from;
  }
  return path;
}

// Bresenham sight line: reef walls and kelp forest block ranged shots
// (standing IN kelp is fine; shooting through it is not).
export function hasLineOfSight(map, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy, guard = 0;
  while ((x !== bx || y !== by) && guard++ < 64) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) break;
    if (TERRAIN[terrainAt(map, x, y)].blocksSight) return false;
  }
  return true;
}

// Weapon reach from a tile, honouring height bonus for ranged classes.
export function attackRangeFrom(map, unit, x, y) {
  const d = classDef(unit.cls);
  let max = d.range[1];
  if (max > 1 && terrainAt(map, x, y) === '^') max += 1;
  return [d.range[0], max];
}

export function canAttackFrom(map, unit, x, y, target) {
  const dist = manhattan(x, y, target.x, target.y);
  const [min, max] = attackRangeFrom(map, unit, x, y);
  if (dist < min || dist > max) return false;
  if (dist > 1 && !hasLineOfSight(map, x, y, target.x, target.y)) return false;
  return true;
}

// Every tile a unit could strike after moving — the red threat overlay.
export function threatTiles(map, units, unit) {
  const range = computeMoveRange(map, units, unit);
  const threat = new Set();
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const [min, max] = attackRangeFrom(map, unit, x, y);
    for (let tx = x - max; tx <= x + max; tx++) {
      for (let ty = y - max; ty <= y + max; ty++) {
        const dist = manhattan(x, y, tx, ty);
        if (dist >= min && dist <= max && terrainAt(map, tx, ty) !== '#') threat.add(key(tx, ty));
      }
    }
  }
  return threat;
}
