import { ANIMAL_BLUEPRINTS } from '../data/animals';
import type {
  LunchboxPerk,
  SanctuaryMeta,
  WindowsillPot,
  WindowsillSeedId,
} from './types';

const META_STORAGE_KEY = 'meadowbreak_sanctuary_meta_v1';

export interface WindowsillSeedDef {
  id: WindowsillSeedId;
  name: string;
  sprite: string;
  seedCost: number;
  maxGrowth: number;
  perk: LunchboxPerk;
}

export const WINDOWSILL_SEEDS: Record<WindowsillSeedId, WindowsillSeedDef> = {
  salad_mix: {
    id: 'salad_mix',
    name: 'Morning Salad Box',
    sprite: '/sprites/lettuce.png',
    seedCost: 0,
    maxGrowth: 2,
    perk: {
      id: 'salad_mix',
      name: 'Fresh Salad Lunchbox',
      desc: 'Start next run with +4 Max HP for your Animal Leader.',
      bonusMaxHp: 4,
    },
  },
  golden_spud: {
    id: 'golden_spud',
    name: 'Heirloom Spud Pot',
    sprite: '/sprites/potato.png',
    seedCost: 8,
    maxGrowth: 2,
    perk: {
      id: 'golden_spud',
      name: 'Golden Spud Sack',
      desc: 'Start next run with +14 Run Seeds for the Compost Market.',
      bonusSeeds: 14,
    },
  },
  pepper_pouch: {
    id: 'pepper_pouch',
    name: 'Spicy Scion Sprout',
    sprite: '/sprites/chili.png',
    seedCost: 12,
    maxGrowth: 3,
    perk: {
      id: 'pepper_pouch',
      name: 'Taped Chili Lunchbox',
      desc: 'Start next run with a free Chili Scion Washi Sticker in your pouch!',
      starterScionId: 'chili_scion',
    },
  },
  clover_bundle: {
    id: 'clover_bundle',
    name: 'Lucky Clover Pot',
    sprite: '/sprites/thorns.png',
    seedCost: 15,
    maxGrowth: 3,
    perk: {
      id: 'clover_bundle',
      name: 'Clover Perennial Pouch',
      desc: 'Start next run with a bonus Perennial Clover Patch card in your deck!',
      extraCardDefId: 'clover_seed',
    },
  },
};

export const WINDOWSILL_SEED_LIST = Object.values(WINDOWSILL_SEEDS);

export function createWindowsillPot(seedId: WindowsillSeedId, initialGrowth = 0): WindowsillPot {
  const def = WINDOWSILL_SEEDS[seedId];
  return {
    seedId: def.id,
    name: def.name,
    sprite: def.sprite,
    growth: Math.min(def.maxGrowth, initialGrowth),
    maxGrowth: def.maxGrowth,
    perkLabel: def.perk.name,
    perkDesc: def.perk.desc,
  };
}

export function defaultSanctuaryMeta(): SanctuaryMeta {
  return {
    heirloomSeeds: 12,
    runsPlayed: 0,
    runsWon: 0,
    battlesWonTotal: 0,
    heirloomsHarvestedTotal: 0,
    companionsRescuedTotal: 0,
    unlockedLeaderIds: ['stitch'],
    rescuedAnimalIds: ['stitch'],
    windowsill: [createWindowsillPot('salad_mix', 1), null, null],
    packedLunchbox: null,
    discoveredCardIds: [...(ANIMAL_BLUEPRINTS.stitch.starterDeckIds ?? [])],
    discoveredScionIds: [],
    discoveredRelicIds: [],
  };
}

