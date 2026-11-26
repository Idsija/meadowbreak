import type { EnemyBlueprint, RowIndex } from '../engine/types';

export const ENEMY_BLUEPRINTS: Record<string, EnemyBlueprint> = {
  digger: {
    id: 'digger',
    name: 'Barnaby Digger',
    title: 'Shovel Farmhand',
    sprite: '/sprites/digger.png',
    maxHp: 14,
    timerMax: 3,
    attackDamage: 5,
    attackArc: 'direct',
    intentLabel: 'Spade Thwack (5)',
    blurb: 'Stomps forward to whack the front Animal—or uproot an unguarded Soil Plot.',
  },
  trimmer: {
    id: 'trimmer',
    name: 'Snips McGee',
    title: 'Shear Trimmer',
    sprite: '/sprites/trimmer.png',
    maxHp: 12,
    timerMax: 2,
    attackDamage: 4,
    attackArc: 'direct',
    intentLabel: 'Quick Snip (4)',
    blurb: 'Fast 2-tick clipper who punishes slow defenses with frequent snips.',
  },
  sprayer: {
    id: 'sprayer',
    name: 'Pesticide Pete',
    title: 'Mist Sprayer',
    sprite: '/sprites/sprayer.png',
    maxHp: 13,
    timerMax: 3,
    attackDamage: 3,
    attackArc: 'lobbed',
    appliesAcid: 2,
    intentLabel: 'Lobbed Acid (3 + Acid 2)',
    blurb: 'Lobs toxic mist OVER Animals to hit Soil Plots & coat targets in Acid!',
  },
  mower: {
    id: 'mower',
    name: 'Rusty Mower',
    title: 'Runaway Contraption',
    sprite: '/sprites/mower.png',
    maxHp: 18,
    timerMax: 4,
    attackDamage: 7,
    attackArc: 'direct',
    appliesDelay: 1,
    intentLabel: 'Rotary Ram (7 + Stun)',
    blurb: 'Heavy sputter-engine that slams hard and jolts defenders back +1 tick.',
  },
  crow: {
    id: 'crow',
    name: 'Straw Crow',
    title: 'Seed Thief',
    sprite: '/sprites/crow.png',
    maxHp: 9,
    timerMax: 2,
    attackDamage: 3,
    attackArc: 'lobbed',
    intentLabel: 'Plot Peck (3 Lobbed)',
    blurb: 'Swoops right over Animal defenders to peck directly at your ripening crops!',
  },
  scarecrow: {
    id: 'scarecrow',
    name: 'Captain Scarecrow',
    title: 'Spring Season Boss',
    sprite: '/sprites/scarecrow.png',
    maxHp: 46,
    timerMax: 3,
    attackDamage: 6,
    attackArc: 'sweep',
    isBoss: true,
    appliesDelay: 1,
    summonsCrowEvery: 2,
    intentLabel: 'Harvest Gale (6 Sweep + Crows!)',
    blurb: 'Towering straw warden of the Spring Patch. Sweeps rows and calls Straw Crows to raid your beds!',
  },
};

export interface EncounterSpawn {
  enemyId: string;
  row: RowIndex;
  startTimerOffset?: number;
}

export interface EncounterDef {
  id: string;
  title: string;
  spawns: EncounterSpawn[];
  isBarnRescue?: boolean;
  rescueCageRow?: RowIndex;
  rescueCageHp?: number;
}

export const SPRING_ENCOUNTERS: Record<string, EncounterDef> = {
  skirmish_patch: {
    id: 'skirmish_patch',
    title: 'Sunlit Vegetable Patch',
    spawns: [
      { enemyId: 'digger', row: 0, startTimerOffset: 0 },
      { enemyId: 'trimmer', row: 2, startTimerOffset: 1 },
    ],
  },
  barn_rescue: {
    id: 'barn_rescue',
    title: 'Old Barn Padlock Raid',
    spawns: [
      { enemyId: 'digger', row: 0, startTimerOffset: 0 },
      { enemyId: 'crow', row: 1, startTimerOffset: 1 },
    ],
    isBarnRescue: true,
    rescueCageRow: 2,
    rescueCageHp: 10,
  },
  skirmish_hedgerow: {
    id: 'skirmish_hedgerow',
    title: 'Hedgerow Patrol',
    spawns: [
      { enemyId: 'trimmer', row: 0, startTimerOffset: 0 },
      { enemyId: 'sprayer', row: 1, startTimerOffset: 1 },
      { enemyId: 'crow', row: 2, startTimerOffset: 0 },
    ],
  },
  elite_shed: {
    id: 'elite_shed',
    title: 'Tool Shed Ambush (Elite)',
    spawns: [
      { enemyId: 'mower', row: 0, startTimerOffset: 0 },
      { enemyId: 'sprayer', row: 1, startTimerOffset: 0 },
      { enemyId: 'digger', row: 2, startTimerOffset: 1 },
    ],
  },
  boss_scarecrow: {
    id: 'boss_scarecrow',
    title: "Captain Scarecrow's Stand",
    spawns: [
      { enemyId: 'crow', row: 0, startTimerOffset: 1 },
      { enemyId: 'scarecrow', row: 1, startTimerOffset: 0 },
    ],
  },
};
