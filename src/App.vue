<script setup lang="ts">
import { computed } from 'vue';
import BattleBoard from './components/BattleBoard.vue';
import NodeModal from './components/NodeModal.vue';
import RunSummary from './components/RunSummary.vue';
import SanctuaryHub from './components/SanctuaryHub.vue';
import TrailMap from './components/TrailMap.vue';
import { gameStore } from './stores/gameStore';

const activeView = computed(() => {
  if (gameStore.screen === 'sanctuary' || !gameStore.run) return 'sanctuary';
  if (gameStore.battle) return 'battle';
  const st = gameStore.run.status;
  if (st === 'victory' || st === 'defeat') return 'summary';
  if (st === 'reward' || st === 'market' || st === 'graft_bench' || st === 'event') return 'node';
  return 'map';
});
</script>

<template>
  <div class="app-shell">
    <div v-if="gameStore.bannerToast" class="toast-banner animate-pop" role="status">
      {{ gameStore.bannerToast }}
    </div>

    <SanctuaryHub v-if="activeView === 'sanctuary'" />
    <BattleBoard v-else-if="activeView === 'battle'" />
    <NodeModal v-else-if="activeView === 'node'" />
    <RunSummary v-else-if="activeView === 'summary'" />
    <TrailMap v-else />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
  position: relative;
}

.toast-banner {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
  background: linear-gradient(180deg, #fff6cf, #f4d67c);
  border: 2px solid var(--ink);
  border-radius: 999px;
  padding: 7px 16px;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--ink);
  box-shadow: 0 6px 16px rgba(38, 17, 4, 0.30);
  pointer-events: none;
}
</style>
