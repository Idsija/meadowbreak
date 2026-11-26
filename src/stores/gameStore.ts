import { reactive } from 'vue';
import { sfx } from '../audio/sfx';
import { SPRING_ENCOUNTERS } from '../data/enemies';
import {
  createBattleState,
  deployCompanionFromBench,
  harvestPlot,
  playCard,
  recallCompanionToBench,
  restUntilDawn,
  shiftAnimalRow,
} from '../engine/combat';
import {
  applyBattleOutcomeToRun,
  attachScionToAnimal,
  attachScionToCard,
  buyMarketItem,
  claimCardReward,
  claimRelicReward,
  claimScionReward,
  clearSavedRun,
  createNewRun,
  enterNonBattleNode,
  loadSavedRun,
  resolveWildEventChoice,
  returnToTrailMap,
  saveRun,
  useGraftBenchFreeScion,
  useGraftBenchPrune,
  useGraftBenchWater,
} from '../engine/run';
import {
  harvestWindowsillPot,
  loadSanctuaryMeta,
  plantWindowsillPot,
  saveSanctuaryMeta,
} from '../engine/sanctuary';
import type {
  BattleState,
  GameMode,
  RowIndex,
  RunState,
  SanctuaryMeta,
  ScionId,
  WindowsillSeedId,
} from '../engine/types';

export interface MeadowStore {
  screen: 'sanctuary' | 'run';
  meta: SanctuaryMeta;
  run: RunState | null;
  savedRunExists: boolean;
  battle: BattleState | null;
  muted: boolean;
  unlockedNotices: string[];
  bannerToast: string | null;
}

const existingRun = loadSavedRun();

export const gameStore = reactive<MeadowStore>({
  screen: 'sanctuary',
  meta: loadSanctuaryMeta(),
  run: null,
  savedRunExists: Boolean(existingRun && existingRun.status !== 'victory' && existingRun.status !== 'defeat'),
  battle: null,
  muted: sfx.isMuted(),
  unlockedNotices: [],
  bannerToast: null,
});

let toastTimer: ReturnType<typeof setTimeout> | null = null;
export function showToast(msg: string): void {
  gameStore.bannerToast = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    gameStore.bannerToast = null;
  }, 3200);
}

export function toggleAudioMute(): void {
  gameStore.muted = sfx.toggleMute();
}

export function plantSanctuaryPot(slot: 0 | 1 | 2, seedId: WindowsillSeedId): void {
  if (plantWindowsillPot(gameStore.meta, slot, seedId)) {
    sfx.sowSeed();
    showToast('Planted on your Sanctuary Windowsill — wins grow it!');
  }
}

export function harvestSanctuaryPot(slot: 0 | 1 | 2): void {
  const perk = harvestWindowsillPot(gameStore.meta, slot);
  if (perk) {
    sfx.harvest(true);
    showToast(`Packed ${perk.name} for your next run!`);
  }
}

export function startNewMeadowRun(
  leaderId: string,
  mode: GameMode,
  allyPouchId: string | null = null
): void {
  const run = createNewRun(gameStore.meta, {
    leaderId,
    allyPouchId,
    mode,
    seasonId: 'spring',
  });
  gameStore.run = run;
  gameStore.battle = null;
  gameStore.unlockedNotices = [];
  gameStore.screen = 'run';
  gameStore.savedRunExists = true;
  saveRun(run);
  sfx.dawnBell();
}

export function resumeSavedMeadowRun(): void {
  const loaded = loadSavedRun();
  if (!loaded) {
    gameStore.savedRunExists = false;
    return;
  }
  gameStore.run = loaded;
  gameStore.battle = null;
  gameStore.screen = 'run';
  sfx.cardPick();
}

export function returnToSanctuaryHub(): void {
  if (gameStore.run && gameStore.run.status !== 'victory' && gameStore.run.status !== 'defeat') {
    if (gameStore.run.status === 'battle') {
      gameStore.run.status = 'map';
    }
    saveRun(gameStore.run);
    gameStore.savedRunExists = true;
  } else {
    clearSavedRun();
    gameStore.savedRunExists = false;
  }
  gameStore.battle = null;
  gameStore.screen = 'sanctuary';
  saveSanctuaryMeta(gameStore.meta);
}

export function enterTrailNode(nodeId: string): void {
  const run = gameStore.run;
  if (!run) return;
  const node = run.nodes.find((n) => n.id === nodeId);
  if (!node) return;

  if (node.type === 'market' || node.type === 'graft_bench' || node.type === 'event') {
    enterNonBattleNode(run, nodeId);
    saveRun(run);
    sfx.cardPick();
    return;
  }

  const encId = node.encounterId ?? 'skirmish_patch';
  const encounter = SPRING_ENCOUNTERS[encId] ?? SPRING_ENCOUNTERS.skirmish_patch;
  run.currentNodeId = nodeId;
  run.status = 'battle';
  gameStore.battle = createBattleState(run, nodeId, encounter);
  saveRun(run);
  sfx.dawnBell();
}

function syncIfBattleFinished(): void {
  const battle = gameStore.battle;
  const run = gameStore.run;
  if (!battle || !run || battle.status === 'playing') return;

  const unlocked = applyBattleOutcomeToRun(run, battle, gameStore.meta);
  if (unlocked.length > 0) {
    gameStore.unlockedNotices.push(...unlocked);
    showToast(`🎉 Unlocked in Sanctuary: ${unlocked.join(', ')}!`);
  }
  if (battle.status === 'victory') {
    sfx.victoryFanfare();
  }
  if (run.status === 'victory' || run.status === 'defeat') {
    gameStore.savedRunExists = false;
  } else {
    saveRun(run);
  }
}

