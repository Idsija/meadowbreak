import type { WildEventDef } from '../engine/types';

export const WILD_EVENTS: WildEventDef[] = [
  {
    id: 'leaky_hose',
    title: 'The Leaky Garden Hose',
    sprite: '/sprites/sprinkler.png',
    story:
      'A forgotten brass faucet drips cool rainwater across a mossy ditch. Your sanctuary crew can drink up and salvage spare seeds, or pry off a shiny wild scion growing on the valve.',
    choices: [
      {
        id: 'drink_up',
        label: 'Refresh & Gather (+8 HP all, +10 Seeds)',
        outcomeDesc: 'Everyone drinks cool water and pockets heirloom seeds washed into the moss.',
        effect: 'heal_and_seeds',
      },
      {
        id: 'grab_scion',
        label: 'Snip the Wild Scion (+1 Washi Scion, Leader takes 3 dmg)',
        outcomeDesc: 'A prickly bramble nips your hooves, but you peel off a potent Washi-Tape Scion!',
        effect: 'free_scion_take_dmg',
      },
    ],
  },
  {
    id: 'abandoned_seed_tin',
    title: 'Forgotten Seed Tin',
    sprite: '/sprites/crate.png',
    story:
      'Tucked under an overturned wooden crate sits a rusted biscuit tin packed with heirloom packets and sharp pruning shears.',
    choices: [
      {
        id: 'draft_rare',
        label: 'Pocket a Rare Seed Packet',
        outcomeDesc: 'You tuck a gleaming heirloom packet straight into your pouch.',
        effect: 'gain_rare_card',
      },
      {
        id: 'prune_weak',
        label: 'Use the Shears (Prune a weak card from deck)',
        outcomeDesc: 'Trimming clutter keeps your Seed Pouch crisp and reliable.',
        effect: 'prune_card',
      },
    ],
  },
  {
    id: 'buzzing_apiary',
    title: 'Friendly Wild Beehive',
    sprite: '/sprites/beehive.png',
    story:
      'A humming wild hive hangs over a clover meadow. The bees happily trade a Soil Relic for a polite nudge—or let you rest peacefully in the clover.',
    choices: [
      {
        id: 'trade_relic',
        label: 'Inspect the Clover Roots (+1 Soil Relic, Leader takes 4 dmg)',
        outcomeDesc: 'A few startled bees bump your nose, but you unearth a Soil Relic!',
        effect: 'gain_relic_risk',
      },
      {
        id: 'nap_clover',
        label: 'Nap in the Clover (+8 HP all, +10 Seeds)',
        outcomeDesc: 'A quiet sunbeam nap leaves your sanctuary crew refreshed and ready.',
        effect: 'heal_and_seeds',
      },
    ],
  },
];
