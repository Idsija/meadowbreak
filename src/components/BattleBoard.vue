<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { CARD_REGISTRY } from '../data/cards';
import { RELIC_REGISTRY } from '../data/relics';
import { SCION_REGISTRY } from '../data/scions';
import {
  canPlayCard,
  getAnimalAtRow,
  getCropStage,
  getEffectiveCardCost,
} from '../engine/combat';
import { computeCardHoverPreview } from '../engine/preview';
import type { BattleAnimal, BattleEnemy, DeckCard, PlantedCrop, RowIndex } from '../engine/types';
import {
  deployBattleCompanion,
  endBattleDay,
  gameStore,
  harvestBattlePlot,
  leaveFinishedBattle,
  playBattleCard,
  recallBattleCompanion,
  shiftBattleAnimal,
  toggleAudioMute,
} from '../stores/gameStore';
import CraftIcon from './CraftIcon.vue';
import SeedCard from './SeedCard.vue';

const battle = computed(() => gameStore.battle!);
const rows: RowIndex[] = [0, 1, 2];

// Selection & hover states
const selectedCardUid = ref<string | null>(null);
const hoveredCardUid = ref<string | null>(null);
const hoveredRow = ref<RowIndex | undefined>(undefined);
const shiftingAnimalUid = ref<string | null>(null);
const deployingAnimalUid = ref<string | null>(null);
const showLog = ref(false);
const showDeckPeek = ref<'draw' | 'discard' | null>(null);

// ===== POINTER DRAG-AND-DROP (Cards + Animal Row Shifting) =====
interface CardDragState {
  card: DeckCard;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  x: number;
  y: number;
  vx: number;
  active: boolean;
  dropPlot: RowIndex | null;
  dropRow: RowIndex | null;
  overArena: boolean;
}

interface AnimalDragState {
  animalUid: string;
  name: string;
  sprite: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  targetRow: RowIndex | null;
}

const cardDrag = ref<CardDragState | null>(null);
const animalDrag = ref<AnimalDragState | null>(null);

// ===== COMBAT JUICE: FLOATING NUMBERS, LUNGES, HIT SHAKES, SPROUT POPS, BOLTS =====
interface FloatingPop {
  id: string;
  text: string;
  tone: string;
  row: RowIndex;
  side: 'plot' | 'animal' | 'enemy';
  offsetX: number;
  offsetY: number;
}

const floatingPops = ref<FloatingPop[]>([]);
const shakingUids = ref<Set<string>>(new Set());
const lungingUids = ref<Set<string>>(new Set());
const sproutingRows = ref<Set<RowIndex>>(new Set());
const boltRows = ref<Set<RowIndex>>(new Set());

let popSeq = 1;
const seenCueIds = new Set<string>();
const prevUnitHp = new Map<string, number>();
const prevEnemyAttacks = new Map<string, number>();
const prevAnimalTimers = new Map<string, number>();
const prevPlotState = new Map<RowIndex, { uid: string; ticks: number; family: string } | null>([
  [0, null],
  [1, null],
  [2, null],
]);

function triggerTimedSet<T>(target: { value: Set<T> }, key: T, ms: number): void {
  const next = new Set(target.value);
  next.add(key);
  target.value = next;
  setTimeout(() => {
    const after = new Set(target.value);
    after.delete(key);
    target.value = after;
  }, ms);
}

function spawnFloat(text: string, tone: string, row: RowIndex, side: 'plot' | 'animal' | 'enemy'): void {
  const id = `fp_${++popSeq}`;
  const sameSpotCount = floatingPops.value.filter((p) => p.row === row && p.side === side).length;
  const offsetX = sameSpotCount % 2 === 0 ? -8 : 12;
  const offsetY = sameSpotCount * 24;
  floatingPops.value.push({ id, text, tone, row, side, offsetX, offsetY });
  setTimeout(() => {
    floatingPops.value = floatingPops.value.filter((p) => p.id !== id);
  }, 950);
}

function syncSnapshots(): void {
  const b = battle.value;
  if (!b) return;

  // 1. Spawn floating popups for new visual cues!
  for (const cue of b.recentCues) {
    if (seenCueIds.has(cue.id)) continue;
    seenCueIds.add(cue.id);
    if (cue.row !== undefined && (cue.side === 'plot' || cue.side === 'animal' || cue.side === 'enemy')) {
      spawnFloat(cue.text, cue.tone, cue.row, cue.side);
    }
  }

  // 2. Detect Animal HP drops & Timer attacks (lunge right!)
  for (const a of b.animals) {
    const oldHp = prevUnitHp.get(a.uid);
    if (oldHp !== undefined && a.hp < oldHp) {
      triggerTimedSet(shakingUids, a.uid, 380);
    }
    prevUnitHp.set(a.uid, a.hp);

    const oldTimer = prevAnimalTimers.get(a.uid);
    if (oldTimer !== undefined && oldTimer === 1 && a.timer === a.timerMax && a.row !== null) {
      triggerTimedSet(lungingUids, a.uid, 380);
    }
    prevAnimalTimers.set(a.uid, a.timer);
  }

  // 3. Detect Enemy HP drops (shake!) & attacks (lunge left!)
  for (const e of b.enemies) {
    const oldHp = prevUnitHp.get(e.uid);
    if (oldHp !== undefined && e.hp < oldHp) {
      triggerTimedSet(shakingUids, e.uid, 380);
    }
    prevUnitHp.set(e.uid, e.hp);

    const oldAtk = prevEnemyAttacks.get(e.uid);
    if (oldAtk !== undefined && e.attacksDone > oldAtk) {
      triggerTimedSet(lungingUids, e.uid, 420);
    }
    prevEnemyAttacks.set(e.uid, e.attacksDone);
  }

  // 4. Detect Soil Plot sowing, ripening (sprout pop!) & Revolt harvest bolts!
  for (const r of rows) {
    const cur = b.plots[r];
    const prev = prevPlotState.get(r) ?? null;
    if (cur && (!prev || prev.uid !== cur.uid || cur.ticks > prev.ticks)) {
      triggerTimedSet(sproutingRows, r, 420);
    }
    if (prev && (!cur || (cur.uid === prev.uid && cur.ticks < prev.ticks))) {
      if (prev.family === 'revolt') {
        triggerTimedSet(boltRows, r, 460);
      }
    }
    prevPlotState.set(r, cur ? { uid: cur.uid, ticks: cur.ticks, family: cur.cropFamily } : null);
  }
}

watch(
  () => [
    battle.value.recentCues.length,
    battle.value.recentCues[battle.value.recentCues.length - 1]?.id,
    battle.value.dialHours,
    battle.value.sunlight,
    battle.value.day,
    battle.value.plots.map((p) => (p ? `${p.uid}:${p.ticks}:${p.hp}` : 'empty')).join('|'),
    battle.value.enemies.map((e) => `${e.uid}:${e.hp}:${e.attacksDone}`).join('|'),
    battle.value.animals.map((a) => `${a.uid}:${a.hp}:${a.timer}:${a.row}`).join('|'),
  ],
  () => syncSnapshots(),
  { immediate: true }
);

// ===== COMPUTED ACTIVE CARD & LIVE PREVIEW =====
const activeCard = computed<DeckCard | undefined>(() => {
  if (cardDrag.value?.active) return cardDrag.value.card;
  if (selectedCardUid.value) return battle.value.hand.find((c) => c.uid === selectedCardUid.value);
  return undefined;
});

const activeDef = computed(() =>
  activeCard.value ? CARD_REGISTRY[activeCard.value.defId] : undefined
);

const previewCardUid = computed(() => {
  if (cardDrag.value?.active) return cardDrag.value.card.uid;
  return selectedCardUid.value ?? hoveredCardUid.value;
});

const previewTargetRow = computed<RowIndex | undefined>(() => {
  if (cardDrag.value?.active) {
    if (cardDrag.value.dropPlot !== null) return cardDrag.value.dropPlot;
    if (cardDrag.value.dropRow !== null) return cardDrag.value.dropRow;
  }
  return hoveredRow.value;
});

const hoverPreview = computed(() => {
  if (!previewCardUid.value) return null;
  return computeCardHoverPreview(battle.value, previewCardUid.value, previewTargetRow.value);
});

const triggeringEnemyIds = computed(
  () => new Set(hoverPreview.value?.enemiesTriggering.map((e) => e.uid) ?? [])
);
const triggeringAnimalIds = computed(
  () => new Set(hoverPreview.value?.animalsTriggering.map((a) => a.uid) ?? [])
);
const ripeningRows = computed(
  () => new Set(hoverPreview.value?.cropsRipening.map((c) => c.row) ?? [])
);

const previewDialEnd = computed(() => {
  if (!hoverPreview.value || !hoverPreview.value.playable || battle.value.mode !== 'daylight_dial') {
    return battle.value.dialHours;
  }
  return Math.min(battle.value.dialMax, battle.value.dialHours + hoverPreview.value.costValue);
});