export function playBattleCard(cardUid: string, targetRow?: RowIndex): boolean {
  const battle = gameStore.battle;
  if (!battle) return false;
  const card = battle.hand.find((c) => c.uid === cardUid);
  const ok = playCard(battle, cardUid, targetRow);
  if (ok) {
    if (card?.defId.endsWith('_seed')) {
      sfx.sowSeed();
    } else {
      sfx.actionBonk();
    }
    syncIfBattleFinished();
  }
  return ok;
}

export function harvestBattlePlot(row: RowIndex): boolean {
  const battle = gameStore.battle;
  if (!battle) return false;
  const crop = battle.plots[row];
  const wasHeirloom = Boolean(crop && crop.ticks >= crop.heirloomAt);
  const ok = harvestPlot(battle, row);
  if (ok) {
    sfx.harvest(wasHeirloom);
    syncIfBattleFinished();
  }
  return ok;
}

export function shiftBattleAnimal(animalUid: string, targetRow: RowIndex): boolean {
  const battle = gameStore.battle;
  if (!battle) return false;
  const ok = shiftAnimalRow(battle, animalUid, targetRow);
  if (ok) sfx.cardPick();
  return ok;
}

export function recallBattleCompanion(animalUid: string): boolean {
  const battle = gameStore.battle;
  if (!battle) return false;
  const ok = recallCompanionToBench(battle, animalUid);
  if (ok) sfx.cardPick();
  return ok;
}

export function deployBattleCompanion(animalUid: string, targetRow: RowIndex): boolean {
  const battle = gameStore.battle;
  if (!battle) return false;
  const ok = deployCompanionFromBench(battle, animalUid, targetRow);
  if (ok) sfx.cardPick();
  return ok;
}

export function endBattleDay(): void {
  const battle = gameStore.battle;
  if (!battle) return;
  restUntilDawn(battle);
  sfx.dawnBell();
  syncIfBattleFinished();
}

export function leaveFinishedBattle(): void {
  gameStore.battle = null;
}

export function pickRewardCard(cardDefId: string): void {
  if (!gameStore.run) return;
  if (claimCardReward(gameStore.run, gameStore.meta, cardDefId)) {
    sfx.cardPick();
    saveRun(gameStore.run);
  }
}

export function pickRewardScion(scionId: ScionId): void {
  if (!gameStore.run) return;
  if (claimScionReward(gameStore.run, gameStore.meta, scionId)) {
    sfx.tapeGraft();
    saveRun(gameStore.run);
  }
}

export function pickRewardRelic(relicId: string): void {
  if (!gameStore.run) return;
  if (claimRelicReward(gameStore.run, gameStore.meta, relicId)) {
    sfx.harvest(true);
    saveRun(gameStore.run);
  }
}

export function tapeScionOnCard(scionIndex: number, cardUid: string): boolean {
  if (!gameStore.run) return false;
  const ok = attachScionToCard(gameStore.run, scionIndex, cardUid);
  if (ok) {
    sfx.tapeGraft();
    saveRun(gameStore.run);
    showToast('Taped Washi Scion onto Seed Packet!');
  }
  return ok;
}

export function tapeScionOnAnimal(scionIndex: number, animalUid: string): boolean {
  if (!gameStore.run) return false;
  const ok = attachScionToAnimal(gameStore.run, scionIndex, animalUid);
  if (ok) {
    sfx.tapeGraft();
    saveRun(gameStore.run);
    showToast('Taped Washi Scion onto Sanctuary Animal!');
  }
  return ok;
}

export function purchaseMarketItem(itemId: string, pruneCardUid?: string): boolean {
  if (!gameStore.run) return false;
  const ok = buyMarketItem(gameStore.run, gameStore.meta, itemId, pruneCardUid);
  if (ok) {
    sfx.cardPick();
    saveRun(gameStore.run);
  }
  return ok;
}

export function pickWildEvent(choiceId: string, pruneCardUid?: string): boolean {
  if (!gameStore.run) return false;
  const ok = resolveWildEventChoice(gameStore.run, gameStore.meta, choiceId, pruneCardUid);
  if (ok) {
    sfx.cardPick();
    saveRun(gameStore.run);
  }
  return ok;
}

export function benchWaterAll(): void {
  if (!gameStore.run) return;
  if (useGraftBenchWater(gameStore.run)) {
    sfx.harvest(false);
    saveRun(gameStore.run);
    showToast('Cool watering restored +8 HP to all Animals!');
  }
}

export function benchCraftScion(): void {
  if (!gameStore.run) return;
  const gained = useGraftBenchFreeScion(gameStore.run, gameStore.meta);
  if (gained) {
    sfx.tapeGraft();
    saveRun(gameStore.run);
    showToast('Crafted a fresh Washi-Tape Scion! Tape it onto any Card or Animal below.');
  }
}

export function benchPruneCard(cardUid: string): void {
  if (!gameStore.run) return;
  if (useGraftBenchPrune(gameStore.run, cardUid)) {
    sfx.cardPick();
    saveRun(gameStore.run);
    showToast('Pruned card cleanly from your Seed Pouch.');
  }
}

export function continueToTrailMap(): void {
  if (!gameStore.run) return;
  returnToTrailMap(gameStore.run);
  gameStore.battle = null;
  saveRun(gameStore.run);
  sfx.cardPick();
}
