<script setup lang="ts">
import { computed, ref } from 'vue';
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
const selectedCardUid = ref<string | null>(null);
const hoveredCardUid = ref<string | null>(null);
const hoveredRow = ref<RowIndex | undefined>(undefined);
const shiftingAnimalUid = ref<string | null>(null);
const deployingAnimalUid = ref<string | null>(null);
const showLog = ref(false);

const selectedCard = computed<DeckCard | undefined>(() =>
  battle.value.hand.find((c) => c.uid === selectedCardUid.value)
);
const selectedDef = computed(() =>
  selectedCard.value ? CARD_REGISTRY[selectedCard.value.defId] : undefined
);

const previewCardUid = computed(() => selectedCardUid.value ?? hoveredCardUid.value);
const hoverPreview = computed(() => {
  if (!previewCardUid.value) return null;
  return computeCardHoverPreview(battle.value, previewCardUid.value, hoveredRow.value);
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

const benchedAnimals = computed(() =>
  battle.value.animals.filter((a) => a.row === null)
);

const rows: RowIndex[] = [0, 1, 2];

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
  return '🌱 Seedling';
}

function cropHarvestSummary(crop: PlantedCrop): string {
  const def = CARD_REGISTRY[crop.cardDefId];
  const st = getCropStage(crop);
  return def?.stages?.[st]?.summary ?? 'Harvest';
}

function isCardPlayableAnywhere(card: DeckCard): boolean {
  const def = CARD_REGISTRY[card.defId];
  if (!def) return false;
  if (def.targetRule === 'none') {
    return canPlayCard(battle.value, card.uid).ok;
  }
  return rows.some((r) => canPlayCard(battle.value, card.uid, r).ok);
}

function isPlotValidTarget(row: RowIndex): boolean {
  if (!selectedCard.value || !selectedDef.value) return false;
  if (selectedDef.value.targetRule !== 'empty_plot' && selectedDef.value.targetRule !== 'any_plot') {
    return false;
  }
  return canPlayCard(battle.value, selectedCard.value.uid, row).ok;
}

function isRowValidTarget(row: RowIndex): boolean {
  if (!selectedCard.value || !selectedDef.value) return false;
  if (selectedDef.value.targetRule !== 'row') return false;
  return canPlayCard(battle.value, selectedCard.value.uid, row).ok;
}

function clearModes(): void {
  selectedCardUid.value = null;
  shiftingAnimalUid.value = null;
  deployingAnimalUid.value = null;
}

function onCardClick(card: DeckCard): void {
  if (battle.value.status !== 'playing') return;
  shiftingAnimalUid.value = null;
  deployingAnimalUid.value = null;

  const def = CARD_REGISTRY[card.defId];
  if (!def) return;

  if (def.targetRule === 'none') {
    if (canPlayCard(battle.value, card.uid).ok) {
      playBattleCard(card.uid);
      selectedCardUid.value = null;
    }
    return;
  }

  selectedCardUid.value = selectedCardUid.value === card.uid ? null : card.uid;
}

function onPlotClick(row: RowIndex): void {
  if (selectedCard.value && isPlotValidTarget(row)) {
    playBattleCard(selectedCard.value.uid, row);
    selectedCardUid.value = null;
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
  if (selectedCard.value && isRowValidTarget(row)) {
    playBattleCard(selectedCard.value.uid, row);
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
  <div class="battle-page">
    <!-- Top Kraft Ribbon: Title, Daylight Dial / Sunlight Bar, End Day -->
    <header class="kraft-ribbon battle-topbar">
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>

      <div class="bt-left">
        <div class="bt-title">
          <h2 class="font-display">{{ battle.nodeTitle }}</h2>
          <span class="paper-pill">🌅 Day {{ battle.day }}</span>
        </div>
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

      <!-- CENTERPIECE: Brass Daylight Dial OR Solar Cascade Sunlight Bar -->
      <div v-if="battle.mode === 'daylight_dial'" class="dial-widget">
        <span class="dial-end">🌅 Dawn</span>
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
        <span class="dial-end">🌇 Dusk</span>
      </div>

      <div v-else class="solar-widget">
        <span class="paper-pill sun-pill">
          <CraftIcon name="sun" :size="15" /> {{ battle.sunlight }}/{{ battle.sunlightMax }} Sunlight
        </span>
        <small class="cascade-tip">✨ Heirloom Harvest = +1☀️ &amp; Draw 1!</small>
      </div>

      <div class="bt-right">
        <button type="button" class="paper-btn" @click="showLog = !showLog">
          📜 Log
        </button>
        <button type="button" class="paper-btn" aria-label="Toggle Sound" @click="toggleAudioMute">
          <CraftIcon :name="gameStore.muted ? 'sound_off' : 'sound_on'" :size="17" />
        </button>
        <button
          type="button"
          class="paper-btn gold diecut"
          :disabled="battle.status !== 'playing'"
          @click="endDayClick"
        >
          <CraftIcon name="moon" :size="15" />
          {{ battle.mode === 'daylight_dial' ? 'Rest → Dusk' : 'End Turn' }}
        </button>
      </div>
    </header>

    <!-- Action Prompt Ribbon (when targeting a Plot, Row, Shift, or Deploy) -->
    <div
      v-if="selectedCard || shiftingAnimalUid || deployingAnimalUid"
      class="prompt-ribbon animate-pop"
    >
      <span v-if="selectedCard && selectedDef">
        🎯 <strong>{{ selectedDef.name }}</strong> selected —
        <template v-if="selectedDef.targetRule === 'empty_plot'">click a glowing empty <strong>Soil Plot</strong> to sow!</template>
        <template v-else-if="selectedDef.targetRule === 'any_plot'">click a planted <strong>Soil Plot</strong> to tend!</template>
        <template v-else>click any highlighted <strong>Row</strong> to target!</template>
      </span>
      <span v-else-if="shiftingAnimalUid">
        ⇅ <strong>Tactical Shift (1/Day):</strong> click another Row to swap/slide your Animal there!
      </span>
      <span v-else-if="deployingAnimalUid">
        🐾 <strong>Deploy Companion:</strong> click an empty Animal Defender lane!
      </span>
      <button type="button" class="paper-btn cancel-btn" @click="clearModes">Cancel</button>
    </div>

    <!-- MAIN 3-ROW CORRUGATED CARDBOARD TABLETOP ARENA -->
    <main class="corrugated-slab arena-board">
      <div class="arena-col-headers">
        <span>🌱 SOIL PLOTS <small>(Harvest Free!)</small></span>
        <span>🐾 SANCTUARY DEFENDERS <small>({{ battle.freeShiftUsed ? 'Shift Used' : '1 Free Shift' }})</small></span>
        <span>⚠️ FARMERS &amp; MACHINES</span>
      </div>

      <div class="lanes-stack">
        <div
          v-for="row in rows"
          :key="row"
          class="garden-row"
          :class="{
            'row-targetable': isRowValidTarget(row) || Boolean(shiftingAnimalUid) || (Boolean(deployingAnimalUid) && !animalInRow(row)),
          }"
          @mouseenter="hoveredRow = row"
          @mouseleave="hoveredRow = undefined"
        >
          <!-- COL 1: SOIL PLOT -->
          <div
            class="soil-cell"
            :class="{
              planted: Boolean(battle.plots[row]),
              valid: isPlotValidTarget(row),
              ripening: ripeningRows.has(row),
              heirloom: battle.plots[row] && getCropStage(battle.plots[row]!) === 'heirloom',
            }"
            @click="onPlotClick(row)"
          >
            <template v-if="battle.plots[row]">
              <div class="crop-top">
                <span class="stage-tag" :class="getCropStage(battle.plots[row]!)">
                  {{ cropStageLabel(battle.plots[row]!) }}
                </span>
                <span class="crop-hp">❤️ {{ battle.plots[row]!.hp }}</span>
              </div>

              <div class="crop-mid">
                <img
                  class="crop-sprite standee-sprite"
                  :class="getCropStage(battle.plots[row]!)"
                  :src="battle.plots[row]!.sprite"
                  :alt="battle.plots[row]!.name"
                />
                <div class="crop-info">
                  <strong class="font-display">
                    {{ battle.plots[row]!.name }}
                    <template v-if="battle.plots[row]!.perennial">♻️</template>
                  </strong>
                  <div class="tick-bar">
                    <span
                      v-for="t in battle.plots[row]!.heirloomAt"
                      :key="t"
                      class="tick-pip"
                      :class="{
                        filled: t <= battle.plots[row]!.ticks,
                        heirloomPip: t === battle.plots[row]!.heirloomAt,
                      }"
                    ></span>
                    <small>{{ battle.plots[row]!.ticks }}/{{ battle.plots[row]!.heirloomAt }}</small>
                  </div>
                  <div v-if="battle.plots[row]!.scionIds.length > 0" class="unit-scions">
                    <span
                      v-for="sid in battle.plots[row]!.scionIds"
                      :key="sid"
                      class="mini-badge"
                      :style="{ background: SCION_REGISTRY[sid].color }"
                    >
                      {{ SCION_REGISTRY[sid].icon }}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                class="paper-btn harvest-btn"
                :class="{ gold: getCropStage(battle.plots[row]!) === 'heirloom', primary: getCropStage(battle.plots[row]!) === 'ripe' }"
                :disabled="battle.status !== 'playing'"
                @click.stop="onHarvestClick(row)"
              >
                🧺 Harvest: {{ cropHarvestSummary(battle.plots[row]!) }}
              </button>
            </template>

            <template v-else>
              <div class="empty-soil">
                <span class="soil-label">Row {{ row + 1 }} Soil Bed</span>
                <small v-if="isPlotValidTarget(row)" class="sow-cta">🌱 Click to Sow Here!</small>
                <small v-else>Select a Seed Packet to plant</small>
              </div>
            </template>
          </div>

          <!-- COL 2: SANCTUARY ANIMAL DEFENDER -->
          <div
            class="animal-cell"
            :class="{
              empty: !animalInRow(row),
              exposed: !animalInRow(row) && enemiesInRow(row).length > 0,
              shiftTarget: Boolean(shiftingAnimalUid) || (Boolean(deployingAnimalUid) && !animalInRow(row)),
              rowSelect: isRowValidTarget(row),
              willTrigger: animalInRow(row) && triggeringAnimalIds.has(animalInRow(row)!.uid),
            }"
            @click="onRowLaneClick(row)"
          >
            <template v-if="animalInRow(row)">
              <div class="unit-card animal-unit">
                <div class="unit-sprite-wrap">
                  <img
                    class="unit-sprite standee-sprite"
                    :src="animalInRow(row)!.sprite"
                    :alt="animalInRow(row)!.name"
                  />
                  <span
                    class="timer-dial ally-timer"
                    :title="`Auto-attacks in ${animalInRow(row)!.timer} tick(s)`"
                  >
                    ⏱ {{ animalInRow(row)!.timer }}
                  </span>
                </div>

                <div class="unit-meta">
                  <div class="unit-name-row">
                    <strong class="font-display">{{ animalInRow(row)!.name }}</strong>
                    <span v-if="animalInRow(row)!.role === 'leader'" class="leader-star">★</span>
                  </div>
                  <div class="stat-pills">
                    <span class="stat-chip hp">❤️ {{ animalInRow(row)!.hp }}/{{ animalInRow(row)!.maxHp }}</span>
                    <span v-if="animalInRow(row)!.armor > 0" class="stat-chip armor">🛡️ {{ animalInRow(row)!.armor }}</span>
                    <span class="stat-chip atk">⚔️ {{ animalInRow(row)!.attackDamage + animalInRow(row)!.boost }}</span>
                    <span v-if="animalInRow(row)!.thorns > 0" class="stat-chip status">🌿 {{ animalInRow(row)!.thorns }}</span>
                    <span v-if="animalInRow(row)!.acid > 0" class="stat-chip warn">🍋 {{ animalInRow(row)!.acid }}</span>
                  </div>
                  <small class="passive-tiny" :title="animalInRow(row)!.passiveDesc">
                    {{ animalInRow(row)!.passiveName }}
                  </small>
                  <div class="unit-actions">
                    <button
                      type="button"
                      class="mini-action-btn"
                      :disabled="battle.freeShiftUsed || battle.status !== 'playing'"
                      @click.stop="startShift(animalInRow(row)!.uid)"
                    >
                      ⇅ Shift
                    </button>
                    <button
                      v-if="animalInRow(row)!.role === 'companion'"
                      type="button"
                      class="mini-action-btn"
                      :disabled="battle.status !== 'playing'"
                      @click.stop="recallBattleCompanion(animalInRow(row)!.uid)"
                    >
                      🏡 Bench (+4)
                    </button>
                  </div>
                </div>
              </div>
            </template>

            <template v-else>
              <div class="empty-lane">
                <span v-if="deployingAnimalUid" class="deploy-cta">🐾 Click to Deploy Here!</span>
                <span v-else-if="shiftingAnimalUid" class="deploy-cta">⇅ Click to Shift Here!</span>
                <span v-else-if="enemiesInRow(row).length > 0" class="exposed-warn">
                  ⚠️ Unguarded! Plot at risk
                </span>
                <span v-else class="open-txt">Open Clover Lane</span>
              </div>
            </template>
          </div>

          <!-- COL 3: FARMERS, MACHINES & BARN RESCUE CAGE -->
          <div
            class="enemy-cell"
            :class="{ rowSelect: isRowValidTarget(row) }"
            @click="onRowLaneClick(row)"
          >
            <!-- Barn Rescue Cage! -->
            <div
              v-if="battle.barnRescue && !battle.barnRescue.freed && battle.barnRescue.row === row"
              class="unit-card cage-unit"
            >
              <img class="unit-sprite standee-sprite" src="/sprites/cage.png" alt="Burlap Cage" />
              <div class="unit-meta">
                <strong class="font-display">🔓 Rescue {{ battle.barnRescue.companionName }}!</strong>
                <div class="stat-pills">
                  <span class="stat-chip hp">📦 Cage HP: {{ battle.barnRescue.cageHp }}/{{ battle.barnRescue.cageMaxHp }}</span>
                </div>
                <small class="intent-txt">Hit Row {{ row + 1 }} to smash the padlock!</small>
              </div>
            </div>

            <div
              v-for="enemy in enemiesInRow(row)"
              :key="enemy.uid"
              class="unit-card enemy-unit"
              :class="{
                boss: enemy.isBoss,
                willTrigger: triggeringEnemyIds.has(enemy.uid),
              }"
            >
              <div class="unit-sprite-wrap">
                <img class="unit-sprite standee-sprite" :src="enemy.sprite" :alt="enemy.name" />
                <span
                  class="timer-dial enemy-timer"
                  :class="{ urgent: enemy.timer === 1 }"
                  :title="`Acts in ${enemy.timer} tick(s)`"
                >
                  ⏱ {{ enemy.timer }}
                </span>
              </div>
              <div class="unit-meta">
                <strong class="font-display">{{ enemy.name }}</strong>
                <div class="stat-pills">
                  <span class="stat-chip hp">❤️ {{ enemy.hp }}/{{ enemy.maxHp }}</span>
                  <span class="stat-chip atk">
                    {{ enemy.attackArc === 'lobbed' ? '💨' : enemy.attackArc === 'sweep' ? '🌾' : '🪓' }}
                    {{ enemy.attackDamage }}
                  </span>
                  <span v-if="enemy.burn > 0" class="stat-chip burn">🔥 {{ enemy.burn }}</span>
                  <span v-if="enemy.acid > 0" class="stat-chip warn">🍋 {{ enemy.acid }}</span>
                </div>
                <small class="intent-txt">{{ enemy.intentLabel }}</small>
              </div>
            </div>

            <div
              v-if="
                enemiesInRow(row).length === 0 &&
                !(battle.barnRescue && !battle.barnRescue.freed && battle.barnRescue.row === row)
              "
              class="clear-lane"
            >
              ✓ Row Clear
            </div>
          </div>
        </div>
      </div>

      <!-- Visual Cue Ticker & Sanctuary Bench Strip -->
      <div class="arena-footer">
        <div class="cue-ticker">
          <span
            v-for="cue in battle.recentCues.slice(-5)"
            :key="cue.id"
            class="cue-chip"
            :class="cue.tone"
          >
            {{ cue.text }}
          </span>
          <span v-if="battle.recentCues.length === 0" class="cue-idle">
            {{ battle.battleLog[0] }}
          </span>
        </div>

        <div v-if="benchedAnimals.length > 0" class="bench-strip">
          <span class="bench-label">🏡 Sanctuary Bench:</span>
          <button
            v-for="ba in benchedAnimals"
            :key="ba.uid"
            type="button"
            class="paper-btn bench-btn"
            :class="{ gold: deployingAnimalUid === ba.uid }"
            :disabled="ba.spooked || ba.benchCooldown > 0 || battle.status !== 'playing'"
            @click="startDeploy(ba.uid)"
          >
            <img class="bench-ico" :src="ba.sprite" :alt="ba.name" />
            {{ ba.name }}
            <small v-if="ba.spooked">(Spooked)</small>
            <small v-else-if="ba.benchCooldown > 0">(Resting 1d)</small>
            <small v-else>(Deploy!)</small>
          </button>
        </div>
      </div>
    </main>

    <!-- LIVE HOVER PREVIEW RIBBON -->
    <div class="preview-ribbon" :class="{ active: Boolean(hoverPreview) }">
      <template v-if="hoverPreview">
        <span class="preview-lead font-display">
          {{ battle.mode === 'daylight_dial' ? '☀️ Dial Preview:' : '🌻 Card Preview:' }}
        </span>
        <span
          v-for="(chip, idx) in hoverPreview.chips"
          :key="idx"
          class="p-chip"
          :class="chip.kind"
        >
          {{ chip.text }}
        </span>
      </template>
      <template v-else>
        <span class="preview-idle">
          Hover any Seed Packet to preview live crop ripening &amp; enemy timers • Deck: {{ battle.drawPile.length }} • Discard: {{ battle.discardPile.length }}
        </span>
      </template>
    </div>

    <!-- HAND OF CRIMPED SEED PACKETS -->
    <section class="hand-tray">
      <div class="hand-fan">
        <SeedCard
          v-for="card in battle.hand"
          :key="card.uid"
          :card="card"
          :mode="battle.mode"
          :selected="selectedCardUid === card.uid"
          :disabled="!isCardPlayableAnywhere(card) || (battle.mode === 'solar_cascade' && battle.sunlight < getEffectiveCardCost(card))"
          @mouseenter="hoveredCardUid = card.uid"
          @mouseleave="hoveredCardUid = null"
          @click="onCardClick(card)"
        />
      </div>
    </section>

    <!-- Battle Log Drawer -->
    <div v-if="showLog" class="modal-backdrop" @click.self="showLog = false">
      <div class="paper-card log-modal animate-pop">
        <div class="log-head">
          <h3 class="font-display">📜 Field Journal</h3>
          <button type="button" class="paper-btn" @click="showLog = false">Close</button>
        </div>
        <div class="log-lines scroll-soft">
          <p v-for="(line, i) in battle.battleLog" :key="i">{{ line }}</p>
        </div>
      </div>
    </div>

    <!-- Victory / Defeat Transition Overlay -->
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
.battle-page {
  max-width: 1260px;
  margin: 0 auto;
  padding: 10px 14px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.battle-topbar {
  padding: 8px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.bt-left,
.bt-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bt-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bt-title h2 {
  font-size: 1.05rem;
}

.relic-bar {
  display: flex;
  gap: 4px;
}

.relic-chip {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #fff9e8;
  border: 1.5px solid var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
}

/* Brass Daylight Dial */
.dial-widget {
  display: flex;
  align-items: center;
  gap: 7px;
  background: rgba(255, 250, 236, 0.92);
  border: 2px solid var(--ink);
  border-radius: 999px;
  padding: 4px 12px;
  box-shadow: inset 0 1px 0 #fff;
}

.dial-end {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.76rem;
  font-weight: 700;
}

.dial-pips {
  display: flex;
  gap: 5px;
}

.dial-pip {
  width: 30px;
  height: 26px;
  border-radius: 8px;
  border: 1.7px solid var(--ink);
  background: #f3e4c3;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.74rem;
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
  transform: translateY(-2px) scale(1.06);
  border-color: #a84214;
}

.solar-widget {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sun-pill {
  background: linear-gradient(180deg, #fff3b8, #f2c957);
  font-size: 0.88rem;
  padding: 4px 12px;
}

.cascade-tip {
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--ink);
}

.prompt-ribbon {
  background: linear-gradient(180deg, #fff5ce, #f6dc8d);
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 7px 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.86rem;
  font-weight: 700;
}

.cancel-btn {
  min-height: 28px;
  padding: 3px 10px;
  font-size: 0.78rem;
}

/* 3-Row Arena Board */
.arena-board {
  padding: 12px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.arena-col-headers {
  display: grid;
  grid-template-columns: 1.05fr 1fr 1.15fr;
  gap: 10px;
  padding: 0 4px;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.arena-col-headers small {
  font-family: 'Nunito', sans-serif;
  font-weight: 700;
}

.lanes-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.garden-row {
  display: grid;
  grid-template-columns: 1.05fr 1fr 1.15fr;
  gap: 10px;
  padding: 7px;
  border-radius: 13px;
  border: 1.8px solid rgba(74, 44, 23, 0.28);
  background: linear-gradient(90deg, #e7d4b2 0%, #e1edd1 44%, #ecdcc0 100%);
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.garden-row.row-targetable {
  border-color: #b56510;
  box-shadow: inset 0 0 0 2px rgba(246, 214, 116, 0.85);
}

/* Soil Plot Cell */
.soil-cell {
  background:
    repeating-linear-gradient(
      0deg,
      rgba(75, 45, 23, 0.08) 0px,
      rgba(75, 45, 23, 0.08) 3px,
      transparent 3px,
      transparent 10px
    ),
    linear-gradient(180deg, #c69d72, #a87b4f);
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 7px 9px;
  min-height: 112px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 5px;
  position: relative;
}

.soil-cell.planted {
  background:
    linear-gradient(180deg, rgba(255, 250, 236, 0.94), rgba(242, 229, 198, 0.96));
}

.soil-cell.heirloom {
  background: linear-gradient(180deg, #fff9dd, #f8e5a1);
  border-color: #a6670c;
}

.soil-cell.valid {
  cursor: pointer;
  box-shadow: 0 0 0 3px #f6d674;
}

.soil-cell.ripening {
  box-shadow: 0 0 0 3px #76be4b;
}

.crop-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.stage-tag {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 1.5px 7px;
  border-radius: 999px;
  border: 1.4px solid var(--ink);
  background: #efe2c1;
}

.stage-tag.ripe {
  background: #b7e393;
  color: #1f460d;
}

.stage-tag.heirloom {
  background: #f8d45a;
  color: #542d04;
}

.crop-hp {
  font-size: 0.73rem;
  font-weight: 800;
}

.crop-mid {
  display: flex;
  align-items: center;
  gap: 8px;
}

.crop-sprite {
  height: 46px;
  width: 46px;
  object-fit: contain;
}

.crop-sprite.seedling {
  transform: scale(0.84);
}

.crop-sprite.heirloom {
  transform: scale(1.08);
}

.crop-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tick-bar {
  display: flex;
  align-items: center;
  gap: 4px;
}

.tick-pip {
  width: 14px;
  height: 6px;
  border-radius: 999px;
  border: 1.2px solid var(--ink);
  background: #ead9b7;
}

.tick-pip.filled {
  background: #5ca138;
}

.tick-pip.filled.heirloomPip {
  background: #e8a71e;
}

.tick-bar small {
  font-size: 0.68rem;
  font-weight: 800;
  color: var(--ink-soft);
}

.harvest-btn {
  width: 100%;
  min-height: 28px;
  padding: 3px 8px;
  font-size: 0.74rem;
}

.empty-soil {
  margin: auto;
  text-align: center;
  color: #fff6e4;
  text-shadow: 0 1px 2px rgba(42, 20, 6, 0.55);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.soil-label {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.85rem;
}

.sow-cta {
  background: #f6d674;
  color: var(--ink);
  text-shadow: none;
  border: 1.5px solid var(--ink);
  border-radius: 999px;
  padding: 2px 9px;
  font-weight: 800;
}

/* Animal & Enemy Cells */
.animal-cell,
.enemy-cell {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 112px;
  padding: 4px;
  border-radius: 10px;
}

.animal-cell.shiftTarget,
.animal-cell.rowSelect,
.enemy-cell.rowSelect {
  cursor: pointer;
}

.animal-cell.exposed {
  background: rgba(201, 78, 59, 0.14);
  border: 1.6px dashed #b43e2d;
}

.animal-cell.willTrigger .animal-unit {
  box-shadow: 0 0 0 3px #6cc043, var(--shadow-cutout);
}

.unit-card {
  width: 100%;
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.94), rgba(246, 236, 214, 0.96));
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 7px 9px;
  box-shadow: var(--shadow-cutout);
  display: flex;
  align-items: center;
  gap: 9px;
}

.enemy-unit.boss {
  background: linear-gradient(180deg, #fff2e8, #f4d6c4);
  border-color: #8c271a;
}

.enemy-unit.willTrigger {
  box-shadow: 0 0 0 3px #d94432, var(--shadow-cutout);
}

.cage-unit {
  background: linear-gradient(180deg, #f3f7df, #dcebc2);
  border-color: #386520;
}

.unit-sprite-wrap {
  position: relative;
  flex-shrink: 0;
}

.unit-sprite {
  height: 68px;
  width: 68px;
  object-fit: contain;
}

.timer-dial {
  position: absolute;
  top: -5px;
  right: -6px;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 999px;
  border: 1.7px solid var(--ink);
  box-shadow: 0 2px 3px rgba(38, 17, 4, 0.25);
}

.ally-timer {
  background: #f5d66b;
  color: var(--ink);
}

.enemy-timer {
  background: #f4d7cb;
  color: #6b1d12;
}

.enemy-timer.urgent {
  background: #c94835;
  color: #fffdf5;
}

.unit-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.unit-name-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.leader-star {
  color: #c9860e;
  font-size: 0.85rem;
}

.stat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.stat-chip {
  font-size: 0.7rem;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 7px;
  border: 1.2px solid rgba(74, 44, 23, 0.45);
  background: #fffdf7;
}

.stat-chip.armor { background: #d6ebf3; }
.stat-chip.burn { background: #fbd4c4; color: #8c2312; }
.stat-chip.warn { background: #faf0b8; color: #694906; }
.stat-chip.status { background: #e6dcf5; color: #46236b; }

.passive-tiny,
.intent-txt {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.unit-actions {
  display: flex;
  gap: 5px;
  margin-top: 2px;
}

.mini-action-btn {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.69rem;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 7px;
  border: 1.4px solid var(--ink);
  background: #faf0da;
  color: var(--ink);
  cursor: pointer;
}

.mini-action-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.empty-lane,
.clear-lane {
  margin: auto;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--ink-soft);
  text-align: center;
}

.exposed-warn {
  color: #a12c1d;
}

.deploy-cta {
  background: #f6d674;
  color: var(--ink);
  border: 1.5px solid var(--ink);
  border-radius: 999px;
  padding: 4px 10px;
}

.unit-scions {
  display: flex;
  gap: 3px;
}

.mini-badge {
  font-size: 0.65rem;
  padding: 0 4px;
  border-radius: 5px;
  border: 1px solid var(--ink);
}

/* Arena Footer: Cues & Bench */
.arena-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 2px;
}

.cue-ticker {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.cue-chip {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1.3px solid var(--ink);
  background: #fff9e8;
}

.cue-chip.damage { background: #fad5cc; color: #7c1f12; }
.cue-chip.heal { background: #daf2cc; color: #255312; }
.cue-chip.armor { background: #d6ebf3; color: #194759; }
.cue-chip.harvest,
.cue-chip.ripen { background: #fff0b3; color: #694106; }

.cue-idle {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.bench-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.bench-label {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.78rem;
  font-weight: 700;
}

.bench-btn {
  min-height: 30px;
  padding: 3px 9px;
  font-size: 0.76rem;
}

.bench-ico {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

/* Live Hover Preview Ribbon */
.preview-ribbon {
  background: rgba(252, 245, 229, 0.94);
  border: 2px solid var(--ink);
  border-radius: 12px;
  padding: 7px 12px;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  min-height: 38px;
  box-shadow: 0 3px 8px rgba(38, 17, 4, 0.18);
}

.preview-ribbon.active {
  background: linear-gradient(180deg, #fffdf4, #f7ebd0);
}

.preview-lead {
  font-size: 0.82rem;
  font-weight: 700;
}

.preview-idle {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.p-chip {
  font-size: 0.75rem;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1.4px solid var(--ink);
}

.p-chip.good { background: #dff2c9; color: #244f10; }
.p-chip.warn { background: #fae7a8; color: #633d06; }
.p-chip.danger { background: #f8cbc2; color: #7c1c10; }

/* Card Hand */
.hand-tray {
  padding: 4px 0 6px;
}

.hand-fan {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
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
  z-index: 50;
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

.result-modal {
  text-align: center;
  align-items: center;
}

.result-modal p {
  margin: 0;
  font-weight: 700;
  color: var(--ink-soft);
}

.log-head {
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

@media (max-width: 860px) {
  .arena-col-headers {
    display: none;
  }
  .garden-row {
    grid-template-columns: 1fr;
  }
}
</style>