const benchedAnimals = computed(() => battle.value.animals.filter((a) => a.row === null));
const hasSeedInHand = computed(() =>
  battle.value.hand.some((c) => CARD_REGISTRY[c.defId]?.kind === 'seed')
);

// Curved SVG targeting arrow path while dragging a targeted card
const targetingArrowPath = computed(() => {
  const d = cardDrag.value;
  if (!d || !d.active) return '';
  const x1 = d.originX;
  const y1 = d.originY;
  const x2 = d.x;
  const y2 = d.y;
  const cx = (x1 + x2) / 2;
  const cy = Math.min(y1, y2) - Math.max(50, Math.abs(x2 - x1) * 0.28);
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
});

const dragTargetValid = computed(() => {
  const d = cardDrag.value;
  if (!d || !d.active) return false;
  const def = CARD_REGISTRY[d.card.defId];
  if (!def) return false;
  if (def.targetRule === 'none') return d.overArena && canPlayCard(battle.value, d.card.uid).ok;
  if (def.targetRule === 'empty_plot' || def.targetRule === 'any_plot') {
    return d.dropPlot !== null && canPlayCard(battle.value, d.card.uid, d.dropPlot).ok;
  }
  if (def.targetRule === 'row') {
    return d.dropRow !== null && canPlayCard(battle.value, d.card.uid, d.dropRow).ok;
  }
  return false;
});

function animalInRow(row: RowIndex): BattleAnimal | undefined {
  return getAnimalAtRow(battle.value, row);
}

function enemiesInRow(row: RowIndex): BattleEnemy[] {
  return battle.value.enemies.filter((e) => e.alive && e.row === row);
}

function cropStageLabel(crop: PlantedCrop): string {
  const st = getCropStage(crop);
  if (st === 'heirloom') return '✨ Heirloom';
  if (st === 'ripe') return '🌿 Ripe';
  return '🌱 Sprout';
}

function cropHarvestSummary(crop: PlantedCrop): string {
  const def = CARD_REGISTRY[crop.cardDefId];
  const st = getCropStage(crop);
  return def?.stages?.[st]?.summary ?? 'Harvest';
}

function isCardPlayableAnywhere(card: DeckCard): boolean {
  const def = CARD_REGISTRY[card.defId];
  if (!def) return false;
  if (battle.value.mode === 'solar_cascade' && battle.value.sunlight < getEffectiveCardCost(card)) {
    return false;
  }
  if (def.targetRule === 'none') return canPlayCard(battle.value, card.uid).ok;
  return rows.some((r) => canPlayCard(battle.value, card.uid, r).ok);
}

function isPlotValidTarget(row: RowIndex): boolean {
  if (!activeCard.value || !activeDef.value) return false;
  if (activeDef.value.targetRule !== 'empty_plot' && activeDef.value.targetRule !== 'any_plot') {
    return false;
  }
  return canPlayCard(battle.value, activeCard.value.uid, row).ok;
}

function isRowValidTarget(row: RowIndex): boolean {
  if (!activeCard.value || !activeDef.value) return false;
  if (activeDef.value.targetRule !== 'row') return false;
  return canPlayCard(battle.value, activeCard.value.uid, row).ok;
}

// Held-hand curved fan transform calculation (Slay the Spire / Wildfrost arc!)
function getFanStyle(idx: number, total: number, cardUid: string) {
  const mid = (total - 1) / 2;
  const offset = idx - mid;
  const maxSpread = total > 6 ? 3.8 : 4.8;
  const angle = offset * maxSpread;
  const archY = Math.pow(Math.abs(offset), 1.45) * 4.2;
  const isDragged = cardDrag.value?.active && cardDrag.value.card.uid === cardUid;
  const isSelected = selectedCardUid.value === cardUid;

  return {
    '--fan-angle': `${angle.toFixed(1)}deg`,
    '--fan-y': `${archY.toFixed(1)}px`,
    '--fan-z': `${isSelected ? 35 : 10 + idx}`,
    opacity: isDragged ? 0.22 : 1,
  };
}

function clearModes(): void {
  selectedCardUid.value = null;
  shiftingAnimalUid.value = null;
  deployingAnimalUid.value = null;
}

// ===== CARD POINTER DRAG HANDLERS =====
function hitTestDragPoint(x: number, y: number): {
  dropPlot: RowIndex | null;
  dropRow: RowIndex | null;
  overArena: boolean;
} {
  const els = document.elementsFromPoint(x, y);
  let dropPlot: RowIndex | null = null;
  let dropRow: RowIndex | null = null;
  let overArena = false;

  for (const el of els) {
    const htmlEl = el as HTMLElement;
    if (dropPlot === null && htmlEl.dataset?.dropPlot !== undefined) {
      dropPlot = Number(htmlEl.dataset.dropPlot) as RowIndex;
    }
    if (dropRow === null && htmlEl.dataset?.dropRow !== undefined) {
      dropRow = Number(htmlEl.dataset.dropRow) as RowIndex;
    }
    if (htmlEl.dataset?.dropArena !== undefined) {
      overArena = true;
    }
  }
  return { dropPlot, dropRow, overArena };
}

function onCardPointerDown(ev: PointerEvent, card: DeckCard): void {
  if (battle.value.status !== 'playing' || !isCardPlayableAnywhere(card)) return;
  if (ev.button !== 0 && ev.pointerType === 'mouse') return;

  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
  cardDrag.value = {
    card,
    startX: ev.clientX,
    startY: ev.clientY,
    originX: rect.left + rect.width / 2,
    originY: rect.top + 36,
    x: ev.clientX,
    y: ev.clientY,
    vx: 0,
    active: false,
    dropPlot: null,
    dropRow: null,
    overArena: false,
  };

  window.addEventListener('pointermove', onWindowCardMove);
  window.addEventListener('pointerup', onWindowCardUp);
  window.addEventListener('pointercancel', onWindowCardCancel);
}

function onWindowCardMove(ev: PointerEvent): void {
  const d = cardDrag.value;
  if (!d) return;
  const dist = Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY);
  if (!d.active && dist > 10) {
    d.active = true;
    shiftingAnimalUid.value = null;
    deployingAnimalUid.value = null;
  }
  d.vx = ev.clientX - d.x;
  d.x = ev.clientX;
  d.y = ev.clientY;
  if (d.active) {
    const hit = hitTestDragPoint(ev.clientX, ev.clientY);
    d.dropPlot = hit.dropPlot;
    d.dropRow = hit.dropRow;
    d.overArena = hit.overArena;
  }
}

function cleanupCardDragListeners(): void {
  window.removeEventListener('pointermove', onWindowCardMove);
  window.removeEventListener('pointerup', onWindowCardUp);
  window.removeEventListener('pointercancel', onWindowCardCancel);
}

function onWindowCardCancel(): void {
  cardDrag.value = null;
  cleanupCardDragListeners();
}

function onWindowCardUp(): void {
  const d = cardDrag.value;
  cleanupCardDragListeners();
  cardDrag.value = null;
  if (!d) return;

  const def = CARD_REGISTRY[d.card.defId];
  if (!def) return;

  if (!d.active) {
    // Quick Tap / Click behavior!
    shiftingAnimalUid.value = null;
    deployingAnimalUid.value = null;
    if (def.targetRule === 'none') {
      if (canPlayCard(battle.value, d.card.uid).ok) {
        playBattleCard(d.card.uid);
        selectedCardUid.value = null;
      }
    } else {
      selectedCardUid.value = selectedCardUid.value === d.card.uid ? null : d.card.uid;
    }
    return;
  }

  // Dropped after dragging!
  if (def.targetRule === 'none' && d.overArena) {
    playBattleCard(d.card.uid);
    selectedCardUid.value = null;
  } else if (
    (def.targetRule === 'empty_plot' || def.targetRule === 'any_plot') &&
    d.dropPlot !== null &&
    canPlayCard(battle.value, d.card.uid, d.dropPlot).ok
  ) {
    playBattleCard(d.card.uid, d.dropPlot);
    selectedCardUid.value = null;
  } else if (
    def.targetRule === 'row' &&
    d.dropRow !== null &&
    canPlayCard(battle.value, d.card.uid, d.dropRow).ok
  ) {
    playBattleCard(d.card.uid, d.dropRow);
    selectedCardUid.value = null;
  }
}

