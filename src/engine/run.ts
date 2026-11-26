import { ANIMAL_BLUEPRINTS } from '../data/animals';
import { CARD_REGISTRY, REWARD_CARD_POOL } from '../data/cards';
import { WILD_EVENTS } from '../data/events';
import { ALL_RELIC_IDS, RELIC_REGISTRY } from '../data/relics';
import { ALL_SCION_IDS, SCION_REGISTRY } from '../data/scions';
import { SEASON_CONFIGS } from '../data/seasons';
import {
  advanceWindowsillGrowth,
  evaluateSanctuaryUnlocks,
  recordDiscovery,
  saveSanctuaryMeta,
} from './sanctuary';
import type {
  BattleState,
  DeckCard,
  GameMode,
  MarketItem,
  RewardState,
  RunAnimal,
  RunState,
  SanctuaryMeta,
  ScionId,
  SeasonId,
  TrailNode,
} from './types';

const RUN_STORAGE_KEY = 'meadowbreak_active_run_v1';
export const MAX_SCIONS_PER_TARGET = 2;

let runUidCounter = 1;
function makeUid(prefix: string): string {
  runUidCounter += 1;
  return `${prefix}_${runUidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function pickRandomDistinct<T>(pool: readonly T[], count: number, rng = Math.random): T[] {
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

export function loadSavedRun(): RunState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(RUN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RunState;
  } catch {
    return null;
  }
}

export function saveRun(run: RunState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(run));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedRun(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(RUN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function createDeckCard(defId: string, scionIds: ScionId[] = []): DeckCard {
  return {
    uid: makeUid(`card_${defId}`),
    defId,
    scionIds: [...scionIds],
  };
}

export function createRunAnimal(
  blueprintId: string,
  role: 'leader' | 'companion',
  bonusMaxHp = 0
): RunAnimal {
  const bp = ANIMAL_BLUEPRINTS[blueprintId];
  if (!bp) throw new Error(`Unknown animal blueprint: ${blueprintId}`);
  const maxHp = bp.maxHp + bonusMaxHp;
  return {
    uid: makeUid(`animal_${bp.id}`),
    blueprintId: bp.id,
    name: bp.name,
    title: bp.title,
    sprite: bp.sprite,
    role,
    hp: maxHp,
    maxHp,
    timerMax: bp.timerMax,
    attackDamage: bp.attackDamage,
    passiveKind: bp.passiveKind,
    passiveName: bp.passiveName,
    passiveDesc: bp.passiveDesc,
    scionIds: [],
    crated: false,
  };
}

export function createSpringTrailNodes(): TrailNode[] {
  return [
    {
      id: 'n0',
      stage: 0,
      lane: 0,
      type: 'skirmish',
      name: 'Sunlit Vegetable Patch',
      subtitle: 'Skirmish — Defend your opening sprouts from farmhands.',
      encounterId: 'skirmish_patch',
      nextIds: ['n1a', 'n1b'],
      completed: false,
    },
    {
      id: 'n1a',
      stage: 1,
      lane: 0,
      type: 'barn_rescue',
      name: 'Old Barn Padlock Raid',
      subtitle: 'Barn Rescue — Smash the Burlap Cage to free a Sanctuary Companion!',
      encounterId: 'barn_rescue',
      nextIds: ['n2a', 'n2b'],
      completed: false,
    },
    {
      id: 'n1b',
      stage: 1,
      lane: 1,
      type: 'event',
      name: 'Wild Patch Crossing',
      subtitle: 'Story Event — A cozy risk/reward encounter in the clover.',
      nextIds: ['n2a', 'n2b'],
      completed: false,
    },
    {
      id: 'n2a',
      stage: 2,
      lane: 0,
      type: 'market',
      name: 'Compost Market',
      subtitle: 'Safe Shop — Spend Seeds on Seed Packets, Washi Scions, Relics & Pruning.',
      nextIds: ['n3a', 'n3b'],
      completed: false,
    },
    {
      id: 'n2b',
      stage: 2,
      lane: 1,
      type: 'graft_bench',
      name: 'The Grafting Bench',
      subtitle: 'Rest Stop — Water (+8 HP all), tape Washi Scions, or Prune a card.',
      nextIds: ['n3a', 'n3b'],
      completed: false,
    },
    {
      id: 'n3a',
      stage: 3,
      lane: 0,
      type: 'skirmish',
      name: 'Hedgerow Patrol',
      subtitle: 'Skirmish — Watch for Pesticide Pete & Straw Crows lobbing over cover!',
      encounterId: 'skirmish_hedgerow',
      nextIds: ['n4'],
      completed: false,
    },
    {
      id: 'n3b',
      stage: 3,
      lane: 1,
      type: 'elite',
      name: 'Tool Shed Ambush',
      subtitle: 'Elite Fight — Face the Rusty Mower for a guaranteed Soil Relic & Scion!',
      encounterId: 'elite_shed',
      nextIds: ['n4'],
      completed: false,
    },
    {
      id: 'n4',
      stage: 4,
      lane: 0,
      type: 'boss',
      name: "Captain Scarecrow's Stand",
      subtitle: 'Spring Season Boss — Stop the straw warden & his Straw Crows!',
      encounterId: 'boss_scarecrow',
      nextIds: [],
      completed: false,
    },
  ];
}

export function createNewRun(
  meta: SanctuaryMeta,
  opts: {
    leaderId: string;
    allyPouchId?: string | null;
    mode: GameMode;
    seasonId?: SeasonId;
  }
): RunState {
  const seasonId = opts.seasonId ?? 'spring';
  const season = SEASON_CONFIGS[seasonId];
  const leaderBp = ANIMAL_BLUEPRINTS[opts.leaderId] ?? ANIMAL_BLUEPRINTS.stitch;
  const lunchbox = meta.packedLunchbox;

  const leader = createRunAnimal(leaderBp.id, 'leader', lunchbox?.bonusMaxHp ?? 0);

  // Build starter deck (Leader starter + optional 2 cards from Ally Seed Pouch!)
  const starterIds = [...(leaderBp.starterDeckIds ?? ANIMAL_BLUEPRINTS.stitch.starterDeckIds!)];
  if (opts.allyPouchId && opts.allyPouchId !== leaderBp.id) {
    const allyBp = ANIMAL_BLUEPRINTS[opts.allyPouchId];
    if (allyBp) {
      starterIds.push(...allyBp.pouchCardIds.slice(0, 2));
    }
  }
  if (lunchbox?.extraCardDefId && CARD_REGISTRY[lunchbox.extraCardDefId]) {
    starterIds.push(lunchbox.extraCardDefId);
  }

  const deck = starterIds.map((id) => createDeckCard(id));
  for (const id of starterIds) {
    recordDiscovery(meta, 'card', id);
  }

  const scionInventory: ScionId[] = [];
  if (lunchbox?.starterScionId) {
    scionInventory.push(lunchbox.starterScionId);
    recordDiscovery(meta, 'scion', lunchbox.starterScionId);
  }

  const activeLunchboxLabel = lunchbox ? `${lunchbox.name}: ${lunchbox.desc}` : null;
  // Consume packed lunchbox when heading out!
  if (lunchbox) {
    meta.packedLunchbox = null;
    saveSanctuaryMeta(meta);
  }

  return {
    id: makeUid('run'),
    mode: opts.mode,
    seasonId,
    seasonName: season.name,
    leaderId: leaderBp.id,
    allyPouchId: opts.allyPouchId ?? null,
    nodes: createSpringTrailNodes(),
    currentNodeId: null,
    completedNodeIds: [],
    animals: [leader],
    deck,
    scionInventory,
    relicIds: [],
    seeds: 10 + (lunchbox?.bonusSeeds ?? 0),
    battlesWon: 0,
    enemiesDefeated: 0,
    heirloomsHarvested: 0,
    companionsRescued: 0,
    activeLunchboxLabel,
    pendingReward: null,
    pendingMarket: null,
    pendingEvent: null,
    pendingBenchUsed: false,
    status: 'map',
  };
}

export function getAvailableNextNodeIds(run: RunState): string[] {
  if (run.completedNodeIds.length === 0) return ['n0'];
  const lastId = run.completedNodeIds[run.completedNodeIds.length - 1];
  const lastNode = run.nodes.find((n) => n.id === lastId);
  if (!lastNode) return [];
  return lastNode.nextIds.filter((id) => !run.completedNodeIds.includes(id));
}

function markNodeCompleted(run: RunState, nodeId: string): void {
  const node = run.nodes.find((n) => n.id === nodeId);
  if (node) node.completed = true;
  if (!run.completedNodeIds.includes(nodeId)) {
    run.completedNodeIds.push(nodeId);
  }
}

export function generateMarketInventory(run: RunState, rng = Math.random): MarketItem[] {
  const cards = pickRandomDistinct(REWARD_CARD_POOL, 2, rng);
  const scions = pickRandomDistinct(ALL_SCION_IDS, 2, rng);
  const availableRelics = ALL_RELIC_IDS.filter((id) => !run.relicIds.includes(id));
  const relicPick = pickRandomDistinct(availableRelics, 1, rng)[0];

  const items: MarketItem[] = [];
  cards.forEach((cid, i) => {
    const c = CARD_REGISTRY[cid];
    items.push({
      id: `m_card_${i}_${cid}`,
      kind: 'card',
      title: c.name,
      desc: c.description,
      cost: c.rarity === 'rare' ? 14 : 9,
      cardDefId: cid,
      purchased: false,
    });
  });

  scions.forEach((sid, i) => {
    const s = SCION_REGISTRY[sid];
    items.push({
      id: `m_scion_${i}_${sid}`,
      kind: 'scion',
      title: `${s.icon} ${s.name}`,
      desc: s.cardSummary,
      cost: 11,
      scionId: sid,
      purchased: false,
    });
  });

  if (relicPick) {
    const r = RELIC_REGISTRY[relicPick];
    items.push({
      id: `m_relic_${relicPick}`,
      kind: 'relic',
      title: `${r.icon} ${r.name}`,
      desc: r.description,
      cost: 16,
      relicId: relicPick,
      purchased: false,
    });
  }

  items.push(
    {
      id: 'm_heal',
      kind: 'heal',
      title: '🌿 Compost Spa (+8 HP All)',
      desc: 'Restore +8 HP to every Animal in your Sanctuary crew.',
      cost: 7,
      purchased: false,
    },
    {
      id: 'm_prune',
      kind: 'prune',
      title: '✂️ Prune a Card',
      desc: 'Remove 1 unwanted card from your deck to keep draws snappy.',
      cost: 8,
      purchased: false,
    }
  );

  return items;
}

export function enterNonBattleNode(run: RunState, nodeId: string, rng = Math.random): boolean {
  const node = run.nodes.find((n) => n.id === nodeId);
  if (!node) return false;
  run.currentNodeId = nodeId;

  if (node.type === 'market') {
    run.pendingMarket = generateMarketInventory(run, rng);
    run.status = 'market';
    markNodeCompleted(run, nodeId);
    return true;
  }
  if (node.type === 'graft_bench') {
    run.pendingBenchUsed = false;
    run.status = 'graft_bench';
    markNodeCompleted(run, nodeId);
    return true;
  }
  if (node.type === 'event') {
    const ev = WILD_EVENTS[Math.floor(rng() * WILD_EVENTS.length)];
    run.pendingEvent = { event: ev, resolvedText: null };
    run.status = 'event';
    markNodeCompleted(run, nodeId);
    return true;
  }
  return false;
}

export function buyMarketItem(
  run: RunState,
  meta: SanctuaryMeta,
  itemId: string,
  pruneCardUid?: string
): boolean {
  if (!run.pendingMarket) return false;
  const item = run.pendingMarket.find((i) => i.id === itemId && !i.purchased);
  if (!item || run.seeds < item.cost) return false;

  if (item.kind === 'card' && item.cardDefId) {
    run.deck.push(createDeckCard(item.cardDefId));
    recordDiscovery(meta, 'card', item.cardDefId);
  } else if (item.kind === 'scion' && item.scionId) {
    run.scionInventory.push(item.scionId);
    recordDiscovery(meta, 'scion', item.scionId);
  } else if (item.kind === 'relic' && item.relicId) {
    if (!run.relicIds.includes(item.relicId)) {
      run.relicIds.push(item.relicId);
      recordDiscovery(meta, 'relic', item.relicId);
    }
  } else if (item.kind === 'heal') {
    for (const a of run.animals) {
      a.hp = Math.min(a.maxHp, a.hp + 8);
    }
  } else if (item.kind === 'prune') {
    if (!pruneCardUid || run.deck.length <= 5) return false;
    const idx = run.deck.findIndex((c) => c.uid === pruneCardUid);
    if (idx < 0) return false;
    run.deck.splice(idx, 1);
  }

  run.seeds -= item.cost;
  item.purchased = true;
  saveSanctuaryMeta(meta);
  return true;
}

export function resolveWildEventChoice(
  run: RunState,
  meta: SanctuaryMeta,
  choiceId: string,
  pruneCardUid?: string,
  rng = Math.random
): boolean {
  if (!run.pendingEvent || run.pendingEvent.resolvedText) return false;
  const choice = run.pendingEvent.event.choices.find((c) => c.id === choiceId);
  if (!choice) return false;

  const leader = run.animals.find((a) => a.role === 'leader');

  switch (choice.effect) {
    case 'heal_and_seeds': {
      for (const a of run.animals) {
        a.hp = Math.min(a.maxHp, a.hp + 8);
      }
      run.seeds += 10;
      run.pendingEvent.resolvedText = `${choice.outcomeDesc} (+8 HP all, +10 Seeds)`;
      break;
    }
    case 'free_scion_take_dmg': {
      if (leader) leader.hp = Math.max(1, leader.hp - 3);
      const scion = pickRandomDistinct(ALL_SCION_IDS, 1, rng)[0];
      run.scionInventory.push(scion);
      recordDiscovery(meta, 'scion', scion);
      run.pendingEvent.resolvedText = `${choice.outcomeDesc} Gained ${SCION_REGISTRY[scion].icon} ${SCION_REGISTRY[scion].name}!`;
      break;
    }
    case 'gain_rare_card': {
      const rares = REWARD_CARD_POOL.filter((id) => CARD_REGISTRY[id].rarity === 'rare');
      const cardId = pickRandomDistinct(rares.length > 0 ? rares : REWARD_CARD_POOL, 1, rng)[0];
      run.deck.push(createDeckCard(cardId));
      recordDiscovery(meta, 'card', cardId);
      run.pendingEvent.resolvedText = `${choice.outcomeDesc} Added ${CARD_REGISTRY[cardId].name} to your Seed Pouch!`;
      break;
    }
    case 'prune_card': {
      if (!pruneCardUid || run.deck.length <= 5) return false;
      const idx = run.deck.findIndex((c) => c.uid === pruneCardUid);
      if (idx < 0) return false;
      const removed = run.deck.splice(idx, 1)[0];
      run.pendingEvent.resolvedText = `${choice.outcomeDesc} Pruned ${CARD_REGISTRY[removed.defId]?.name ?? 'card'} from your deck.`;
      break;
    }
    case 'gain_relic_risk': {
      if (leader) leader.hp = Math.max(1, leader.hp - 4);
      const pool = ALL_RELIC_IDS.filter((id) => !run.relicIds.includes(id));
      const relicId = pickRandomDistinct(pool, 1, rng)[0];
      if (relicId) {
        run.relicIds.push(relicId);
        recordDiscovery(meta, 'relic', relicId);
        run.pendingEvent.resolvedText = `${choice.outcomeDesc} Found ${RELIC_REGISTRY[relicId].icon} ${RELIC_REGISTRY[relicId].name}!`;
      } else {
        run.seeds += 14;
        run.pendingEvent.resolvedText = `${choice.outcomeDesc} Found +14 Seeds!`;
      }
      break;
    }
  }

  saveSanctuaryMeta(meta);
  return true;
}

export function useGraftBenchWater(run: RunState): boolean {
  if (run.pendingBenchUsed) return false;
  for (const a of run.animals) {
    a.hp = Math.min(a.maxHp, a.hp + 8);
  }
  run.pendingBenchUsed = true;
  return true;
}

export function useGraftBenchPrune(run: RunState, cardUid: string): boolean {
  if (run.pendingBenchUsed || run.deck.length <= 5) return false;
  const idx = run.deck.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return false;
  run.deck.splice(idx, 1);
  run.pendingBenchUsed = true;
  return true;
}

export function useGraftBenchFreeScion(run: RunState, meta: SanctuaryMeta, rng = Math.random): ScionId | null {
  if (run.pendingBenchUsed) return null;
  const scion = pickRandomDistinct(ALL_SCION_IDS, 1, rng)[0];
  run.scionInventory.push(scion);
  recordDiscovery(meta, 'scion', scion);
  saveSanctuaryMeta(meta);
  run.pendingBenchUsed = true;
  return scion;
}

export function attachScionToCard(
  run: RunState,
  scionIndex: number,
  cardUid: string
): boolean {
  const scionId = run.scionInventory[scionIndex];
  if (!scionId) return false;
  const card = run.deck.find((c) => c.uid === cardUid);
  if (!card) return false;
  if (card.scionIds.length >= MAX_SCIONS_PER_TARGET || card.scionIds.includes(scionId)) return false;

  const def = CARD_REGISTRY[card.defId];
  if (scionId === 'perennial_root' && def?.kind !== 'seed') return false;

  card.scionIds.push(scionId);
  run.scionInventory.splice(scionIndex, 1);
  return true;
}

export function attachScionToAnimal(
  run: RunState,
  scionIndex: number,
  animalUid: string
): boolean {
  const scionId = run.scionInventory[scionIndex];
  if (!scionId) return false;
  const scionDef = SCION_REGISTRY[scionId];
  if (!scionDef || scionDef.canAttachTo === 'card') return false;
  const animal = run.animals.find((a) => a.uid === animalUid);
  if (!animal) return false;
  if (animal.scionIds.length >= MAX_SCIONS_PER_TARGET || animal.scionIds.includes(scionId)) return false;

  animal.scionIds.push(scionId);
  if (scionId === 'pumpkin_rind') {
    animal.maxHp += 4;
    animal.hp += 4;
  } else if (scionId === 'bramble_thorns') {
    animal.maxHp += 3;
    animal.hp += 3;
  }
  run.scionInventory.splice(scionIndex, 1);
  return true;
}

export function applyBattleOutcomeToRun(
  run: RunState,
  battle: BattleState,
  meta: SanctuaryMeta,
  rng = Math.random
): string[] {
  // Sync animal HP back to run state
  for (const ba of battle.animals) {
    const existing = run.animals.find((ra) => ra.uid === ba.uid);
    if (existing) {
      existing.hp = Math.max(1, Math.min(existing.maxHp, ba.hp));
    }
  }

  run.enemiesDefeated += battle.enemiesDefeatedThisBattle;
  run.heirloomsHarvested += battle.heirloomsHarvestedThisBattle;
  meta.heirloomsHarvestedTotal += battle.heirloomsHarvestedThisBattle;

  let rescuedCompanionName: string | undefined;
  let rescuedCompanionSprite: string | undefined;

  if (battle.barnRescue?.freed) {
    const bpId = battle.barnRescue.companionBlueprintId;
    if (!run.animals.some((a) => a.blueprintId === bpId)) {
      const bp = ANIMAL_BLUEPRINTS[bpId];
      const newComp = createRunAnimal(bpId, 'companion');
      run.animals.push(newComp);
      // Add companion's 2 signature cards into run deck!
      for (const sigId of bp.signatureCardIds) {
        if (CARD_REGISTRY[sigId]) {
          run.deck.push(createDeckCard(sigId));
          recordDiscovery(meta, 'card', sigId);
        }
      }
      rescuedCompanionName = bp.name;
      rescuedCompanionSprite = bp.sprite;
      run.companionsRescued += 1;
      meta.companionsRescuedTotal += 1;
      if (!meta.rescuedAnimalIds.includes(bpId)) {
        meta.rescuedAnimalIds.push(bpId);
      }
    }
  }

  if (battle.status === 'defeat') {
    run.status = 'defeat';
    const consolation = Math.max(8, Math.floor(run.seeds / 2) + battle.enemiesDefeatedThisBattle * 2);
    meta.heirloomSeeds += consolation;
    meta.runsPlayed += 1;
    const unlocked = evaluateSanctuaryUnlocks(meta);
    saveSanctuaryMeta(meta);
    clearSavedRun();
    return unlocked;
  }

  // Victory!
  run.battlesWon += 1;
  meta.battlesWonTotal += 1;
  advanceWindowsillGrowth(meta, 1);

  const node = run.nodes.find((n) => n.id === battle.nodeId);
  if (node) markNodeCompleted(run, node.id);

  // Post-battle breather heal (+3 HP for all animals)
  for (const a of run.animals) {
    a.hp = Math.min(a.maxHp, a.hp + 3);
  }

  if (node?.type === 'boss') {
    run.seeds += 35;
    run.status = 'victory';
    meta.heirloomSeeds += Math.max(25, run.seeds);
    meta.runsPlayed += 1;
    meta.runsWon += 1;
    const unlocked = evaluateSanctuaryUnlocks(meta);
    saveSanctuaryMeta(meta);
    clearSavedRun();
    return unlocked;
  }

  const isElite = node?.type === 'elite';
  const seedsEarned = isElite ? 20 : node?.type === 'barn_rescue' ? 14 : 11;
  run.seeds += seedsEarned;

  const availableRelics = ALL_RELIC_IDS.filter((id) => !run.relicIds.includes(id));
  const grantsRelic = isElite && availableRelics.length > 0;

  const reward: RewardState = {
    seedsEarned,
    cardChoices: pickRandomDistinct(REWARD_CARD_POOL, 3, rng),
    scionChoices: pickRandomDistinct(ALL_SCION_IDS, isElite ? 3 : 2, rng),
    relicChoices: grantsRelic ? pickRandomDistinct(availableRelics, 3, rng) : [],
    claimedCard: false,
    claimedScion: false,
    claimedRelic: !grantsRelic,
    rescuedCompanionName,
    rescuedCompanionSprite,
  };

  run.pendingReward = reward;
  run.status = 'reward';
  const unlocked = evaluateSanctuaryUnlocks(meta);
  saveSanctuaryMeta(meta);
  return unlocked;
}

export function claimCardReward(run: RunState, meta: SanctuaryMeta, cardDefId: string): boolean {
  if (!run.pendingReward || run.pendingReward.claimedCard) return false;
  if (!run.pendingReward.cardChoices.includes(cardDefId)) return false;
  run.deck.push(createDeckCard(cardDefId));
  recordDiscovery(meta, 'card', cardDefId);
  saveSanctuaryMeta(meta);
  run.pendingReward.claimedCard = true;
  return true;
}

export function claimScionReward(run: RunState, meta: SanctuaryMeta, scionId: ScionId): boolean {
  if (!run.pendingReward || run.pendingReward.claimedScion) return false;
  if (!run.pendingReward.scionChoices.includes(scionId)) return false;
  run.scionInventory.push(scionId);
  recordDiscovery(meta, 'scion', scionId);
  saveSanctuaryMeta(meta);
  run.pendingReward.claimedScion = true;
  return true;
}

export function claimRelicReward(run: RunState, meta: SanctuaryMeta, relicId: string): boolean {
  if (!run.pendingReward || run.pendingReward.claimedRelic) return false;
  if (!run.pendingReward.relicChoices.includes(relicId)) return false;
  if (!run.relicIds.includes(relicId)) {
    run.relicIds.push(relicId);
    recordDiscovery(meta, 'relic', relicId);
    saveSanctuaryMeta(meta);
  }
  run.pendingReward.claimedRelic = true;
  return true;
}

export function returnToTrailMap(run: RunState): void {
  run.pendingReward = null;
  run.pendingMarket = null;
  run.pendingEvent = null;
  run.status = 'map';
}
