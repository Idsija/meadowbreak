import type { RelicDef } from '../engine/types';

export const RELIC_REGISTRY: Record<string, RelicDef> = {
  rich_loam: {
    id: 'rich_loam',
    name: 'Rich Loam',
    icon: '🪴',
    color: '#8c5a32',
    description: 'All standing Animals heal +2 HP at the start of every battle.',
  },
  heirloom_compost: {
    id: 'heirloom_compost',
    name: 'Heirloom Compost',
    icon: '✨',
    color: '#d4a72c',
    description: 'Harvesting an Heirloom crop heals its row animal +2 HP and deals 3 splash damage to all enemies.',
  },
  bouncy_mulch: {
    id: 'bouncy_mulch',
    name: 'Bouncy Mulch',
    icon: '🦘',
    color: '#5fa853',
    description: 'Shifting an Animal between rows grants +3 Armor to that Animal.',
  },
  morning_dew_jar: {
    id: 'morning_dew_jar',
    name: 'Morning Dew Jar',
    icon: '💧',
    color: '#3c8398',
    description: 'Every Dawn, ripen a random planted crop by +1 automatically.',
  },
  four_leaf_clover: {
    id: 'four_leaf_clover',
    name: 'Four-Leaf Clover',
    icon: '🍀',
    color: '#2e9e5b',
    description: 'Draw +1 extra Seed Packet on Dawn of Day 1 in every battle.',
  },
  stolen_trowel: {
    id: 'stolen_trowel',
    name: 'Stolen Trowel',
    icon: '⚔️',
    color: '#5d7b93',
    description: 'All Revolt Crop harvests deal +2 bonus damage.',
  },
};

export const ALL_RELIC_IDS = Object.keys(RELIC_REGISTRY);