// ===== ANIMAL DRAG-TO-SHIFT HANDLERS =====
function onAnimalPointerDown(ev: PointerEvent, animal: BattleAnimal): void {
  if (battle.value.status !== 'playing' || battle.value.freeShiftUsed) return;
  if (selectedCardUid.value || deployingAnimalUid.value) return;
  if ((ev.target as HTMLElement).closest('button')) return;
  if (ev.button !== 0 && ev.pointerType === 'mouse') return;

  animalDrag.value = {
    animalUid: animal.uid,
    name: animal.name,
    sprite: animal.sprite,
    startX: ev.clientX,
    startY: ev.clientY,
    x: ev.clientX,
    y: ev.clientY,
    active: false,
    targetRow: animal.row,
  };
  window.addEventListener('pointermove', onWindowAnimalMove);
  window.addEventListener('pointerup', onWindowAnimalUp);
  window.addEventListener('pointercancel', onWindowAnimalCancel);
}

function onWindowAnimalMove(ev: PointerEvent): void {
  const d = animalDrag.value;
  if (!d) return;
  if (!d.active && Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) > 12) {
    d.active = true;
  }
  d.x = ev.clientX;
  d.y = ev.clientY;
  if (d.active) {
    const hit = hitTestDragPoint(ev.clientX, ev.clientY);
    d.targetRow = hit.dropRow;
  }
}

function cleanupAnimalListeners(): void {
  window.removeEventListener('pointermove', onWindowAnimalMove);
  window.removeEventListener('pointerup', onWindowAnimalUp);
  window.removeEventListener('pointercancel', onWindowAnimalCancel);
}

function onWindowAnimalCancel(): void {
  animalDrag.value = null;
  cleanupAnimalListeners();
}

function onWindowAnimalUp(): void {
  const d = animalDrag.value;
  cleanupAnimalListeners();
  animalDrag.value = null;
  if (d && d.active && d.targetRow !== null) {
    shiftBattleAnimal(d.animalUid, d.targetRow);
  }
}

onBeforeUnmount(() => {
  cleanupCardDragListeners();
  cleanupAnimalListeners();
});

// ===== CLICK INTERACTIONS =====
function onPlotClick(row: RowIndex): void {
  if (selectedCardUid.value && isPlotValidTarget(row)) {
    playBattleCard(selectedCardUid.value, row);
    selectedCardUid.value = null;
    return;
  }
  // Convenient tap-to-harvest on Ripe or Heirloom crops when no card is selected!
  const crop = battle.value.plots[row];
  if (!selectedCardUid.value && crop && getCropStage(crop) !== 'seedling') {
    harvestBattlePlot(row);
  }
}

function onRowLaneClick(row: RowIndex): void {
  if (deployingAnimalUid.value) {
    if (deployBattleCompanion(deployingAnimalUid.value, row)) {
      deployingAnimalUid.value = null;
    }
    return;
  }
  if (shiftingAnimalUid.value) {
    if (shiftBattleAnimal(shiftingAnimalUid.value, row)) {
      shiftingAnimalUid.value = null;
    }
    return;
  }
  if (selectedCardUid.value && isRowValidTarget(row)) {
    playBattleCard(selectedCardUid.value, row);
    selectedCardUid.value = null;
  }
}

function onHarvestClick(row: RowIndex): void {
  clearModes();
  harvestBattlePlot(row);
}

function startShift(animalUid: string): void {
  selectedCardUid.value = null;
  deployingAnimalUid.value = null;
  shiftingAnimalUid.value = shiftingAnimalUid.value === animalUid ? null : animalUid;
}

function startDeploy(animalUid: string): void {
  selectedCardUid.value = null;
  shiftingAnimalUid.value = null;
  deployingAnimalUid.value = deployingAnimalUid.value === animalUid ? null : animalUid;
}

function endDayClick(): void {
  clearModes();
  endBattleDay();
}
</script>