export function loadSanctuaryMeta(): SanctuaryMeta {
  try {
    if (typeof localStorage === 'undefined') return defaultSanctuaryMeta();
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return defaultSanctuaryMeta();
    const parsed = JSON.parse(raw) as Partial<SanctuaryMeta>;
    const base = defaultSanctuaryMeta();
    return {
      ...base,
      ...parsed,
      unlockedLeaderIds:
        parsed.unlockedLeaderIds && parsed.unlockedLeaderIds.length > 0
          ? parsed.unlockedLeaderIds
          : base.unlockedLeaderIds,
      rescuedAnimalIds:
        parsed.rescuedAnimalIds && parsed.rescuedAnimalIds.length > 0
          ? parsed.rescuedAnimalIds
          : base.rescuedAnimalIds,
      windowsill:
        Array.isArray(parsed.windowsill) && parsed.windowsill.length === 3
          ? (parsed.windowsill as SanctuaryMeta['windowsill'])
          : base.windowsill,
    };
  } catch {
    return defaultSanctuaryMeta();
  }
}

export function saveSanctuaryMeta(meta: SanctuaryMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function plantWindowsillPot(
  meta: SanctuaryMeta,
  slotIndex: 0 | 1 | 2,
  seedId: WindowsillSeedId
): boolean {
  if (meta.windowsill[slotIndex] !== null) return false;
  const def = WINDOWSILL_SEEDS[seedId];
  if (!def || meta.heirloomSeeds < def.seedCost) return false;
  meta.heirloomSeeds -= def.seedCost;
  meta.windowsill[slotIndex] = createWindowsillPot(seedId, 0);
  saveSanctuaryMeta(meta);
  return true;
}

export function advanceWindowsillGrowth(meta: SanctuaryMeta, steps = 1): void {
  for (let i = 0; i < 3; i += 1) {
    const pot = meta.windowsill[i];
    if (pot && pot.growth < pot.maxGrowth) {
      pot.growth = Math.min(pot.maxGrowth, pot.growth + steps);
    }
  }
  saveSanctuaryMeta(meta);
}

export function harvestWindowsillPot(meta: SanctuaryMeta, slotIndex: 0 | 1 | 2): LunchboxPerk | null {
  const pot = meta.windowsill[slotIndex];
  if (!pot || pot.growth < pot.maxGrowth) return null;
  const perk = { ...WINDOWSILL_SEEDS[pot.seedId].perk };
  meta.packedLunchbox = perk;
  meta.windowsill[slotIndex] = null;
  saveSanctuaryMeta(meta);
  return perk;
}

export function recordDiscovery(
  meta: SanctuaryMeta,
  kind: 'card' | 'scion' | 'relic',
  id: string
): void {
  const list =
    kind === 'card'
      ? meta.discoveredCardIds
      : kind === 'scion'
        ? meta.discoveredScionIds
        : meta.discoveredRelicIds;
  if (!list.includes(id)) {
    list.push(id);
  }
}

export function evaluateSanctuaryUnlocks(meta: SanctuaryMeta): string[] {
  const newlyUnlocked: string[] = [];

  if (meta.runsWon >= 1 && !meta.unlockedLeaderIds.includes('truffle')) {
    meta.unlockedLeaderIds.push('truffle');
    if (!meta.rescuedAnimalIds.includes('truffle')) meta.rescuedAnimalIds.push('truffle');
    newlyUnlocked.push('Truffle (Compost Forager)');
  }
  if (meta.heirloomsHarvestedTotal >= 4 && !meta.unlockedLeaderIds.includes('cluck')) {
    meta.unlockedLeaderIds.push('cluck');
    if (!meta.rescuedAnimalIds.includes('cluck')) meta.rescuedAnimalIds.push('cluck');
    newlyUnlocked.push('Cluck Norris (Dawn Caller)');
  }
  if (meta.companionsRescuedTotal >= 2 && !meta.unlockedLeaderIds.includes('woolly')) {
    meta.unlockedLeaderIds.push('woolly');
    if (!meta.rescuedAnimalIds.includes('woolly')) meta.rescuedAnimalIds.push('woolly');
    newlyUnlocked.push('Woolly (Living Bulwark)');
  }

  if (newlyUnlocked.length > 0) {
    saveSanctuaryMeta(meta);
  }
  return newlyUnlocked;
}
