// maps.js — terrain rules and the Glassreef Banner campaign: 3 missions + skirmish.
// Terrain legend (one char per tile):
//   . glass sand    f kelp forest (cover)   ^ high glass (height)
//   ~ deep water    = driftwood bridge      s tide shrine (heals)
//   v ember vent (hazard)                   # reef wall (blocks sight)

export const TERRAIN = {
  '.': { name: 'Glass Sand', cost: 1, defBonus: 0, hitTaken: 0, blocksSight: false,
         note: 'Open ground. No bonus.' },
  'f': { name: 'Kelp Forest', cost: 2, defBonus: 2, hitTaken: -20, blocksSight: true,
         note: 'Cover: attackers -20 hit, +2 DEF. Blocks sight.' },
  '^': { name: 'High Glass', cost: 2, defBonus: 1, hitTaken: -10, blocksSight: false,
         note: 'Height: +10 hit, +1 range for ranged, +1 DEF.' },
  '~': { name: 'Deep Water', cost: 99, defBonus: 0, hitTaken: 0, blocksSight: false,
         note: 'Impassable. Pushed in = 8 damage and washed to shore.' },
  '=': { name: 'Drift Bridge', cost: 1, defBonus: 0, hitTaken: 5, blocksSight: false,
         note: 'Crossing. Exposed: attackers +5 hit. Hold it with a Bulwark.' },
  's': { name: 'Tide Shrine', cost: 1, defBonus: 2, hitTaken: -10, blocksSight: false,
         note: 'Heals 6 HP at turn start. +2 DEF, attackers -10 hit.' },
  'v': { name: 'Ember Vent', cost: 1, defBonus: 0, hitTaken: 0, blocksSight: false,
         note: 'Hazard: 6 damage at turn end. Emberwright can detonate it.' },
  '#': { name: 'Reef Wall', cost: 99, defBonus: 0, hitTaken: 0, blocksSight: true,
         note: 'Impassable. Blocks movement and line of sight.' },
};

export const CAMPAIGN = [
  {
    id: 'm1', title: 'Mission 1 — Shallows Ambush',
    objective: 'Defeat every raider. Learn cover, height and the forecast.',
    briefing: 'Salt husks nest in the kelp. Mark them, take the high glass, finish from range.',
    grid: [
      '..............',
      '..ff....^^....',
      '..ff....^^..f.',
      '.....##.....f.',
      '.s...##....vv.',
      '.....~~....vv.',
      '..f..~~.......',
      '..f..~~..ff...',
      '.....~~..ff...',
      '..............',
    ],
    players: [
      ['banneret', 'Mira', 1, 8], ['reefbow', 'Sef', 0, 9], ['tidecaller', 'Ondine', 2, 9],
      ['skirmisher', 'Pell', 3, 8], ['emberwright', 'Rook', 1, 9], ['bulwark', 'Hessa', 2, 7],
    ],
    enemies: [
      ['husk', 'Husk', 10, 2], ['husk', 'Husk', 11, 4], ['spitter', 'Spitter', 12, 1],
      ['wraith', 'Wraith', 8, 5], ['husk', 'Husk', 12, 7], ['spitter', 'Spitter', 10, 8],
    ],
  },
  {
    id: 'm2', title: 'Mission 2 — The Drift Bridge',
    objective: 'Cross the channel and rout the dredge crew holding the far shore.',
    briefing: 'One bridge, one shrine, two vents. Shove the Brute somewhere hot.',
    grid: [
      '.....~~...ff..',
      '..f..~~..^....',
      '..f..~~..^..v.',
      '.....~~.....v.',
      '.....==..##...',
      '.s...==..##.f.',
      '.....~~.....f.',
      '..^^.~~..ff...',
      '..^^.~~.......',
      '.....~~....s..',
    ],
    players: [
      ['banneret', 'Mira', 1, 5], ['reefbow', 'Sef', 0, 7], ['tidecaller', 'Ondine', 1, 8],
      ['skirmisher', 'Pell', 2, 4], ['emberwright', 'Rook', 0, 5], ['bulwark', 'Hessa', 2, 6],
    ],
    enemies: [
      ['brute', 'Dredge Brute', 8, 4], ['husk', 'Husk', 9, 6], ['spitter', 'Spitter', 11, 2],
      ['lancer', 'Gale Lancer', 10, 8], ['wraith', 'Wraith', 12, 5], ['husk', 'Husk', 7, 7],
      ['spitter', 'Spitter', 12, 8],
    ],
  },
  {
    id: 'm3', title: 'Mission 3 — Choir of the Deep',
    objective: 'Silence the Drowned Cantor and its choir before the tide turns.',
    briefing: 'The Cantor heals its choir every turn. Mark it, burst it, mind the vents.',
    grid: [
      '..^....##...^.',
      '..^..f.##.f...',
      '.....f....f.v.',
      '.vv......s..v.',
      '.vv..####.....',
      '.....####..f..',
      '..f........f..',
      '..f..~~.~~....',
      '.s...~~.~~..s.',
      '.....~~.~~....',
    ],
    players: [
      ['banneret', 'Mira', 1, 8], ['reefbow', 'Sef', 0, 9], ['tidecaller', 'Ondine', 2, 9],
      ['skirmisher', 'Pell', 3, 7], ['emberwright', 'Rook', 1, 9], ['bulwark', 'Hessa', 2, 7],
    ],
    enemies: [
      ['cantor', 'Drowned Cantor', 11, 2], ['wraith', 'Wraith', 9, 4], ['lancer', 'Gale Lancer', 10, 6],
      ['brute', 'Dredge Brute', 8, 3], ['spitter', 'Spitter', 12, 5], ['husk', 'Husk', 7, 6],
      ['wraith', 'Wraith', 12, 8], ['husk', 'Husk', 9, 8],
    ],
  },
];

