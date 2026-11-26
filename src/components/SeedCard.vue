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
  inHand?: boolean;
}>();

const def = computed(() => CARD_REGISTRY[props.card.defId]);
const cost = computed(() => getEffectiveCardCost(props.card));
const costText = computed(() => (props.mode === 'solar_cascade' ? `${cost.value}☀️` : `${cost.value}h`));
const scions = computed(() => props.card.scionIds.map((id) => SCION_REGISTRY[id]).filter(Boolean));
const isPerennial = computed(
  () => Boolean(def.value?.perennial || props.card.scionIds.includes('perennial_root'))
);

const backdropUrl = computed(() => {
  if (!def.value) return '/ui/card-bg-nourish.jpg';
  if (def.value.kind === 'seed') {
    if (isPerennial.value) return '/ui/card-bg-perennial.jpg';
    return def.value.cropFamily === 'revolt'
      ? '/ui/card-bg-revolt.jpg'
      : '/ui/card-bg-nourish.jpg';
  }
  const waterIds = new Set(['watering_can', 'sunbeam_mist', 'compost_toss']);
  return waterIds.has(def.value.id) ? '/ui/card-bg-water.jpg' : '/ui/card-bg-action.jpg';
});

const familyBadge = computed(() => {
  if (!def.value) return { icon: '🐾', label: 'Action' };
  if (def.value.kind === 'action') return { icon: '🐾', label: 'Action' };
  if (isPerennial.value) return { icon: '♻️', label: 'Perennial' };
  return def.value.cropFamily === 'revolt'
    ? { icon: '🔥', label: 'Revolt' }
    : { icon: '🌱', label: 'Nourish' };
});
</script>

<template>
  <button
    v-if="def"
    type="button"
    class="illustrated-card"
    :class="{
      selected,
      disabled,
      compact,
      'in-hand': inHand,
      revolt: def.cropFamily === 'revolt',
      nourish: def.cropFamily === 'nourish',
      perennial: isPerennial,
      action: def.kind === 'action',
    }"
    :disabled="disabled"
  >
    <!-- Torn washi tape strip when Scions are attached -->
    <div v-if="scions.length > 0" class="card-washi-corner" aria-hidden="true"></div>

    <!-- Overlapping Brass / Wax-Seal Cost Medallion -->
    <span class="cost-medallion" :style="{ background: def.accentColor }">
      {{ costText }}
    </span>

    <!-- Top-right Family Crest Pill -->
    <span class="family-crest">
      {{ familyBadge.icon }} {{ familyBadge.label }}
    </span>

    <!-- Full-Bleed Hand-Painted Watercolor Art Illustration -->
    <div class="art-scene" :style="{ backgroundImage: `url(${backdropUrl})` }">
      <div class="art-vignette"></div>
      <img class="card-sprite standee-sprite" :src="def.sprite" :alt="def.name" draggable="false" />
    </div>

    <!-- Stitched Parchment Name Ribbon across the Art Seam -->
    <div class="name-ribbon font-display" :style="{ '--accent': def.accentColor }">
      {{ def.name }}
    </div>

    <!-- Bottom Rules Panel: 3-Stage Ripening Ladder OR Action Rules -->
    <div class="card-body">
      <div v-if="def.kind === 'seed' && def.stages" class="stages-ladder">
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
    </div>
  </button>
</template>

<style scoped>
.illustrated-card {
  width: 172px;
  min-height: 240px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  text-align: left;
  cursor: grab;
  color: var(--ink);
  position: relative;
  border-radius: 14px;
  border: 2.3px solid var(--ink);
  background:
    linear-gradient(180deg, #fffdf6 0%, #f5e6c6 100%),
    var(--tex-paper) center / 300px 300px repeat;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 250, 0.92),
    0 3px 0 #b89460,
    0 8px 16px rgba(34, 15, 4, 0.28);
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease, filter 0.14s ease;
  flex-shrink: 0;
  overflow: visible;
}

.illustrated-card.in-hand {
  touch-action: none;
}

.illustrated-card.compact {
  width: 156px;
  min-height: 214px;
  padding: 5px;
}

.illustrated-card:active:not(:disabled) {
  cursor: grabbing;
}