<template>
  <div class="battle-viewport">
    <!-- TOP COMPACT KRAFT RIBBON -->
    <header class="kraft-ribbon battle-topbar">
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>

      <div class="bt-left">
        <h2 class="font-display bt-name">{{ battle.nodeTitle }}</h2>
        <span class="paper-pill day-pill">🌅 D{{ battle.day }}</span>
        <div v-if="battle.relicIds.length > 0" class="relic-bar">
          <span
            v-for="rid in battle.relicIds"
            :key="rid"
            class="relic-chip"
            :title="`${RELIC_REGISTRY[rid]?.name}: ${RELIC_REGISTRY[rid]?.description}`"
          >
            {{ RELIC_REGISTRY[rid]?.icon }}
          </span>
        </div>
      </div>

      <!-- Brass Daylight Dial OR Solar Cascade Bar -->
      <div v-if="battle.mode === 'daylight_dial'" class="dial-widget">
        <span class="dial-ico">🌅</span>
        <div class="dial-pips" role="progressbar" :aria-valuenow="battle.dialHours" :aria-valuemax="battle.dialMax">
          <div
            v-for="h in battle.dialMax"
            :key="h"
            class="dial-pip"
            :class="{
              spent: h <= battle.dialHours,
              preview: h > battle.dialHours && h <= previewDialEnd,
            }"
          >
            {{ h }}h
          </div>
        </div>
        <span class="dial-ico">🌇</span>
      </div>

      <div v-else class="solar-widget">
        <span class="paper-pill sun-pill">☀️ {{ battle.sunlight }}/{{ battle.sunlightMax }}</span>
        <small class="cascade-tip">✨ Heirloom = +1☀️ &amp; Draw 1</small>
      </div>

      <div class="bt-right">
        <button type="button" class="paper-btn icon-only" title="Field Journal" @click="showLog = !showLog">
          📜
        </button>
        <button type="button" class="paper-btn icon-only" aria-label="Toggle Sound" @click="toggleAudioMute">
          <CraftIcon :name="gameStore.muted ? 'sound_off' : 'sound_on'" :size="16" />
        </button>
        <button
          type="button"
          class="paper-btn gold diecut end-btn"
          :disabled="battle.status !== 'playing'"
          @click="endDayClick"
        >
          <CraftIcon name="moon" :size="14" />
          <span>{{ battle.mode === 'daylight_dial' ? 'Dusk' : 'End Turn' }}</span>
        </button>
      </div>
    </header>

    <!-- WILDROST-STYLE PAINTED WATERCOLOR MEADOW BATTLEFIELD -->
    <main
      class="corrugated-slab meadow-stage"
      :class="{
        'arena-cast-glow': cardDrag?.active && activeDef?.targetRule === 'none' && cardDrag.overArena,
      }"
      data-drop-arena="true"
    >
      <!-- Ambient sunlit pollen motes -->
      <div class="pollen-layer" aria-hidden="true">
        <span class="pollen p1"></span>
        <span class="pollen p2"></span>
        <span class="pollen p3"></span>
        <span class="pollen p4"></span>
      </div>

      <!-- Subtle floating zone labels tucked cleanly along the scenic sky horizon -->
      <div class="horizon-labels">
        <span class="zone-tag soil-tag">🌱 Garden Beds <em class="hide-xs">(Drag Seed • Tap to Harvest)</em></span>
        <span class="zone-tag ally-tag">🐾 Sanctuary Guard <em class="hide-xs">({{ battle.freeShiftUsed ? 'Shift Used' : 'Drag to Shift' }})</em></span>
        <span class="zone-tag foe-tag">⚠️ Farm Raiders</span>
      </div>

      <!-- Global Cast Banner when dragging an untargeted Action Card over the board -->
      <div
        v-if="cardDrag?.active && activeDef?.targetRule === 'none'"
        class="cast-anywhere-banner animate-pop"
      >
        ✨ Release anywhere on the meadow to cast <strong>{{ activeDef.name }}</strong>!
      </div>

      <!-- 3 HORIZONTAL LANES ALIGNED OVER PAINTED RAISED BEDS, CLOVER & DIRT ROAD -->
      <div class="meadow-lanes">
        <div
          v-for="row in rows"
          :key="row"
          class="meadow-row"
          :class="{
            'row-drop-active':
              (isRowValidTarget(row) && (cardDrag?.dropRow === row || hoveredRow === row)) ||
              (animalDrag?.active && animalDrag.targetRow === row),
            'row-targetable':
              isRowValidTarget(row) ||
              Boolean(shiftingAnimalUid) ||
              (Boolean(deployingAnimalUid) && !animalInRow(row)) ||
              Boolean(animalDrag?.active),
          }"
          :data-drop-row="row"
          @mouseenter="hoveredRow = row"
          @mouseleave="hoveredRow = undefined"
        >
          <!-- Revolt Harvest Botanical Streak Projectile! -->
          <div v-if="boltRows.has(row)" class="row-bolt" aria-hidden="true">🌿💥</div>

          <!-- COL 1: INTUITIVE RAISED GARDEN SOIL BED -->
          <div
            class="raised-bed-slot"
            :class="{
              planted: Boolean(battle.plots[row]),
              'drop-ready': isPlotValidTarget(row),
              'drop-hovered': isPlotValidTarget(row) && cardDrag?.dropPlot === row,
              ripening: ripeningRows.has(row),
              'stage-ripe': battle.plots[row] && getCropStage(battle.plots[row]!) === 'ripe',
              'stage-heirloom': battle.plots[row] && getCropStage(battle.plots[row]!) === 'heirloom',
            }"
            :data-drop-plot="row"
            @click="onPlotClick(row)"
          >
            <!-- Floating combat numbers over Plot -->
            <div class="float-anchor">
              <span
                v-for="fp in floatingPops.filter((p) => p.row === row && p.side === 'plot')"
                :key="fp.id"
                class="float-pop"
                :class="fp.tone"
                :style="{ left: `calc(50% + ${fp.offsetX}px)`, top: `calc(16% + ${fp.offsetY}px)` }"
              >
                {{ fp.text }}
              </span>
            </div>

            <template v-if="battle.plots[row]">
              <div class="planted-crop-view" :class="{ 'sprout-anim': sproutingRows.has(row) }">
                <!-- Top compact badges: Stage + Family Arrow + Crop HP -->
                <div class="bed-top-bar">
                  <span class="stage-pill" :class="getCropStage(battle.plots[row]!)">
                    {{ cropStageLabel(battle.plots[row]!) }}
                  </span>
                  <span
                    class="role-arrow"
                    :class="battle.plots[row]!.cropFamily"
                    :title="
                      battle.plots[row]!.cropFamily === 'nourish'
                        ? 'Nourish Crop — feeds the Animal guarding this row'
                        : 'Revolt Crop — blasts enemies down this row'
                    "
                  >
                    {{ battle.plots[row]!.cropFamily === 'nourish' ? '→ 🛡️' : '→ 🔥' }}
                  </span>
                  <span class="crop-hp-peg" title="Crop Health">❤️{{ battle.plots[row]!.hp }}</span>
                </div>

                <!-- Growing Watercolor Crop Standee directly over the rich painted dirt! -->
                <div class="crop-center">
                  <img
                    class="crop-standee standee-sprite"
                    :class="getCropStage(battle.plots[row]!)"
                    :src="battle.plots[row]!.sprite"
                    :alt="battle.plots[row]!.name"
                    draggable="false"
                  />
                  <div class="crop-meta-col">
                    <strong class="crop-name font-display">
                      {{ battle.plots[row]!.name }}<template v-if="battle.plots[row]!.perennial"> ♻️</template>
                    </strong>
                    <div class="growth-pips">
                      <span
                        v-for="t in battle.plots[row]!.heirloomAt"
                        :key="t"
                        class="g-pip"
                        :class="{
                          filled: t <= battle.plots[row]!.ticks,
                          heirloomPip: t === battle.plots[row]!.heirloomAt,
                        }"
                      ></span>
                      <span class="pip-num">{{ battle.plots[row]!.ticks }}/{{ battle.plots[row]!.heirloomAt }}</span>
                    </div>
                    <div v-if="battle.plots[row]!.scionIds.length > 0" class="scion-dots">
                      <span
                        v-for="sid in battle.plots[row]!.scionIds"
                        :key="sid"
                        class="s-dot-badge"
                        :style="{ background: SCION_REGISTRY[sid].color }"
                        :title="SCION_REGISTRY[sid].name"
                      >
                        {{ SCION_REGISTRY[sid].icon }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Wooden Garden-Stake Harvest Button -->
                <button
                  type="button"
                  class="harvest-stake"
                  :class="getCropStage(battle.plots[row]!)"
                  :disabled="battle.status !== 'playing'"
                  @click.stop="onHarvestClick(row)"
                >
                  <span class="stake-ico">{{ getCropStage(battle.plots[row]!) === 'heirloom' ? '✨' : '🧺' }}</span>
                  <span class="stake-txt">{{ cropHarvestSummary(battle.plots[row]!) }}</span>
                </button>
              </div>
            </template>

            <template v-else>
              <div class="empty-bed-guide" :class="{ inviting: isPlotValidTarget(row), subtle: !isPlotValidTarget(row) }">
                <span v-if="isPlotValidTarget(row)" class="drop-pill">
                  {{ activeDef?.kind === 'seed' ? '🌱 Drop Seed to Sow!' : '💧 Drop Here!' }}
                </span>
                <span v-else class="bed-hint">
                  {{ hasSeedInHand ? '🌱 Drag Seed Here' : `Bed ${row + 1}` }}
                </span>
              </div>
            </template>
          </div>

          <!-- COL 2: SANCTUARY ANIMAL DEFENDER ON CLOVER MEADOW -->
          <div
            class="pasture-slot"
            :class="{
              exposed: !animalInRow(row) && enemiesInRow(row).length > 0,
              clickable: isRowValidTarget(row) || Boolean(shiftingAnimalUid) || (Boolean(deployingAnimalUid) && !animalInRow(row)),
            }"
            @click="onRowLaneClick(row)"
          >
            <div class="float-anchor">
              <span
                v-for="fp in floatingPops.filter((p) => p.row === row && p.side === 'animal')"
                :key="fp.id"
                class="float-pop"
                :class="fp.tone"
                :style="{ left: `calc(50% + ${fp.offsetX}px)`, top: `calc(16% + ${fp.offsetY}px)` }"
              >
                {{ fp.text }}
              </span>
            </div>

            <template v-if="animalInRow(row)">
              <div
                class="wildfrost-totem ally-totem"
                :class="{
                  'will-trigger': triggeringAnimalIds.has(animalInRow(row)!.uid),
                  'anim-lunge-right': lungingUids.has(animalInRow(row)!.uid),
                  'anim-hit-shake': shakingUids.has(animalInRow(row)!.uid),
                  'can-drag': !battle.freeShiftUsed && battle.status === 'playing',
                  'is-being-dragged': animalDrag?.active && animalDrag.animalUid === animalInRow(row)!.uid,
                }"
                :title="`${animalInRow(row)!.name} — ${animalInRow(row)!.passiveName}: ${animalInRow(row)!.passiveDesc}`"
                @pointerdown="onAnimalPointerDown($event, animalInRow(row)!)"
              >
                <!-- Corner Tokens: HP + Armor (Top-Left), Countdown Bell (Top-Right) -->
                <div class="totem-corners">
                  <div class="hp-cluster">
                    <span class="token-hp">❤️ {{ animalInRow(row)!.hp }}</span>
                    <span v-if="animalInRow(row)!.armor > 0" class="token-armor">🛡️{{ animalInRow(row)!.armor }}</span>
                  </div>
                  <span class="token-clock ally-clock" :title="`Attacks in ${animalInRow(row)!.timer} tick(s)`">
                    ⏱{{ animalInRow(row)!.timer }}
                  </span>
                </div>

                <!-- Breathing Die-Cut Watercolor Standee -->
                <div class="totem-sprite-stage">
                  <img
                    class="totem-img standee-sprite"
                    :src="animalInRow(row)!.sprite"
                    :alt="animalInRow(row)!.name"
                    draggable="false"
                  />
                  <span class="token-atk">⚔️{{ animalInRow(row)!.attackDamage + animalInRow(row)!.boost }}</span>
                </div>

                <!-- Nameplate & Quick Controls -->
                <div class="totem-foot">
                  <span class="totem-name font-display">
                    {{ animalInRow(row)!.name }}<template v-if="animalInRow(row)!.role === 'leader'">★</template>
                  </span>
                  <div class="totem-btns">
                    <span v-if="animalInRow(row)!.thorns > 0" class="mini-st">🌿{{ animalInRow(row)!.thorns }}</span>
                    <span v-if="animalInRow(row)!.acid > 0" class="mini-st warn">🍋{{ animalInRow(row)!.acid }}</span>
                    <button
                      type="button"
                      class="tiny-ctrl"
                      :disabled="battle.freeShiftUsed || battle.status !== 'playing'"
                      title="Shift Row (1/Day)"
                      @click.stop="startShift(animalInRow(row)!.uid)"
                    >
                      ⇅
                    </button>
                    <button
                      v-if="animalInRow(row)!.role === 'companion'"
                      type="button"
                      class="tiny-ctrl"
                      title="Recall to Sanctuary Bench (+4 HP)"
                      :disabled="battle.status !== 'playing'"
                      @click.stop="recallBattleCompanion(animalInRow(row)!.uid)"
                    >
                      🏡
                    </button>
                  </div>
                </div>
              </div>
            </template>

            <template v-else>
              <div class="open-meadow-marker">
                <span v-if="deployingAnimalUid" class="drop-pill">🐾 Tap to Deploy!</span>
                <span v-else-if="shiftingAnimalUid || animalDrag?.active" class="drop-pill">⇅ Shift Here!</span>
                <span v-else-if="enemiesInRow(row).length > 0" class="exposed-stake">
                  ⚠️ Unguarded!
                </span>
              </div>
            </template>
          </div>

          <!-- COL 3: FARMERS, MACHINES & BARN RESCUE CAGE ON DIRT ROAD -->
          <div
            class="road-slot"
            :class="{ clickable: isRowValidTarget(row) }"
            @click="onRowLaneClick(row)"
          >
            <div class="float-anchor">
              <span
                v-for="fp in floatingPops.filter((p) => p.row === row && p.side === 'enemy')"
                :key="fp.id"
                class="float-pop"
                :class="fp.tone"
                :style="{ left: `calc(50% + ${fp.offsetX}px)`, top: `calc(16% + ${fp.offsetY}px)` }"
              >
                {{ fp.text }}
              </span>
            </div>

            <!-- Barn Rescue Cage -->
            <div
              v-if="battle.barnRescue && !battle.barnRescue.freed && battle.barnRescue.row === row"
              class="wildfrost-totem cage-totem"
            >
              <div class="totem-corners">
                <span class="token-hp">📦 {{ battle.barnRescue.cageHp }}</span>
                <span class="token-clock ally-clock">🔓</span>
              </div>
              <div class="totem-sprite-stage">
                <img class="totem-img standee-sprite" src="/sprites/cage.png" alt="Burlap Cage" draggable="false" />
              </div>
              <div class="totem-foot">
                <span class="totem-name font-display">Free {{ battle.barnRescue.companionName }}!</span>
              </div>
            </div>

            <!-- Alive Enemies in Row -->
            <div
              v-for="enemy in enemiesInRow(row)"
              :key="enemy.uid"
              class="wildfrost-totem enemy-totem"
              :class="{
                'boss-totem': enemy.isBoss,
                'will-trigger': triggeringEnemyIds.has(enemy.uid),
                'anim-lunge-left': lungingUids.has(enemy.uid),
                'anim-hit-shake': shakingUids.has(enemy.uid),
              }"
              :title="`${enemy.name} — ${enemy.intentLabel}`"
            >
              <div class="totem-corners">
                <span class="token-hp">❤️ {{ enemy.hp }}</span>
                <span class="token-clock enemy-clock" :class="{ urgent: enemy.timer === 1 }">
                  ⏱{{ enemy.timer }}
                </span>
              </div>

              <div class="totem-sprite-stage">
                <img
                  class="totem-img standee-sprite enemy-facing"
                  :src="enemy.sprite"
                  :alt="enemy.name"
                  draggable="false"
                />
                <span class="token-atk enemy-atk">
                  {{ enemy.attackArc === 'lobbed' ? '💨' : enemy.attackArc === 'sweep' ? '🌾' : '🪓' }}{{ enemy.attackDamage }}
                </span>
              </div>

              <div class="totem-foot">
                <span class="totem-name font-display">{{ enemy.name }}</span>
                <div class="totem-btns">
                  <span v-if="enemy.burn > 0" class="mini-st burn">🔥{{ enemy.burn }}</span>
                  <span v-if="enemy.acid > 0" class="mini-st warn">🍋{{ enemy.acid }}</span>
                  <span v-if="enemy.attackArc === 'lobbed'" class="arc-tag" title="Lobs over Animals to hit Soil Beds!">LOB</span>
                  <span v-else-if="enemy.attackArc === 'sweep'" class="arc-tag boss" title="Sweeps all 3 rows!">ALL</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Sanctuary Bench Pill Strip tucked neatly at bottom of meadow -->
      <div v-if="benchedAnimals.length > 0" class="meadow-bench-bar">
        <span class="bench-lbl font-display">🏡 Bench:</span>
        <button
          v-for="ba in benchedAnimals"
          :key="ba.uid"
          type="button"
          class="paper-btn bench-pill"
          :class="{ gold: deployingAnimalUid === ba.uid }"
          :disabled="ba.spooked || ba.benchCooldown > 0 || battle.status !== 'playing'"
          @click="startDeploy(ba.uid)"
        >
          <img class="bench-mini" :src="ba.sprite" :alt="ba.name" />
          {{ ba.name }}
          <small>{{ ba.spooked ? '(Spooked)' : ba.benchCooldown > 0 ? '(1d)' : '(Deploy!)' }}</small>
        </button>
      </div>
    </main>

    <!-- LIVE DETERMINISTIC HOVER / DRAG PREVIEW RIBBON -->
    <div class="preview-bar" :class="{ active: Boolean(hoverPreview) }">
      <template v-if="hoverPreview">
        <span class="preview-lead font-display">
          {{ battle.mode === 'daylight_dial' ? '☀️ Dial:' : '🌻 Play:' }}
        </span>
        <span v-for="(chip, idx) in hoverPreview.chips" :key="idx" class="p-chip" :class="chip.kind">
          {{ chip.text }}
        </span>
      </template>
      <template v-else-if="selectedCardUid && activeDef">
        <span class="preview-lead font-display">🎯 {{ activeDef.name }}:</span>
        <span class="p-chip warn">
          {{
            activeDef.targetRule === 'empty_plot'
              ? 'Tap or drag onto a glowing Soil Bed to sow!'
              : activeDef.targetRule === 'any_plot'
                ? 'Tap a planted Soil Bed to water!'
                : 'Tap any highlighted Row to strike!'
          }}
        </span>
        <button type="button" class="mini-cancel" @click="clearModes">Cancel</button>
      </template>
      <template v-else>
        <span class="preview-hint">
          Drag any Seed Packet straight onto a Wooden Soil Bed — or drag your Animal to shift lanes!
        </span>
      </template>
    </div>

    <!-- BOTTOM HELD CARD HAND FAN + PHYSICAL DRAW & DISCARD STACKS -->
    <section class="hand-dock">
      <!-- Physical Draw Deck Stack -->
      <button
        type="button"
        class="pile-stack draw-pile"
        title="View Draw Pile"
        @click="showDeckPeek = 'draw'"
      >
        <span class="pile-card-layer l2"></span>
        <span class="pile-card-layer l1"></span>
        <img class="pile-card-top" src="/ui/card-back.jpg" alt="Draw Deck" draggable="false" />
        <span class="pile-count">{{ battle.drawPile.length }}</span>
        <span class="pile-name">Draw</span>
      </button>

      <!-- Curved Held Hand Fan -->
      <div class="held-hand-fan">
        <div
          v-for="(card, idx) in battle.hand"
          :key="card.uid"
          class="fan-slot"
          :style="getFanStyle(idx, battle.hand.length, card.uid)"
          @mouseenter="hoveredCardUid = card.uid"
          @mouseleave="hoveredCardUid = null"
        >
          <SeedCard
            :card="card"
            :mode="battle.mode"
            in-hand
            :selected="selectedCardUid === card.uid"
            :disabled="!isCardPlayableAnywhere(card)"
            @pointerdown="onCardPointerDown($event, card)"
          />
        </div>
      </div>

      <!-- Physical Discard Stack -->
      <button
        type="button"
        class="pile-stack discard-pile"
        title="View Discard Pile"
        @click="showDeckPeek = 'discard'"
      >
        <span class="pile-card-layer l1"></span>
        <img class="pile-card-top muted-back" src="/ui/card-back.jpg" alt="Discard Pile" draggable="false" />
        <span class="pile-count">{{ battle.discardPile.length }}</span>
        <span class="pile-name">Discard</span>
      </button>
    </section>

    <!-- DRAG LAYER: CURVED SVG TARGETING ARROW + FLOATING HELD CARD / ANIMAL -->
    <svg v-if="cardDrag?.active" class="drag-arrow-overlay" aria-hidden="true">
      <defs>
        <marker id="mbArrowHead" markerWidth="10" markerHeight="10" refX="7" refY="5" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" :fill="dragTargetValid ? '#5ca138' : '#e4ae38'" stroke="#4a2c17" stroke-width="1.2" />
        </marker>
      </defs>
      <path
        :d="targetingArrowPath"
        fill="none"
        stroke="#4a2c17"
        stroke-width="9"
        stroke-linecap="round"
        stroke-dasharray="12 10"
        opacity="0.45"
      />
      <path
        :d="targetingArrowPath"
        fill="none"
        :stroke="dragTargetValid ? '#74c446' : '#f7cb45'"
        stroke-width="5"
        stroke-linecap="round"
        stroke-dasharray="12 10"
        marker-end="url(#mbArrowHead)"
      />
    </svg>

    <div
      v-if="cardDrag?.active"
      class="drag-card-ghost"
      :style="{
        left: `${cardDrag.x}px`,
        top: `${cardDrag.y}px`,
        transform: `translate(-50%, -62%) scale(0.84) rotate(${Math.max(-14, Math.min(14, cardDrag.vx * 0.55))}deg)`,
      }"
    >
      <SeedCard :card="cardDrag.card" :mode="battle.mode" selected />
    </div>

    <div
      v-if="animalDrag?.active"
      class="drag-animal-ghost"
      :style="{ left: `${animalDrag.x}px`, top: `${animalDrag.y}px` }"
    >
      <img class="standee-sprite" :src="animalDrag.sprite" :alt="animalDrag.name" />
      <span class="paper-pill">⇅ Shift {{ animalDrag.name }}</span>
    </div>

    <!-- Field Journal Modal -->
    <div v-if="showLog" class="modal-backdrop" @click.self="showLog = false">
      <div class="paper-card log-modal animate-pop">
        <div class="modal-head">
          <h3 class="font-display">📜 Field Journal</h3>
          <button type="button" class="paper-btn" @click="showLog = false">Close</button>
        </div>
        <div class="log-lines scroll-soft">
          <p v-for="(line, i) in battle.battleLog" :key="i">{{ line }}</p>
        </div>
      </div>
    </div>

    <!-- Draw / Discard Pile Peek Modal -->
    <div v-if="showDeckPeek" class="modal-backdrop" @click.self="showDeckPeek = null">
      <div class="paper-card peek-modal animate-pop">
        <div class="modal-head">
          <h3 class="font-display">
            {{ showDeckPeek === 'draw' ? `🃏 Draw Pile (${battle.drawPile.length})` : `♻️ Discard Pile (${battle.discardPile.length})` }}
          </h3>
          <button type="button" class="paper-btn" @click="showDeckPeek = null">Close</button>
        </div>
        <div class="peek-grid scroll-soft">
          <SeedCard
            v-for="c in showDeckPeek === 'draw' ? battle.drawPile : battle.discardPile"
            :key="c.uid"
            :card="c"
            :mode="battle.mode"
            compact
          />
          <p
            v-if="(showDeckPeek === 'draw' ? battle.drawPile : battle.discardPile).length === 0"
            class="empty-peek"
          >
            Empty pile right now!
          </p>
        </div>
      </div>
    </div>

    <!-- Victory / Defeat Overlay -->
    <div v-if="battle.status !== 'playing'" class="modal-backdrop">
      <div class="paper-card result-modal animate-pop">
        <h2 class="font-display">
          {{ battle.status === 'victory' ? '🎉 Patch Defended!' : '🏡 Retreating Safely...' }}
        </h2>
        <p>
          {{
            battle.status === 'victory'
              ? 'Your rescued crew and ripening garden beds drove the farmers right back!'
              : 'Your leader took heavy hits — time to regroup back at the Open Gate Sanctuary.'
          }}
        </p>
        <button type="button" class="paper-btn primary diecut" @click="leaveFinishedBattle">
          {{ battle.status === 'victory' ? 'Collect Rewards →' : 'View Run Debrief →' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ===== ZERO-SCROLL FULL-VIEWPORT TABLETOP ===== */
.battle-viewport {
  height: 100dvh;
  max-width: 1320px;
  margin: 0 auto;
  padding: 8px 12px 6px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  overflow: hidden;
  position: relative;
}

.battle-topbar {
  flex-shrink: 0;
  padding: 6px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.bt-left,
.bt-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.bt-name {
  font-size: 0.98rem;
  white-space: nowrap;
}

.day-pill {
  padding: 2px 8px;
  font-size: 0.74rem;
}

.relic-bar {
  display: flex;
  gap: 3px;
}

.relic-chip {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff9e8;
  border: 1.5px solid var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.84rem;
}

.icon-only {
  min-height: 32px;
  padding: 4px 8px;
}

.end-btn {
  min-height: 33px;
  padding: 4px 12px;
  font-size: 0.82rem;
}

/* Brass Daylight Dial */
.dial-widget {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 250, 236, 0.94);
  border: 2px solid var(--ink);
  border-radius: 999px;
  padding: 3px 10px;
  box-shadow: inset 0 1px 0 #fff;
}

.dial-ico {
  font-size: 0.86rem;
}

.dial-pips {
  display: flex;
  gap: 4px;
}

.dial-pip {
  width: 28px;
  height: 23px;
  border-radius: 7px;
  border: 1.6px solid var(--ink);
  background: #f3e4c3;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.72rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s ease, background 0.14s ease;
}

.dial-pip.spent {
  background: linear-gradient(180deg, #f3c44b, #d89624);
  color: #3f2207;
}

.dial-pip.preview {
  background: linear-gradient(180deg, #ffe799, #f7bd46);
  transform: translateY(-2px) scale(1.08);
  border-color: #a84214;
}

.solar-widget {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sun-pill {
  background: linear-gradient(180deg, #fff3b8, #f2c957);
  font-size: 0.84rem;
  padding: 3px 11px;
}

.cascade-tip {
  font-size: 0.72rem;
  font-weight: 800;
}

/* ===== WILDROST-STYLE PAINTED WATERCOLOR MEADOW ARENA ===== */
.meadow-stage {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 6px 10px 8px;
  background:
    linear-gradient(180deg, rgba(255, 250, 236, 0.08) 0%, rgba(44, 21, 6, 0.10) 100%),
    url('/ui/battle-meadow.jpg') center / 100% 100% no-repeat;
  transition: box-shadow 0.16s ease;
}

.meadow-stage.arena-cast-glow {
  box-shadow:
    inset 0 0 0 4px #f7cb45,
    0 0 22px rgba(247, 203, 69, 0.55);
}

/* Ambient Sunlit Pollen Motes */
.pollen-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 1;
}

.pollen {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: radial-gradient(circle, #fffbe2 0%, rgba(255, 234, 150, 0) 75%);
  animation: pollenFloat 7s ease-in-out infinite;
}

.pollen.p1 { left: 18%; top: 42%; animation-delay: 0s; }
.pollen.p2 { left: 48%; top: 68%; animation-delay: 1.8s; width: 8px; height: 8px; }
.pollen.p3 { left: 66%; top: 34%; animation-delay: 3.4s; }
.pollen.p4 { left: 32%; top: 76%; animation-delay: 5.1s; width: 7px; height: 7px; }

.horizon-labels {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: 1.05fr 1fr 1.05fr;
  gap: 8px;
  margin-bottom: 4px;
}

.zone-tag {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ink);
  background: rgba(255, 251, 240, 0.84);
  border: 1.5px solid rgba(74, 44, 23, 0.55);
  border-radius: 999px;
  padding: 2px 9px;
  justify-self: center;
  box-shadow: 0 2px 4px rgba(38, 17, 4, 0.16);
}

.zone-tag em {
  font-style: normal;
  font-family: 'Nunito', sans-serif;
  font-weight: 700;
  color: var(--ink-soft);
  font-size: 0.68rem;
}

.cast-anywhere-banner {
  position: absolute;
  top: 34px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 14;
  background: linear-gradient(180deg, #fff5ce, #f7d875);
  border: 2px solid var(--ink);
  border-radius: 999px;
  padding: 5px 15px;
  font-size: 0.82rem;
  font-weight: 700;
  box-shadow: 0 6px 14px rgba(38, 17, 4, 0.28);
  pointer-events: none;
}

.meadow-lanes {
  position: relative;
  z-index: 3;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding-top: 2%;
}

.meadow-row {
  position: relative;
  display: grid;
  grid-template-columns: 1.05fr 1fr 1.05fr;
  gap: 10px;
  align-items: center;
  border-radius: 14px;
  padding: 2px 4px;
  transition: background 0.14s ease, box-shadow 0.14s ease;
}

.meadow-row.row-targetable {
  background: rgba(255, 236, 152, 0.18);
}

.meadow-row.row-drop-active {
  background: rgba(255, 236, 148, 0.34);
  box-shadow: inset 0 0 0 2.5px #f7cb45;
}

/* Revolt Harvest Bolt Projectile */
.row-bolt {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 20;
  font-size: 1.4rem;
  pointer-events: none;
  animation: boltAcross 0.44s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

/* ===== RAISED WOODEN SOIL BED SLOT ===== */
.raised-bed-slot {
  position: relative;
  height: 100%;
  min-height: 92px;
  border-radius: 12px;
  padding: 5px 8px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  border: 2px dashed rgba(255, 245, 220, 0.36);
  background: rgba(58, 30, 10, 0.18);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease, background 0.15s ease;
}

.raised-bed-slot.planted {
  border: 2px solid rgba(255, 240, 200, 0.55);
  background: radial-gradient(ellipse at 50% 60%, rgba(42, 20, 6, 0.22), rgba(42, 20, 6, 0.08));
}

.raised-bed-slot.stage-ripe {
  border-color: #82d44c;
  box-shadow: inset 0 0 18px rgba(132, 214, 78, 0.32);
}

.raised-bed-slot.stage-heirloom {
  border-color: #f8d24f;
  background: radial-gradient(ellipse at 50% 55%, rgba(255, 224, 108, 0.34), rgba(42, 20, 6, 0.08));
  animation: heirloomPulse 1.8s ease-in-out infinite;
}

.raised-bed-slot.drop-ready {
  cursor: pointer;
  border: 2.5px dashed #ffe169;
  background: rgba(247, 208, 86, 0.28);
  box-shadow: 0 0 0 2px rgba(74, 44, 23, 0.45), inset 0 0 16px rgba(255, 232, 128, 0.55);
}

.raised-bed-slot.drop-hovered {
  border-style: solid;
  border-color: #74c446;
  background: rgba(154, 224, 96, 0.44);
  box-shadow: 0 0 0 3px #74c446, inset 0 0 18px rgba(164, 234, 106, 0.55);
}

.raised-bed-slot.ripening {
  box-shadow: 0 0 0 3px #6ec442;
}

.empty-bed-guide {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.bed-hint {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.78rem;
  font-weight: 600;
  color: #fff6e2;
  background: rgba(58, 31, 12, 0.56);
  border: 1.4px solid rgba(255, 240, 206, 0.45);
  border-radius: 999px;
  padding: 3px 11px;
  text-shadow: 0 1px 2px rgba(28, 12, 4, 0.65);
}

.drop-pill {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink);
  background: linear-gradient(180deg, #fff4bd, #f5cd58);
  border: 2px solid var(--ink);
  border-radius: 999px;
  padding: 4px 12px;
  box-shadow: 0 3px 8px rgba(38, 17, 4, 0.28);
}

.planted-crop-view {
  display: flex;
  flex-direction: column;
  gap: 3px;
  height: 100%;
  justify-content: space-between;
}

.planted-crop-view.sprout-anim {
  animation: sproutPop 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}

.bed-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.stage-pill {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.66rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1.3px solid var(--ink);
  background: #f2e4c4;
}

.stage-pill.ripe { background: #b4e38d; color: #1f470c; }
.stage-pill.heirloom { background: #f8d24f; color: #542c03; }

.role-arrow {
  font-size: 0.64rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 253, 245, 0.92);
  border: 1.3px solid var(--ink);
}

.crop-hp-peg {
  font-size: 0.65rem;
  font-weight: 800;
  background: rgba(255, 247, 236, 0.92);
  border: 1.3px solid var(--ink);
  border-radius: 999px;
  padding: 0.5px 6px;
}

.crop-center {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 2px;
}

.crop-standee {
  height: 56px;
  width: 56px;
  object-fit: contain;
  flex-shrink: 0;
  animation: breatheStandee 3.2s ease-in-out infinite;
  filter: drop-shadow(0 5px 5px rgba(26, 10, 2, 0.48));
}

.crop-standee.seedling { transform: scale(0.84); }
.crop-standee.heirloom { transform: scale(1.1); }

.crop-meta-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  background: rgba(255, 251, 240, 0.9);
  border: 1.5px solid var(--ink);
  border-radius: 9px;
  padding: 3px 7px;
  box-shadow: 0 2px 5px rgba(34, 15, 4, 0.24);
}

.crop-name {
  font-size: 0.8rem;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.growth-pips {
  display: flex;
  align-items: center;
  gap: 3px;
}

.g-pip {
  width: 12px;
  height: 5.5px;
  border-radius: 999px;
  border: 1.2px solid var(--ink);
  background: #ead9b7;
}

.g-pip.filled { background: #5ca138; }
.g-pip.filled.heirloomPip { background: #e8a71e; }

.pip-num {
  font-size: 0.64rem;
  font-weight: 800;
  color: var(--ink-soft);
}

.scion-dots {
  display: flex;
  gap: 2px;
}

.s-dot-badge {
  font-size: 0.58rem;
  padding: 0 4px;
  border-radius: 5px;
  border: 1px solid var(--ink);
}

.harvest-stake {
  width: 100%;
  border: 1.7px solid var(--ink);
  border-radius: 8px;
  padding: 3px 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
  background: linear-gradient(180deg, #faf0d8, #e8d3a7);
  color: var(--ink);
  box-shadow: 0 2px 0 rgba(74, 44, 23, 0.45);
  transition: transform 0.1s ease;
}

.harvest-stake:hover:not(:disabled) { transform: translateY(-1px); }
.harvest-stake.ripe {
  background: linear-gradient(180deg, #64a33d, #447d23);
  color: #fffdf5;
}
.harvest-stake.heirloom {
  background: linear-gradient(180deg, #ffe275, #e4a826);
  color: #4a2c17;
}

.stake-txt {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ===== WILDROST-STYLE STANDEE TOTEMS (ANIMALS & ENEMIES) ===== */
.pasture-slot,
.road-slot {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 12px;
}

.pasture-slot.clickable,
.road-slot.clickable {
  cursor: pointer;
}

.pasture-slot.exposed {
  background: rgba(201, 78, 59, 0.16);
  border: 1.8px dashed rgba(180, 56, 38, 0.72);
}

.open-meadow-marker {
  display: flex;
  align-items: center;
  justify-content: center;
}

.exposed-stake {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.74rem;
  font-weight: 700;
  color: #fffdf5;
  background: rgba(178, 52, 34, 0.88);
  border: 1.6px solid var(--ink);
  border-radius: 999px;
  padding: 2px 10px;
}

.wildfrost-totem {
  position: relative;
  width: min(176px, 100%);
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.94), rgba(244, 232, 204, 0.96));
  border: 2.2px solid var(--ink);
  border-radius: 13px;
  padding: 4px 7px 5px;
  box-shadow:
    inset 0 1px 0 #fff,
    0 3px 0 #bfa070,
    0 7px 14px rgba(34, 15, 4, 0.28);
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.wildfrost-totem.can-drag {
  cursor: grab;
  touch-action: none;
}

.wildfrost-totem.is-being-dragged {
  opacity: 0.32;
}

.ally-totem.will-trigger {
  box-shadow: 0 0 0 3.5px #64bf3c, 0 8px 16px rgba(34, 15, 4, 0.3);
}

.enemy-totem {
  background: linear-gradient(180deg, rgba(255, 248, 240, 0.95), rgba(244, 224, 206, 0.96));
}

.enemy-totem.boss-totem {
  background: linear-gradient(180deg, #fff0e2, #f4ccb0);
  border-color: #8c271a;
}

.enemy-totem.will-trigger {
  box-shadow: 0 0 0 3.5px #d94432, 0 8px 16px rgba(34, 15, 4, 0.32);
}

.cage-totem {
  background: linear-gradient(180deg, #f3f9df, #d7e8ba);
  border-color: #36641f;
}

.anim-lunge-right { animation: lungeRight 0.38s cubic-bezier(0.22, 1, 0.36, 1); }
.anim-lunge-left { animation: lungeLeft 0.4s cubic-bezier(0.22, 1, 0.36, 1); }
.anim-hit-shake { animation: hitShake 0.38s ease; }

.totem-corners {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}

.hp-cluster {
  display: flex;
  gap: 3px;
  align-items: center;
}

.token-hp,
.token-armor,
.token-clock,
.token-atk {
  font-family: 'Fredoka', sans-serif;
  font-weight: 700;
  font-size: 0.7rem;
  border-radius: 999px;
  border: 1.5px solid var(--ink);
  padding: 0.5px 6px;
  line-height: 1.25;
}

.token-hp { background: #ffe4dc; color: #7a1c11; }
.token-armor { background: #d4ecf6; color: #14465c; }
.ally-clock { background: #f8d86b; color: var(--ink); }
.enemy-clock { background: #f5d2c4; color: #6e1a10; }
.enemy-clock.urgent { background: #c94432; color: #fffdf5; }

.totem-sprite-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 54px;
}

.totem-img {
  height: 54px;
  width: auto;
  max-width: 78%;
  object-fit: contain;
  animation: breatheStandee 3s ease-in-out infinite;
}

.enemy-facing {
  animation-delay: 0.9s;
}

.token-atk {
  position: absolute;
  bottom: -2px;
  right: 0;
  background: #fff4d2;
  color: var(--ink);
  font-size: 0.68rem;
}

.token-atk.enemy-atk {
  background: #fbd3c5;
  color: #7c1f12;
}

.totem-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  border-top: 1px solid rgba(74, 44, 23, 0.18);
  padding-top: 2px;
}

.totem-name {
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.totem-btns {
  display: flex;
  align-items: center;
  gap: 3px;
}

.tiny-ctrl {
  border: 1.3px solid var(--ink);
  background: #faf0d8;
  border-radius: 6px;
  padding: 0 5px;
  font-size: 0.68rem;
  font-weight: 700;
  cursor: pointer;
  color: var(--ink);
}

.tiny-ctrl:disabled { opacity: 0.4; cursor: not-allowed; }

.mini-st {
  font-size: 0.62rem;
  font-weight: 800;
  padding: 0 4px;
  border-radius: 5px;
  background: #e6dcf5;
  border: 1px solid rgba(74, 44, 23, 0.35);
}

.mini-st.burn { background: #fbd4c4; color: #8c2312; }
.mini-st.warn { background: #faf0b8; color: #694906; }

.arc-tag {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.58rem;
  font-weight: 700;
  padding: 0 5px;
  border-radius: 5px;
  background: #d8ecf4;
  border: 1.2px solid var(--ink);
  color: #164759;
}

.arc-tag.boss { background: #c94835; color: #fffdf5; }

/* Floating Combat Popups */
.float-anchor {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 25;
}

.float-pop {
  position: absolute;
  top: 22%;
  transform: translateX(-50%);
  font-family: 'Fredoka', sans-serif;
  font-size: 0.92rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1.8px solid var(--ink);
  background: #fff9e6;
  color: var(--ink);
  white-space: nowrap;
  box-shadow: 0 4px 10px rgba(34, 15, 4, 0.3);
  animation: floatUpFade 0.95s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.float-pop.damage { background: #e0503c; color: #fffdf5; }
.float-pop.heal { background: #65b543; color: #fffdf5; }
.float-pop.armor { background: #4a9cb8; color: #fffdf5; }
.float-pop.harvest,
.float-pop.ripen { background: #f8d24f; color: #4a2c17; }

/* Bench Strip inside Meadow */
.meadow-bench-bar {
  position: relative;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.bench-lbl {
  font-size: 0.74rem;
  background: rgba(255, 250, 236, 0.9);
  padding: 2px 8px;
  border-radius: 999px;
  border: 1.4px solid var(--ink);
}

.bench-pill {
  min-height: 28px;
  padding: 2px 8px;
  font-size: 0.72rem;
}

.bench-mini {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

/* ===== PREVIEW BAR ===== */
.preview-bar {
  flex-shrink: 0;
  background: rgba(252, 245, 229, 0.94);
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 4px 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
  min-height: 32px;
  box-shadow: 0 3px 8px rgba(38, 17, 4, 0.16);
}

.preview-lead { font-size: 0.78rem; font-weight: 700; }
.preview-hint { font-size: 0.76rem; font-weight: 700; color: var(--ink-soft); }

.p-chip {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1.5px 8px;
  border-radius: 999px;
  border: 1.3px solid var(--ink);
}
.p-chip.good { background: #dff2c9; color: #244f10; }
.p-chip.warn { background: #fae7a8; color: #633d06; }
.p-chip.danger { background: #f8cbc2; color: #7c1c10; }

.mini-cancel {
  border: 1.4px solid var(--ink);
  border-radius: 7px;
  background: #fffdf5;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.72rem;
  padding: 1px 8px;
  cursor: pointer;
}

/* ===== HELD CARD HAND FAN + PHYSICAL DECK STACKS ===== */
.hand-dock {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr) 82px;
  align-items: end;
  gap: 8px;
  padding: 6px 4px 2px;
  position: relative;
}

.pile-stack {
  position: relative;
  width: 74px;
  height: 102px;
  margin-bottom: 12px;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  justify-self: center;
  transition: transform 0.14s ease;
}

.pile-stack:hover {
  transform: translateY(-4px) scale(1.04);
}

.pile-card-layer,
.pile-card-top {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 10px;
  border: 2px solid var(--ink);
  object-fit: cover;
}

.pile-card-layer.l2 {
  background: #e5d0a7;
  transform: translate(-4px, 5px) rotate(-3deg);
}

.pile-card-layer.l1 {
  background: #f0dfbc;
  transform: translate(-2px, 2.5px) rotate(-1.5deg);
}

.pile-card-top {
  box-shadow: 0 5px 12px rgba(34, 15, 4, 0.34);
}

.pile-card-top.muted-back {
  filter: sepia(0.28) brightness(0.92);
}

.pile-count {
  position: absolute;
  top: -8px;
  right: -8px;
  min-width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #f7d674;
  border: 2px solid var(--ink);
  font-family: 'Fredoka', sans-serif;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ink);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 4px rgba(34, 15, 4, 0.3);
}

.pile-name {
  position: absolute;
  bottom: -16px;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'Fredoka', sans-serif;
  font-size: 0.7rem;
  font-weight: 700;
  color: #fff6e2;
  text-shadow: 0 1px 3px rgba(32, 14, 4, 0.85);
}

.held-hand-fan {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  min-height: 224px;
  padding: 6px 0 12px;
}

.fan-slot {
  position: relative;
  z-index: var(--fan-z);
  margin-left: -24px;
  transform: translateY(var(--fan-y)) rotate(var(--fan-angle));
  transform-origin: bottom center;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease;
}

.fan-slot:first-child {
  margin-left: 0;
}

.fan-slot:hover {
  z-index: 45;
  transform: translateY(-34px) rotate(0deg) scale(1.1);
}

/* Drag Overlays */
.drag-arrow-overlay {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 68;
}

.drag-card-ghost {
  position: fixed;
  pointer-events: none;
  z-index: 70;
  will-change: left, top, transform;
}

.drag-animal-ghost {
  position: fixed;
  transform: translate(-50%, -60%);
  pointer-events: none;
  z-index: 72;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.drag-animal-ghost img {
  height: 76px;
  width: auto;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(34, 16, 4, 0.58);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 80;
}

.log-modal,
.result-modal {
  width: 100%;
  max-width: 520px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.peek-modal {
  width: 100%;
  max-width: 820px;
  max-height: 84dvh;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.peek-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  max-height: 60dvh;
  padding: 6px 2px;
}

.empty-peek {
  color: var(--ink-soft);
  font-weight: 700;
}

.result-modal {
  text-align: center;
  align-items: center;
}

.result-modal p {
  margin: 0;
  font-weight: 700;
  color: var(--ink-soft);
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.log-lines {
  max-height: 55dvh;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.log-lines p {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 700;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(255, 252, 243, 0.8);
  border: 1px solid rgba(74, 44, 23, 0.16);
}

/* ===== MOBILE-FRIENDLY ZERO-SCROLL RESPONSIVE TUNING ===== */
@media (max-width: 760px) {
  .battle-viewport {
    padding: 4px 5px 4px;
    gap: 4px;
  }
  .battle-topbar {
    padding: 4px 7px;
    gap: 4px;
    flex-wrap: nowrap;
  }
  .bt-name {
    display: none;
  }
  .bt-left,
  .bt-right {
    gap: 4px;
  }
  .day-pill {
    padding: 2px 6px;
    font-size: 0.68rem;
  }
  .icon-only {
    min-height: 28px;
    padding: 3px 6px;
    font-size: 0.78rem;
  }
  .end-btn {
    min-height: 29px;
    padding: 3px 8px;
    font-size: 0.74rem;
  }
  .dial-widget {
    padding: 2px 5px;
    gap: 2px;
  }
  .dial-pips {
    gap: 2.5px;
  }
  .dial-pip {
    width: 22px;
    height: 20px;
    font-size: 0.62rem;
  }
  .dial-ico,
  .hide-xs,
  .cascade-tip {
    display: none;
  }
  .meadow-stage {
    padding: 4px 5px 5px;
    background-size: cover;
    background-position: 24% center;
  }
  .horizon-labels {
    gap: 4px;
  }
  .zone-tag {
    font-size: 0.6rem;
    padding: 1px 6px;
  }
  .meadow-row {
    gap: 4px;
    padding: 1px;
  }
  .raised-bed-slot {
    min-height: 70px;
    padding: 3px 4px;
  }
  .bed-top-bar {
    gap: 2px;
  }
  .stage-pill,
  .role-arrow,
  .crop-hp-peg {
    font-size: 0.54rem;
    padding: 0.5px 4px;
    white-space: nowrap;
  }
  .role-arrow {
    display: none;
  }
  .crop-standee {
    height: 34px;
    width: 34px;
  }
  .crop-meta-col {
    padding: 2px 4px;
  }
  .crop-name {
    font-size: 0.64rem;
  }
  .g-pip {
    width: 9px;
    height: 4.5px;
  }
  .harvest-stake {
    font-size: 0.56rem;
    padding: 2px 4px;
  }
  .wildfrost-totem {
    padding: 3px 4px;
  }
  .totem-sprite-stage {
    height: 38px;
  }
  .totem-img {
    height: 38px;
  }
  .token-hp,
  .token-armor,
  .token-clock,
  .token-atk {
    font-size: 0.58rem;
    padding: 0 4px;
  }
  .totem-name {
    font-size: 0.63rem;
  }
  .preview-bar {
    padding: 3px 7px;
    min-height: 25px;
  }
  .preview-hint,
  .preview-lead,
  .p-chip {
    font-size: 0.63rem;
  }
  .hand-dock {
    grid-template-columns: 1fr;
    gap: 0;
    padding: 2px 4px 0;
  }
  .pile-stack {
    display: none;
  }
  .held-hand-fan {
    min-height: 162px;
    padding: 2px 0 8px;
  }
  .fan-slot {
    margin-left: -24px;
  }
  .fan-slot:hover {
    transform: translateY(-18px) rotate(0deg) scale(1.06);
  }
}
</style>
