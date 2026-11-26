<script setup lang="ts">
import { computed } from 'vue';
import { CARD_REGISTRY } from '../data/cards';
import { SCION_REGISTRY } from '../data/scions';
import { getEffectiveCardCost } from '../engine/combat';
import type { DeckCard, GameMode } from '../engine/types';

const props = defineProps<{
  card: DeckCard;
  mode?: GameMode;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
}>();

const def = computed(() => CARD_REGISTRY[props.card.defId]);
const cost = computed(() => getEffectiveCardCost(props.card));
const costText = computed(() => (props.mode === 'solar_cascade' ? `${cost.value}☀️` : `${cost.value}h`));
const scions = computed(() => props.card.scionIds.map((id) => SCION_REGISTRY[id]).filter(Boolean));
const isPerennial = computed(
  () => Boolean(def.value?.perennial || props.card.scionIds.includes('perennial_root'))
);
const kindTag = computed(() => {
  if (!def.value) return '';
  if (def.value.kind === 'action') return 'Action';
  return def.value.cropFamily === 'revolt' ? 'Revolt Seed' : 'Nourish Seed';
});
</script>

<template>
  <button
    v-if="def"
    type="button"
    class="seed-packet card-shell"
    :class="{
      selected,
      disabled,
      compact,
      revolt: def.cropFamily === 'revolt',
      nourish: def.cropFamily === 'nourish',
      action: def.kind === 'action',
    }"
    :disabled="disabled"
  >
    <!-- Torn washi tape corner when Scions are attached! -->
    <div v-if="scions.length > 0" class="card-washi-corner" aria-hidden="true"></div>

    <!-- Top Cost & Family Bar -->
    <div class="card-top">
      <span class="cost-badge" :style="{ background: def.accentColor }">
        {{ costText }}
      </span>
      <span class="kind-chip">
        {{ kindTag }}<template v-if="isPerennial"> • ♻️</template>
      </span>
    </div>

    <!-- Watercolor Art Medallion -->
    <div class="art-frame" :style="{ '--accent': def.accentColor }">
      <img class="card-sprite standee-sprite" :src="def.sprite" :alt="def.name" />
    </div>

    <div class="card-title font-display">{{ def.name }}</div>

    <!-- Seed 3-Stage Ripening Ladder OR Action Description -->
    <div v-if="def.kind === 'seed' && def.stages" class="stages-box">
      <div class="stage-row">
        <span class="stage-dot s1">1</span>
        <span class="stage-txt">{{ def.stages.seedling.summary }}</span>
      </div>
      <div class="stage-row ripe">
        <span class="stage-dot s2">2</span>
        <span class="stage-txt">{{ def.stages.ripe.summary }}</span>
      </div>
      <div class="stage-row heirloom">
        <span class="stage-dot s3">★</span>
        <span class="stage-txt">{{ def.stages.heirloom.summary }}</span>
      </div>
    </div>
    <p v-else class="action-desc">{{ def.description }}</p>

    <!-- Attached Washi-Tape Scion Stamps -->
    <div v-if="scions.length > 0" class="scion-row">
      <span
        v-for="s in scions"
        :key="s.id"
        class="scion-stamp"
        :style="{ background: s.color }"
        :title="`${s.name}: ${s.cardSummary}`"
      >
        {{ s.icon }} {{ s.name }}
      </span>
    </div>
  </button>
</template>

<style scoped>
.card-shell {
  width: 174px;
  min-height: 234px;
  padding: 13px 9px 9px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  transition: transform 0.14s ease, box-shadow 0.14s ease, filter 0.14s ease;
  flex-shrink: 0;
}

.card-shell.compact {
  width: 158px;
  min-height: 210px;
  padding: 11px 8px 8px;
}

.card-shell:hover:not(:disabled) {
  transform: translateY(-7px) rotate(-0.6deg);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 250, 0.95),
    0 5px 0 #c6a574,
    0 14px 22px rgba(38, 17, 4, 0.28);
  z-index: 6;
}

.card-shell.selected {
  transform: translateY(-11px) scale(1.03);
  border-color: #b56510;
  box-shadow:
    0 0 0 3px #f6d674,
    0 6px 0 #9f7118,
    0 16px 26px rgba(38, 17, 4, 0.34);
  z-index: 8;
}

.card-shell.disabled {
  opacity: 0.56;
  cursor: not-allowed;
  filter: saturate(0.75);
}

.card-washi-corner {
  position: absolute;
  top: 4px;
  right: -14px;
  width: 56px;
  height: 15px;
  background: var(--tex-washi) center / 100% 100% no-repeat;
  transform: rotate(26deg);
  opacity: 0.92;
  pointer-events: none;
  z-index: 3;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.cost-badge {
  font-family: 'Fredoka', sans-serif;
  font-weight: 700;
  font-size: 0.8rem;
  color: #fffdf5;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1.6px solid var(--ink);
  box-shadow: 0 1.5px 0 rgba(74, 44, 23, 0.4);
  text-shadow: 0 1px 0 rgba(36, 16, 4, 0.45);
}

.kind-chip {
  font-size: 0.66rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--ink-soft);
  background: rgba(232, 214, 176, 0.7);
  padding: 2px 6px;
  border-radius: 999px;
  border: 1px solid rgba(74, 44, 23, 0.25);
}

.art-frame {
  height: 66px;
  border-radius: 10px;
  border: 1.5px solid rgba(74, 44, 23, 0.28);
  background: radial-gradient(circle at 50% 62%, rgba(255, 253, 245, 0.92), color-mix(in srgb, var(--accent) 18%, #f2e2c2));
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.card-shell.compact .art-frame {
  height: 54px;
}

.card-sprite {
  height: 58px;
  width: auto;
  object-fit: contain;
}

.card-shell.compact .card-sprite {
  height: 48px;
}

.card-title {
  font-size: 0.93rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--ink);
}

.stages-box {
  display: flex;
  flex-direction: column;
  gap: 2.5px;
  margin-top: auto;
  background: rgba(255, 252, 244, 0.72);
  border: 1px solid rgba(74, 44, 23, 0.18);
  border-radius: 8px;
  padding: 4px 5px;
}

.stage-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  font-size: 0.67rem;
  line-height: 1.18;
  font-weight: 700;
  color: var(--ink-soft);
}

.stage-row.ripe {
  color: #325e19;
}

.stage-row.heirloom {
  color: #8c4d0d;
}

.stage-dot {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 0.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  border: 1px solid var(--ink);
}

.stage-dot.s1 { background: #e8d5ad; color: var(--ink); }
.stage-dot.s2 { background: #8ac462; color: #1c3a0c; }
.stage-dot.s3 { background: #f5cc42; color: #4a2c17; }

.action-desc {
  margin: 0;
  margin-top: auto;
  font-size: 0.74rem;
  line-height: 1.28;
  font-weight: 700;
  color: var(--ink-soft);
  background: rgba(255, 252, 244, 0.7);
  border: 1px solid rgba(74, 44, 23, 0.16);
  border-radius: 8px;
  padding: 6px;
}

.scion-row {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 2px;
}

.scion-stamp {
  font-size: 0.62rem;
  font-weight: 800;
  color: #fffdf5;
  padding: 1.5px 5px;
  border-radius: 6px;
  border: 1.2px solid var(--ink);
  text-shadow: 0 1px 0 rgba(30, 12, 4, 0.45);
}
</style>