.illustrated-card.nourish {
  background: linear-gradient(180deg, #fbfdf4 0%, #e9efd8 100%);
}

.illustrated-card.revolt {
  background: linear-gradient(180deg, #fffaf4 0%, #f7e1ce 100%);
}

.illustrated-card.perennial {
  background: linear-gradient(180deg, #f6f2fb 0%, #e8ddf2 100%);
}

.illustrated-card:not(.in-hand):hover:not(:disabled) {
  transform: translateY(-7px) rotate(-0.8deg) scale(1.02);
  box-shadow:
    inset 0 1px 0 #fff,
    0 5px 0 #b89460,
    0 16px 24px rgba(34, 15, 4, 0.34);
  z-index: 8;
}

.illustrated-card.selected {
  border-color: #b56510;
  box-shadow:
    0 0 0 3px #f6d674,
    0 6px 0 #9f7118,
    0 18px 28px rgba(34, 15, 4, 0.38);
}

.illustrated-card.disabled {
  opacity: 0.56;
  cursor: not-allowed;
  filter: saturate(0.65);
}

/* Wax-seal Cost Orb overlapping top-left corner */
.cost-medallion {
  position: absolute;
  top: -8px;
  left: -8px;
  z-index: 6;
  min-width: 34px;
  height: 34px;
  padding: 0 7px;
  border-radius: 50%;
  border: 2.2px solid var(--ink);
  color: #fffdf5;
  font-family: 'Fredoka', sans-serif;
  font-weight: 700;
  font-size: 0.86rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    inset 0 2px 3px rgba(255, 255, 240, 0.45),
    0 2.5px 0 rgba(74, 44, 23, 0.72),
    0 4px 8px rgba(34, 15, 4, 0.32);
  text-shadow: 0 1px 1px rgba(36, 16, 4, 0.55);
}

.family-crest {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 4;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.64rem;
  font-weight: 700;
  color: var(--ink);
  background: rgba(255, 252, 243, 0.9);
  border: 1.4px solid var(--ink);
  border-radius: 999px;
  padding: 1.5px 7px;
  box-shadow: 0 1.5px 3px rgba(38, 17, 4, 0.22);
}

.card-washi-corner {
  position: absolute;
  top: -7px;
  right: -10px;
  width: 58px;
  height: 17px;
  background: var(--tex-washi) center / 100% 100% no-repeat;
  transform: rotate(24deg);
  pointer-events: none;
  z-index: 7;
}

/* Full-bleed Painted Watercolor Art Window */
.art-scene {
  position: relative;
  height: 104px;
  border-radius: 10px 10px 6px 6px;
  border: 1.8px solid var(--ink);
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.illustrated-card.compact .art-scene {
  height: 88px;
}

.art-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 56%, rgba(255, 252, 242, 0.16) 20%, rgba(54, 28, 10, 0.22) 100%);
  pointer-events: none;
}

.card-sprite {
  position: relative;
  z-index: 2;
  height: 82px;
  width: auto;
  max-width: 86%;
  object-fit: contain;
  filter: drop-shadow(0 5px 6px rgba(34, 15, 4, 0.36));
  transition: transform 0.18s ease;
}

.illustrated-card.compact .card-sprite {
  height: 70px;
}

.illustrated-card:hover:not(:disabled) .card-sprite {
  transform: scale(1.08) translateY(-2px);
}

/* Stitched Parchment Ribbon Banner */
.name-ribbon {
  margin: -11px 6px 4px;
  position: relative;
  z-index: 5;
  background: linear-gradient(180deg, #fffdf5 0%, #f5e5c3 100%);
  border: 1.8px solid var(--ink);
  border-radius: 8px;
  padding: 2.5px 6px;
  text-align: center;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
  box-shadow: 0 2px 0 rgba(74, 44, 23, 0.25);
}

.card-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 2px 1px;
}

.stages-ladder {
  display: flex;
  flex-direction: column;
  gap: 2.5px;
  margin-top: auto;
  background: rgba(255, 253, 246, 0.85);
  border: 1.3px solid rgba(74, 44, 23, 0.2);
  border-radius: 8px;
  padding: 4px 5px;
}

.stage-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  font-size: 0.65rem;
  line-height: 1.18;
  font-weight: 700;
  color: var(--ink-soft);
}

.stage-row.ripe {
  color: #2c5915;
}

.stage-row.heirloom {
  color: #8c4d0d;
}

.stage-dot {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 0.58rem;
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
  margin: auto 0 0;
  font-size: 0.72rem;
  line-height: 1.26;
  font-weight: 700;
  color: var(--ink-soft);
  background: rgba(255, 253, 246, 0.85);
  border: 1.3px solid rgba(74, 44, 23, 0.2);
  border-radius: 8px;
  padding: 6px 7px;
}

.scion-row {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.scion-stamp {
  font-size: 0.6rem;
  font-weight: 800;
  color: #fffdf5;
  padding: 1.5px 5px;
  border-radius: 6px;
  border: 1.2px solid var(--ink);
  text-shadow: 0 1px 0 rgba(30, 12, 4, 0.45);
}

@media (max-width: 680px) {
  .illustrated-card.in-hand {
    width: 106px;
    min-height: 164px;
    padding: 4px;
    border-radius: 11px;
  }
  .illustrated-card.in-hand .art-scene {
    height: 60px;
  }
  .illustrated-card.in-hand .card-sprite {
    height: 48px;
  }
  .illustrated-card.in-hand .name-ribbon {
    font-size: 0.68rem;
    margin: -8px 2px 2px;
    padding: 1.5px 3px;
  }
  .illustrated-card.in-hand .stage-row,
  .illustrated-card.in-hand .action-desc {
    font-size: 0.54rem;
    line-height: 1.15;
  }
  .illustrated-card.in-hand .stage-dot {
    width: 12px;
    height: 12px;
    font-size: 0.52rem;
  }
  .illustrated-card.in-hand .family-crest {
    display: none;
  }
  .illustrated-card.in-hand .cost-medallion {
    min-width: 24px;
    height: 24px;
    font-size: 0.68rem;
    top: -6px;
    left: -5px;
  }
}
</style>
