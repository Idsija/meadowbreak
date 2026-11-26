<script setup lang="ts">
import { computed, ref } from 'vue';
import { CARD_REGISTRY } from '../data/cards';
import { RELIC_REGISTRY } from '../data/relics';
import { SCION_REGISTRY } from '../data/scions';
import { getAvailableNextNodeIds } from '../engine/run';
import type { TrailNode } from '../engine/types';
import {
  enterTrailNode,
  gameStore,
  returnToSanctuaryHub,
  tapeScionOnAnimal,
  tapeScionOnCard,
  toggleAudioMute,
} from '../stores/gameStore';
import CraftIcon from './CraftIcon.vue';
import SeedCard from './SeedCard.vue';

const run = computed(() => gameStore.run!);
const availableIds = computed(() => new Set(getAvailableNextNodeIds(run.value)));
const showDeckModal = ref(false);
const activeScionIdx = ref<number | null>(null);

const stages = computed(() => {
  const grouped: TrailNode[][] = [[], [], [], [], []];
  for (const n of run.value.nodes) {
    if (grouped[n.stage]) grouped[n.stage].push(n);
  }
  return grouped;
});

function nodeSprite(type: TrailNode['type']): string {
  switch (type) {
    case 'skirmish':
      return '/sprites/digger.png';
    case 'barn_rescue':
      return '/sprites/cage.png';
    case 'event':
      return '/sprites/beehive.png';
    case 'market':
      return '/sprites/corn.png';
    case 'graft_bench':
      return '/sprites/sprinkler.png';
    case 'elite':
      return '/sprites/mower.png';
    case 'boss':
      return '/sprites/scarecrow.png';
  }
}

function nodeTag(type: TrailNode['type']): string {
  switch (type) {
    case 'skirmish':
      return 'Skirmish';
    case 'barn_rescue':
      return 'Barn Rescue';
    case 'event':
      return 'Wild Patch';
    case 'market':
      return 'Compost Market';
    case 'graft_bench':
      return 'Grafting Bench';
    case 'elite':
      return 'Elite Fight';
    case 'boss':
      return 'Season Boss';
  }
}

function startTapingScion(index: number): void {
  activeScionIdx.value = activeScionIdx.value === index ? null : index;
  if (activeScionIdx.value !== null) {
    showDeckModal.value = true;
  }
}

function applyScionToDeckCard(cardUid: string): void {
  if (activeScionIdx.value === null) return;
  if (tapeScionOnCard(activeScionIdx.value, cardUid)) {
    activeScionIdx.value = null;
  }
}

function applyScionToCrewAnimal(animalUid: string): void {
  if (activeScionIdx.value === null) return;
  if (tapeScionOnAnimal(activeScionIdx.value, animalUid)) {
    activeScionIdx.value = null;
  }
}
</script>

