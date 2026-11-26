<script setup lang="ts">
import { computed } from 'vue';
import { gameStore, returnToSanctuaryHub } from '../stores/gameStore';

const run = computed(() => gameStore.run!);
const isVictory = computed(() => run.value.status === 'victory');
const ripePotCount = computed(
  () => gameStore.meta.windowsill.filter((p) => p && p.growth >= p.maxGrowth).length
);
</script>

<template>
  <div class="summary-wrap">
    <section class="corrugated-slab summary-card animate-pop">
      <div class="washi-tape"></div>
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>

      <div class="summary-head">
        <img
          class="summary-hero standee-sprite"
          :src="run.animals[0]?.sprite ?? '/sprites/cow.png'"
          :alt="run.animals[0]?.name"
        />
        <div>
          <span class="paper-pill" :class="isVictory ? 'win-pill' : 'loss-pill'">
            {{ isVictory ? '🌻 Spring Sanctuary Secured!' : '🏡 Safe Retreat to Sanctuary' }}
          </span>
          <h1 class="font-display">
            {{ isVictory ? 'Captain Scarecrow Toppled!' : 'The Crew Lives to Sow Another Day' }}
          </h1>
          <p class="summary-sub">
            {{
              isVictory
                ? 'Your rescued crew kept the Spring beds thriving and drove the straw warden right off the patch!'
                : 'Your animals regrouped safely behind the Open Gate with salvaged Heirloom Seeds for next time.'
            }}
          </p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="seed-packet stat-box">
          <small>Mode</small>
          <strong>{{ run.mode === 'daylight_dial' ? '☀️ Daylight Dial' : '🌻 Solar Cascade' }}</strong>
        </div>
        <div class="seed-packet stat-box">
          <small>Battles Won</small>
          <strong>{{ run.battlesWon }}</strong>
        </div>
        <div class="seed-packet stat-box">
          <small>Heirlooms Harvested</small>
          <strong>✨ {{ run.heirloomsHarvested }}</strong>
        </div>
        <div class="seed-packet stat-box">
          <small>Sanctuary Bank</small>
          <strong>🌱 {{ gameStore.meta.heirloomSeeds }} Seeds</strong>
        </div>
      </div>

      <div v-if="gameStore.unlockedNotices.length > 0" class="unlock-banner">
        <strong>🎉 New Sanctuary Unlocks!</strong>
        <span>{{ gameStore.unlockedNotices.join(' • ') }}</span>
      </div>

      <div v-if="ripePotCount > 0" class="pot-banner">
        🪴 <strong>{{ ripePotCount }} Windowsill Pot{{ ripePotCount > 1 ? 's are' : ' is' }} ripe</strong> back at the Open Gate Sanctuary — harvest them into a Lunchbox Perk!
      </div>

      <div class="summary-actions">
        <button class="paper-btn primary diecut big-btn" @click="returnToSanctuaryHub">
          🏡 Return to Open Gate Sanctuary
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.summary-wrap {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.summary-card {
  width: 100%;
  max-width: 680px;
  padding: 28px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.summary-head {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.summary-hero {
  height: 110px;
  width: auto;
}

.summary-head h1 {
  font-size: 1.7rem;
  margin-top: 6px;
}

.summary-sub {
  margin: 6px 0 0;
  color: var(--ink-soft);
  font-weight: 700;
  font-size: 0.92rem;
}

.win-pill {
  background: #dff0ca;
  color: #295314;
}

.loss-pill {
  background: #f8dfd6;
  color: #7c2718;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  gap: 10px;
}

.stat-box {
  padding: 14px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: center;
}

.stat-box small {
  font-size: 0.72rem;
  text-transform: uppercase;
  font-weight: 800;
  color: var(--ink-soft);
}

.stat-box strong {
  font-family: 'Fredoka', sans-serif;
  font-size: 1.05rem;
}

.unlock-banner {
  background: linear-gradient(180deg, #fff5cc, #f6e095);
  border: 2px solid var(--ink);
  border-radius: 12px;
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-weight: 700;
}

.pot-banner {
  background: #eaf5dc;
  border: 2px dashed #4a7d2b;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 0.88rem;
  font-weight: 700;
}

.summary-actions {
  display: flex;
  justify-content: center;
}

.big-btn {
  font-size: 1.02rem;
  padding: 11px 22px;
}
</style>
