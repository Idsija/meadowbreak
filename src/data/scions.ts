import type { ScionDef, ScionId } from '../engine/types';

export const SCION_REGISTRY: Record<ScionId, ScionDef> = {
  chili_scion: {
    id: 'chili_scion',
    name: 'Chili Scion',
    icon: '🌶️',
    color: '#d94432',
    canAttachTo: 'both',
    cardSummary: 'Adds +3 damage & Burn 2 on Revolt harvests or attack actions.',
    animalSummary: '+2 Attack damage & attacks apply Burn 2.',
  },
  bramble_thorns: {
    id: 'bramble_thorns',
    name: 'Bramble Tape',
    icon: '🌿',
    color: '#6b3fa0',
    canAttachTo: 'both',
    cardSummary: 'Grants +2 Thorns & +2 Armor to the row animal when played/harvested.',
    animalSummary: '+3 Max HP & start every battle with 3 Thorns.',
  },
  pumpkin_rind: {
    id: 'pumpkin_rind',
    name: 'Pumpkin Rind',
    icon: '🎃',
    color: '#d97724',
    canAttachTo: 'both',
    cardSummary: 'Adds +4 Armor to the row animal when played or harvested.',
    animalSummary: '+4 Max HP & start every battle with +6 Armor.',
  },
  sour_sap: {
    id: 'sour_sap',
    name: 'Sour Sap',
    icon: '🍋',
    color: '#d4a31e',
    canAttachTo: 'both',
    cardSummary: 'Applies Acid 2 (+2 damage taken per hit) to targeted enemies.',
    animalSummary: 'Attacks apply Acid 2 to the front enemy.',
  },
  spring_sprout: {
    id: 'spring_sprout',
    name: 'Spring Sprout',
    icon: '🌱',
    color: '#4f8f33',
    canAttachTo: 'both',
    cardSummary: 'Seeds start +1 Ripeness closer; Actions cost -1 (min 1).',
    animalSummary: 'Starts battles with Timer 1 closer to attacking (-1 Timer Max, min 2).',
  },
  sweet_nectar: {
    id: 'sweet_nectar',
    name: 'Sweet Nectar',
    icon: '🌺',
    color: '#cf588d',
    canAttachTo: 'both',
    cardSummary: 'Heals the row animal for +3 HP when played or harvested.',
    animalSummary: 'Regenerates +2 HP every Dawn.',
  },
  early_bird: {
    id: 'early_bird',
    name: 'Early Bird Ribbon',
    icon: '🎀',
    color: '#3c8398',
    canAttachTo: 'card',
    cardSummary: 'Guaranteed to start in your Opening Dawn Hand every battle!',
    animalSummary: 'Card-only ribbon.',
  },
  perennial_root: {
    id: 'perennial_root',
    name: 'Perennial Root',
    icon: '♻️',
    color: '#2e7d52',
    canAttachTo: 'card',
    cardSummary: 'Turns any Seed into a Perennial (regrows to Seedling on Harvest) & +2 Crop HP!',
    animalSummary: 'Card-only root.',
  },
};

export const ALL_SCION_IDS = Object.keys(SCION_REGISTRY) as ScionId[];
export const ANIMAL_COMPATIBLE_SCION_IDS = ALL_SCION_IDS.filter(
  (id) => SCION_REGISTRY[id].canAttachTo !== 'card'
);