<template>
  <div class="trail-page">
    <!-- Top Kraft Ribbon -->
    <header class="kraft-ribbon trail-topbar">
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>
      <div class="tb-left">
        <h2 class="font-display">
          <CraftIcon name="map" :size="19" /> {{ run.seasonName }}
        </h2>
        <span class="paper-pill">
          {{ run.mode === 'daylight_dial' ? '☀️ Daylight Dial (6h)' : '🌻 Solar Cascade' }}
        </span>
        <span class="paper-pill">🌱 {{ run.seeds }} Seeds</span>
        <span class="paper-pill">🃏 {{ run.deck.length }} Cards</span>
      </div>
      <div class="tb-right">
        <button type="button" class="paper-btn" @click="showDeckModal = true">
          🃏 View Seed Pouch ({{ run.deck.length }})
        </button>
        <button type="button" class="paper-btn" aria-label="Toggle Sound" @click="toggleAudioMute">
          <CraftIcon :name="gameStore.muted ? 'sound_off' : 'sound_on'" :size="17" />
        </button>
        <button type="button" class="paper-btn" @click="returnToSanctuaryHub">
          🏡 Sanctuary
        </button>
      </div>
    </header>

    <div v-if="run.activeLunchboxLabel" class="lunch-strip">
      🎒 <strong>Active Lunchbox:</strong> {{ run.activeLunchboxLabel }}
    </div>

    <div class="trail-layout">
      <!-- Branching Spring Garden Trail -->
      <section class="corrugated-slab map-board">
        <div class="washi-tape"></div>
        <div class="map-head">
          <div>
            <h3 class="font-display">Spring Garden Trail</h3>
            <small>Choose a glowing seed-packet stop to march toward Captain Scarecrow!</small>
          </div>
        </div>

        <div class="stages-track">
          <div v-for="(stageNodes, sIdx) in stages" :key="sIdx" class="stage-col">
            <div class="stage-caption">
              {{ sIdx === 4 ? 'FINAL BOSS' : `STOP ${sIdx + 1}` }}
            </div>
            <div class="stage-nodes">
              <button
                v-for="node in stageNodes"
                :key="node.id"
                type="button"
                class="seed-packet node-card"
                :class="{
                  available: availableIds.has(node.id),
                  completed: node.completed,
                  boss: node.type === 'boss',
                  rescue: node.type === 'barn_rescue',
                  elite: node.type === 'elite',
                }"
                :disabled="!availableIds.has(node.id)"
                @click="enterTrailNode(node.id)"
              >
                <div class="node-head">
                  <img class="node-sprite standee-sprite" :src="nodeSprite(node.type)" :alt="node.name" />
                  <div class="node-badges">
                    <span class="type-pill">{{ nodeTag(node.type) }}</span>
                    <span class="state-pill">
                      <template v-if="node.completed">✓ Cleared</template>
                      <template v-else-if="availableIds.has(node.id)">▶ Enter</template>
                      <template v-else>Locked</template>
                    </span>
                  </div>
                </div>
                <strong class="node-title font-display">{{ node.name }}</strong>
                <small class="node-sub">{{ node.subtitle }}</small>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Right Sidebar: Crew, Washi-Tape Scions & Soil Relics -->
      <aside class="trail-sidebar">
        <div class="paper-card side-card">
          <h3 class="font-display">🐾 Sanctuary Crew ({{ run.animals.length }}/3)</h3>
          <div class="crew-list">
            <div v-for="animal in run.animals" :key="animal.uid" class="seed-packet crew-row">
              <img class="crew-sprite standee-sprite" :src="animal.sprite" :alt="animal.name" />
              <div class="crew-meta">
                <div class="crew-line">
                  <strong>{{ animal.name }}</strong>
                  <span class="paper-pill">❤️ {{ animal.hp }}/{{ animal.maxHp }}</span>
                </div>
                <small>⏱ {{ animal.timerMax }} • ⚔️ {{ animal.attackDamage }} • {{ animal.passiveName }}</small>
                <div v-if="animal.scionIds.length > 0" class="mini-scions">
                  <span
                    v-for="sid in animal.scionIds"
                    :key="sid"
                    class="scion-pill"
                    :style="{ background: SCION_REGISTRY[sid].color }"
                  >
                    {{ SCION_REGISTRY[sid].icon }} {{ SCION_REGISTRY[sid].name }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Washi-Tape Scion Pouch -->
        <div class="paper-card side-card">
          <div class="side-head">
            <h3 class="font-display">🩹 Washi-Tape Scions</h3>
            <small>{{ run.scionInventory.length }} ready</small>
          </div>
          <p v-if="run.scionInventory.length === 0" class="empty-note">
            Win fights or visit the Grafting Bench to collect Washi-Tape Scions!
          </p>
          <div v-else class="scion-list">
            <button
              v-for="(sid, idx) in run.scionInventory"
              :key="`${sid}_${idx}`"
              type="button"
              class="paper-btn scion-inv-btn"
              :class="{ gold: activeScionIdx === idx }"
              @click="startTapingScion(idx)"
            >
              <span>{{ SCION_REGISTRY[sid].icon }} {{ SCION_REGISTRY[sid].name }}</span>
              <small>Click to tape onto a Card or Animal!</small>
            </button>
          </div>
        </div>

        <!-- Soil Relics -->
        <div class="paper-card side-card">
          <h3 class="font-display">🪴 Soil Relics ({{ run.relicIds.length }})</h3>
          <p v-if="run.relicIds.length === 0" class="empty-note">
            Clear an Elite Ambush or visit the Compost Market for Soil Relics.
          </p>
          <div v-else class="relic-list">
            <div v-for="rid in run.relicIds" :key="rid" class="relic-row">
              <span class="relic-ico">{{ RELIC_REGISTRY[rid]?.icon }}</span>
              <div>
                <strong>{{ RELIC_REGISTRY[rid]?.name }}</strong>
                <small>{{ RELIC_REGISTRY[rid]?.description }}</small>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <!-- Deck & Washi-Scion Taping Modal -->
    <div v-if="showDeckModal" class="modal-backdrop" @click.self="showDeckModal = false; activeScionIdx = null">
      <div class="paper-card deck-modal animate-pop">
        <div class="deck-modal-head">
          <div>
            <h2 class="font-display">
              {{
                activeScionIdx !== null && run.scionInventory[activeScionIdx]
                  ? `🩹 Tape ${SCION_REGISTRY[run.scionInventory[activeScionIdx]].icon} ${SCION_REGISTRY[run.scionInventory[activeScionIdx]].name}`
                  : `🃏 Seed Pouch (${run.deck.length} Cards)`
              }}
            </h2>
            <small v-if="activeScionIdx !== null && run.scionInventory[activeScionIdx]">
              Click any compatible Animal or Seed Packet below to permanently tape this Scion!
            </small>
            <small v-else>Inspect your Seed Packets and taped Washi Scions.</small>
          </div>
          <button type="button" class="paper-btn" @click="showDeckModal = false; activeScionIdx = null">
            <CraftIcon name="close" :size="16" /> Close
          </button>
        </div>

        <!-- Attach to Animals when a compatible Scion is selected -->
        <div
          v-if="
            activeScionIdx !== null &&
            run.scionInventory[activeScionIdx] &&
            SCION_REGISTRY[run.scionInventory[activeScionIdx]].canAttachTo !== 'card'
          "
          class="tape-animals-row"
        >
          <strong class="font-display">Or tape onto a Sanctuary Animal:</strong>
          <div class="tape-animal-btns">
            <button
              v-for="a in run.animals"
              :key="a.uid"
              type="button"
              class="paper-btn gold"
              :disabled="a.scionIds.length >= 2 || a.scionIds.includes(run.scionInventory[activeScionIdx])"
              @click="applyScionToCrewAnimal(a.uid)"
            >
              🐾 {{ a.name }} ({{ a.scionIds.length }}/2 Scions)
            </button>
          </div>
        </div>

        <div class="deck-grid scroll-soft">
          <SeedCard
            v-for="card in run.deck"
            :key="card.uid"
            :card="card"
            :mode="run.mode"
            compact
            :disabled="
              activeScionIdx !== null &&
              run.scionInventory[activeScionIdx] !== undefined &&
              (card.scionIds.length >= 2 ||
                card.scionIds.includes(run.scionInventory[activeScionIdx]) ||
                (run.scionInventory[activeScionIdx] === 'perennial_root' &&
                  CARD_REGISTRY[card.defId]?.kind !== 'seed'))
            "
            @click="activeScionIdx !== null && applyScionToDeckCard(card.uid)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.trail-page {
  max-width: 1260px;
  margin: 0 auto;
  padding: 14px 16px 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.trail-topbar {
  padding: 9px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.tb-left,
.tb-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tb-left h2 {
  font-size: 1.1rem;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.lunch-strip {
  background: linear-gradient(180deg, #fff5ce, #f6e19b);
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 7px 13px;
  font-size: 0.84rem;
  font-weight: 700;
}

.trail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(290px, 0.9fr);
  gap: 18px;
  align-items: start;
}

.map-board {
  padding: 20px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.map-head h3 {
  font-size: 1.15rem;
}

.map-head small {
  color: var(--ink-soft);
  font-weight: 700;
}

.stages-track {
  display: grid;
  grid-template-columns: repeat(5, minmax(140px, 1fr));
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 6px;
}

.stage-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-caption {
  text-align: center;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ink-soft);
  letter-spacing: 0.05em;
}

.stage-nodes {
  display: flex;
  flex-direction: column;
  gap: 10px;
  justify-content: center;
  flex: 1;
}

.node-card {
  padding: 13px 10px 10px;
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.node-card.available {
  border-color: #b56510;
  box-shadow: 0 0 0 3px #f6d674, var(--shadow-cutout);
}

.node-card.available:hover {
  transform: translateY(-3px);
}

.node-card.completed {
  background: linear-gradient(180deg, #e7f3d9, #d7e9c4);
  opacity: 0.85;
}

.node-card:disabled:not(.completed) {
  opacity: 0.52;
  cursor: not-allowed;
}

.node-card.boss {
  border-color: #8c271a;
}

.node-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.node-sprite {
  width: 44px;
  height: 44px;
  object-fit: contain;
}

.node-badges {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.type-pill {
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  background: rgba(232, 212, 174, 0.85);
  border: 1px solid rgba(74, 44, 23, 0.25);
  border-radius: 999px;
  padding: 1px 6px;
}

.state-pill {
  font-size: 0.68rem;
  font-weight: 800;
  color: #325e19;
}

.node-title {
  font-size: 0.9rem;
  line-height: 1.15;
}

.node-sub {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.24;
}

.trail-sidebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.side-card {
  padding: 13px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.side-card h3 {
  font-size: 0.98rem;
}

.side-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.side-head small,
.empty-note {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.crew-list,
.scion-list,
.relic-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.crew-row {
  padding: 12px 9px 8px;
  display: flex;
  align-items: center;
  gap: 9px;
}

.crew-sprite {
  width: 48px;
  height: 48px;
  object-fit: contain;
}

.crew-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.crew-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.crew-meta small {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.mini-scions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.scion-pill {
  font-size: 0.65rem;
  font-weight: 800;
  color: #fffdf5;
  padding: 1.5px 6px;
  border-radius: 6px;
  border: 1.2px solid var(--ink);
}

.scion-inv-btn {
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 2px;
}

.scion-inv-btn small {
  font-family: 'Nunito', sans-serif;
  font-size: 0.71rem;
  color: var(--ink-soft);
}

.relic-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: rgba(255, 252, 243, 0.75);
  border: 1.4px solid rgba(74, 44, 23, 0.22);
  border-radius: 10px;
  padding: 7px 9px;
}

.relic-ico {
  font-size: 1.3rem;
  line-height: 1;
}

.relic-row strong {
  display: block;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.85rem;
}

.relic-row small {
  font-size: 0.73rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(34, 16, 4, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 40;
}

.deck-modal {
  width: 100%;
  max-width: 880px;
  max-height: 88dvh;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.deck-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.deck-modal-head small {
  font-weight: 700;
  color: var(--ink-soft);
}

.tape-animals-row {
  background: #fff5ce;
  border: 1.6px solid var(--ink);
  border-radius: 11px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tape-animal-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.deck-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  max-height: 60dvh;
  padding: 6px 4px;
}

@media (max-width: 960px) {
  .trail-layout {
    grid-template-columns: 1fr;
  }
}
</style>
