// units.js — every unit class in Glassreef Banner: stats, weapons, abilities, silhouettes.
// Player classes are built to combine: Mark feeds Pierce, Push feeds Ember Vents,
// Swap rescues, Shield + Overwatch hold a bridge, Heal Aura sustains a push.

export const PLAYER_CLASSES = {
  banneret: {
    name: 'Banneret', weapon: 'Tide Lance', hp: 30, move: 5, atk: 11, def: 4,
    hit: 88, crit: 10, range: [1, 1], speed: 7, color: '#ffd166', trim: '#b3541e',
    shape: 'lance',
    ability: { id: 'shove', name: 'Banner Shove', cd: 2, kind: 'push',
      desc: 'Push an adjacent foe 2 tiles. Into a vent or deep water = heavy damage.' },
    desc: 'Front-line lance. Holds ground, shoves foes into hazards.',
  },
  reefbow: {
    name: 'Reefbow', weapon: 'Glass Longbow', hp: 21, move: 5, atk: 10, def: 2,
    hit: 86, crit: 18, range: [2, 3], speed: 9, color: '#7fe0c3', trim: '#14665a',
    shape: 'bow',
    ability: { id: 'mark', name: 'Prism Mark', cd: 2, kind: 'mark',
      desc: 'Mark a foe in range 4: +25 hit against it and shots pierce its cover.' },
    desc: 'Long-range archer. Marks targets so the whole squad hits them.',
  },
  tidecaller: {
    name: 'Tidecaller', weapon: 'Conch Staff', hp: 22, move: 5, atk: 8, def: 2,
    hit: 90, crit: 5, range: [1, 2], speed: 8, color: '#8ecbff', trim: '#1d4e89',
    shape: 'staff',
    ability: { id: 'swap', name: 'Riptide Swap', cd: 3, kind: 'swap',
      desc: 'Swap places with an ally in range 4, then heal both of you 5 HP.' },
    desc: 'Healer and rescuer. Aura mends adjacent allies each turn.',
  },
  emberwright: {
    name: 'Emberwright', weapon: 'Cinder Brand', hp: 20, move: 4, atk: 12, def: 1,
    hit: 82, crit: 14, range: [1, 2], speed: 6, color: '#ff9e6d', trim: '#8a2b12',
    shape: 'brand',
    ability: { id: 'ignite', name: 'Vent Ignition', cd: 3, kind: 'ignite',
      desc: 'Detonate an ember vent in range 4: 9 damage to every unit beside it.' },
    desc: 'Hazard engineer. Turns the map itself into a weapon.',
  },
  bulwark: {
    name: 'Bulwark', weapon: 'Reefwall Shield', hp: 38, move: 4, atk: 9, def: 7,
    hit: 92, crit: 4, range: [1, 1], speed: 4, color: '#c9b8ff', trim: '#4b3485',
    shape: 'shield',
    ability: { id: 'guard', name: 'Glass Guard', cd: 2, kind: 'guard',
      desc: 'Shield an adjacent ally (+6 DEF) and take Overwatch: shoot the first foe that moves in range 2.' },
    desc: 'Walking wall. Shields allies and punishes anything that approaches.',
  },
  skirmisher: {
    name: 'Skirmisher', weapon: 'Twin Shell Knives', hp: 24, move: 7, atk: 10, def: 3,
    hit: 94, crit: 22, range: [1, 1], speed: 11, color: '#f7a8c4', trim: '#7c2450',
    shape: 'knives',
    ability: { id: 'dash', name: 'Foam Dash', cd: 2, kind: 'dash',
      desc: 'Move again up to 4 tiles, even through shallow water, then still act.' },
    desc: 'Fastest blade on the reef. Flanks for +4 damage from behind cover lines.',
  },
};

export const ENEMY_CLASSES = {
  husk: {
    name: 'Salt Husk', weapon: 'Rust Hook', hp: 22, move: 4, atk: 9, def: 3,
    hit: 82, crit: 6, range: [1, 1], speed: 5, color: '#9aa5b1', trim: '#3c4652',
    shape: 'hook', desc: 'Drowned raider. Slow, stubborn, hits hard up close.',
  },
  spitter: {
    name: 'Brine Spitter', weapon: 'Acid Glob', hp: 17, move: 4, atk: 9, def: 1,
    hit: 80, crit: 8, range: [2, 3], speed: 7, color: '#b5d66d', trim: '#4d6420',
    shape: 'spitter', desc: 'Lobs acid over the front line. Fragile if cornered.',
  },
  brute: {
    name: 'Dredge Brute', weapon: 'Anchor Maul', hp: 40, move: 3, atk: 13, def: 5,
    hit: 78, crit: 8, range: [1, 1], speed: 3, color: '#d98c8c', trim: '#5e2222',
    shape: 'maul', desc: 'A wall of barnacles with an anchor. Push it into a vent.',
  },
  wraith: {
    name: 'Mist Wraith', weapon: 'Cold Shard', hp: 18, move: 6, atk: 10, def: 1,
    hit: 88, crit: 16, range: [1, 2], speed: 10, color: '#a8e6ff', trim: '#27566e',
    shape: 'wraith', desc: 'Fast and evasive in mist and forest. Mark it first.',
  },
  lancer: {
    name: 'Gale Lancer', weapon: 'Storm Pike', hp: 26, move: 6, atk: 11, def: 3,
    hit: 86, crit: 12, range: [1, 1], speed: 8, color: '#e8d28a', trim: '#6e5a1e',
    shape: 'pike', desc: 'Charges the weakest target it can reach.',
  },
  cantor: {
    name: 'Drowned Cantor', weapon: 'Abyssal Hymn', hp: 34, move: 4, atk: 12, def: 4,
    hit: 85, crit: 10, range: [1, 3], speed: 6, color: '#c39bff', trim: '#3d1e6e',
    shape: 'cantor', desc: 'Boss of the Glassreef. Heals its choir, sings units apart.',
  },
};

export function classDef(cls) {
  return PLAYER_CLASSES[cls] || ENEMY_CLASSES[cls];
}

let nextUnitId = 1;
export function makeUnit(side, cls, name, x, y) {
  const d = classDef(cls);
  return {
    id: nextUnitId++, side, cls, name, x, y,
    hp: d.hp, maxHp: d.hp, moved: false, acted: false,
    cooldown: 0, marked: 0, shielded: 0, overwatch: false,
    px: x, py: y, flash: 0, dead: false,
  };
}

export function unitLabel(unit) {
  return `${unit.name} the ${classDef(unit.cls).name}`;
}