export function skirmishMap(rng) {
  // A seeded random reef: same rules, new shoreline every time.
  const W = 14, H = 10, cells = [];
  for (let y = 0; y < H; y++) { cells.push(new Array(W).fill('.')); }
  const sprinkle = (ch, n) => {
    for (let i = 0; i < n; i++) {
      const x = 2 + Math.floor(rng() * (W - 4)), y = Math.floor(rng() * H);
      if (cells[y][x] === '.') cells[y][x] = ch;
    }
  };
  sprinkle('f', 12); sprinkle('^', 5); sprinkle('v', 4); sprinkle('#', 5); sprinkle('s', 2);
  const riverX = 6 + Math.floor(rng() * 2);
  for (let y = 0; y < H; y++) cells[y][riverX] = '~';
  cells[2 + Math.floor(rng() * 6)][riverX] = '=';
  cells[2 + Math.floor(rng() * 6)][riverX] = '=';
  return {
    id: 'skirmish', title: 'Skirmish — Uncharted Reef',
    objective: 'Defeat the raiding party. The reef is seeded; press R for a new one.',
    briefing: 'Random shoreline, same banner. Terrain still decides the fight.',
    grid: cells.map(r => r.join('')),
    players: [
      ['banneret', 'Mira', 1, 5], ['reefbow', 'Sef', 0, 7], ['tidecaller', 'Ondine', 1, 8],
      ['skirmisher', 'Pell', 2, 4], ['emberwright', 'Rook', 0, 5], ['bulwark', 'Hessa', 2, 6],
    ],
    enemies: [
      ['brute', 'Dredge Brute', 11, 4], ['lancer', 'Gale Lancer', 12, 6], ['wraith', 'Wraith', 10, 2],
      ['spitter', 'Spitter', 13, 3], ['husk', 'Husk', 11, 7], ['husk', 'Husk', 12, 8],
      ['spitter', 'Spitter', 13, 8],
    ],
  };
}

export function terrainAt(map, x, y) {
  if (y < 0 || y >= map.grid.length || x < 0 || x >= map.grid[0].length) return '#';
  return map.grid[y][x];
}
