import { CARD_REGISTRY } from '../data/cards';
import {
  canPlayCard,
  getCropStage,
  getEffectiveCardCost,
  playCard,
} from './combat';
import type {
  BattleState,
  CardHoverPreview,
  CropStage,
  PreviewChip,
  RowIndex,
} from './types';

function pickPreviewRow(battle: BattleState, cardUid: string, explicitRow?: RowIndex): RowIndex | undefined {
  if (explicitRow !== undefined) return explicitRow;
  const card = battle.hand.find((c) => c.uid === cardUid);
  if (!card) return undefined;
  const def = CARD_REGISTRY[card.defId];
  if (!def) return undefined;
  if (def.targetRule === 'empty_plot') {
    return ([0, 1, 2] as RowIndex[]).find((r) => battle.plots[r] === null);
  }
  if (def.targetRule === 'any_plot') {
    return ([0, 1, 2] as RowIndex[]).find((r) => battle.plots[r] !== null);
  }
  if (def.targetRule === 'row') {
    return (
      ([0, 1, 2] as RowIndex[]).find((r) => battle.enemies.some((e) => e.alive && e.row === r)) ?? 0
    );
  }
  return undefined;
}

/**
 * Pure deterministic dry-run preview!
 * Clones the current battle state and checks exactly which crops ripen,
 * which animals strike, and which enemies swing if this card is played now.
 */
export function computeCardHoverPreview(
  battle: BattleState,
  cardUid: string,
  targetRow?: RowIndex
): CardHoverPreview {
  const card = battle.hand.find((c) => c.uid === cardUid);
  if (!card) {
    return {
      playable: false,
      reason: 'Card not found',
      costValue: 0,
      costLabel: '0',
      hitsDusk: false,
      cropsRipening: [],
      animalsTriggering: [],
      enemiesTriggering: [],
      chips: [],
    };
  }

  const costValue = getEffectiveCardCost(card);
  const costLabel = battle.mode === 'daylight_dial' ? `${costValue}h` : `${costValue} Sun`;
  const resolvedRow = pickPreviewRow(battle, cardUid, targetRow);
  const check = canPlayCard(battle, cardUid, resolvedRow);

  if (!check.ok) {
    return {
      playable: false,
      reason: check.reason,
      costValue,
      costLabel,
      hitsDusk: false,
      cropsRipening: [],
      animalsTriggering: [],
      enemiesTriggering: [],
      chips: check.reason ? [{ kind: 'warn', text: check.reason }] : [],
    };
  }

  const beforeStages = ([0, 1, 2] as RowIndex[]).map((r) => {
    const p = battle.plots[r];
    return p ? getCropStage(p) : null;
  });
  const beforeDay = battle.day;
  const beforeEnemyAttacks = new Map(battle.enemies.map((e) => [e.uid, e.attacksDone]));
  const beforeAnimalTimers = new Map(battle.animals.map((a) => [a.uid, a.timer]));

  // Clone cleanly via JSON so Vue reactive proxies never trigger DataCloneError
  const sim = JSON.parse(JSON.stringify(battle)) as BattleState;
  playCard(sim, cardUid, resolvedRow, () => 0.42);

  const hitsDusk = sim.day > beforeDay;
  const cropsRipening: { row: RowIndex; name: string; newStage: CropStage }[] = [];
  for (const r of [0, 1, 2] as RowIndex[]) {
    const afterCrop = sim.plots[r];
    if (!afterCrop) continue;
    const afterStage = getCropStage(afterCrop);
    if (beforeStages[r] !== null && afterStage !== beforeStages[r]) {
      cropsRipening.push({ row: r, name: afterCrop.name, newStage: afterStage });
    }
  }

  const animalsTriggering: { uid: string; name: string; row: RowIndex }[] = [];
  for (const a of sim.animals) {
    if (a.row === null || a.spooked) continue;
    const prevTimer = beforeAnimalTimers.get(a.uid);
    if (prevTimer !== undefined && battle.mode === 'daylight_dial') {
      const def = CARD_REGISTRY[card.defId];
      const rewind = def?.action?.rewindDial ?? 0;
      const netTicks = Math.max(0, costValue - rewind) + (def?.action?.tickAllAnimals ?? 0);
      if (prevTimer <= netTicks) {
        animalsTriggering.push({ uid: a.uid, name: a.name, row: a.row });
      }
    }
  }

  const enemiesTriggering: CardHoverPreview['enemiesTriggering'] = [];
  for (const e of sim.enemies) {
    const prevAttacks = beforeEnemyAttacks.get(e.uid) ?? 0;
    if (e.attacksDone > prevAttacks) {
      enemiesTriggering.push({
        uid: e.uid,
        name: e.name,
        row: e.row,
        damage: e.attackDamage,
        arc: e.attackArc,
      });
    }
  }

  const chips: PreviewChip[] = [];
  for (const c of cropsRipening) {
    chips.push({
      kind: 'good',
      text: `${c.newStage === 'heirloom' ? '✨' : '🌿'} ${c.name} → ${c.newStage === 'heirloom' ? 'Heirloom!' : 'Ripe!'}`,
    });
  }
  for (const a of animalsTriggering) {
    chips.push({
      kind: 'good',
      text: `🐾 ${a.name} attacks!`,
    });
  }
  for (const e of enemiesTriggering) {
    chips.push({
      kind: 'danger',
      text: `⚠️ ${e.name} ${e.arc === 'lobbed' ? 'lobs' : e.arc === 'sweep' ? 'sweeps' : 'swings'} (${e.damage})!`,
    });
  }
  if (hitsDusk && battle.mode === 'daylight_dial') {
    chips.push({
      kind: 'warn',
      text: '🌇 Triggers Dusk → Next Dawn',
    });
  }
  if (chips.length === 0 && battle.mode === 'daylight_dial') {
    chips.push({
      kind: 'good',
      text: `☀️ Advances Dial +${costValue}h safely`,
    });
  }

  return {
    playable: true,
    costValue,
    costLabel,
    hitsDusk,
    cropsRipening,
    animalsTriggering,
    enemiesTriggering,
    chips,
  };
}
