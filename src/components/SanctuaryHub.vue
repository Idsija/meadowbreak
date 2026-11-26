<script setup lang="ts">
import { computed, ref } from 'vue';
import { ANIMAL_BLUEPRINTS, LEADER_ORDER } from '../data/animals';
import { ALL_CARD_IDS, CARD_REGISTRY } from '../data/cards';
import { ALL_RELIC_IDS, RELIC_REGISTRY } from '../data/relics';
import { ALL_SCION_IDS, SCION_REGISTRY } from '../data/scions';
import { SEASON_CONFIGS, SEASON_ORDER } from '../data/seasons';
import { WINDOWSILL_SEED_LIST } from '../engine/sanctuary';
import type { GameMode, WindowsillSeedId } from '../engine/types';
import {
  gameStore,
  harvestSanctuaryPot,
  plantSanctuaryPot,
  resumeSavedMeadowRun,
  startNewMeadowRun,
  toggleAudioMute,
} from '../stores/gameStore';
import CraftIcon from './CraftIcon.vue';

const selectedLeaderId = ref<string>('stitch');
const selectedAllyPouchId = ref<string | null>(null);
const selectedMode = ref<GameMode>('daylight_dial');
const plantingSlot = ref<0 | 1 | 2 | null>(null);
const showAlmanac = ref(false);
const almanacTab = ref<'cards' | 'scions' | 'relics'>('cards');

const meta = computed(() => gameStore.meta);
const unlockedLeaders = computed(() =>
  LEADER_ORDER.filter((id) => meta.value.unlockedLeaderIds.includes(id))
);
const canChooseAllyPouch = computed(() => unlockedLeaders.value.length >= 2);
const selectedLeader = computed(
  () => ANIMAL_BLUEPRINTS[selectedLeaderId.value] ?? ANIMAL_BLUEPRINTS.stitch
);
const rescuedAnimals = computed(() =>
  meta.value.rescuedAnimalIds.map((id) => ANIMAL_BLUEPRINTS[id]).filter(Boolean)
);

function selectLeader(id: string): void {
  if (!meta.value.unlockedLeaderIds.includes(id)) return;
  selectedLeaderId.value = id;
  if (selectedAllyPouchId.value === id) {
    selectedAllyPouchId.value = null;
  }
}

function handlePlantSeed(seedId: WindowsillSeedId): void {
  if (plantingSlot.value === null) return;
  plantSanctuaryPot(plantingSlot.value, seedId);
  plantingSlot.value = null;
}

function launchRun(): void {
  startNewMeadowRun(
    selectedLeaderId.value,
    selectedMode.value,
    canChooseAllyPouch.value ? selectedAllyPouchId.value : null
  );
}
</script>

<template>
  <div class="hub-page">
    <!-- Top Kraft Ribbon Bar -->
    <header class="kraft-ribbon hub-topbar">
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>

      <div class="topbar-left">
        <span class="hub-badge font-display">🏡 Open Gate Sanctuary</span>
        <span class="paper-pill">
          <CraftIcon name="seed" :size="14" /> {{ meta.heirloomSeeds }} Heirloom Seeds
        </span>
        <span class="paper-pill">
          <CraftIcon name="trophy" :size="14" /> {{ meta.runsWon }}/{{ meta.runsPlayed }} Runs Won
        </span>
      </div>

      <div class="topbar-right">
        <button class="paper-btn" @click="showAlmanac = true">
          <CraftIcon name="book" :size="16" /> Seed Tin
        </button>
        <button class="paper-btn" aria-label="Toggle Audio" @click="toggleAudioMute">
          <CraftIcon :name="gameStore.muted ? 'sound_off' : 'sound_on'" :size="17" />
        </button>
      </div>
    </header>

    <!-- Hero Logo Banner -->
    <section class="hero-crest">
      <img
        class="logo-img"
        src="/sprites/meadowbreak-logo.png"
        alt="Meadowbreak! Watercolor Sanctuary Deckbuilder"
      />
      <p class="hero-tagline">
        Rescued farm animals stand guard over ripening fruits &amp; veggies across four seasons.
      </p>
    </section>

    <!-- Main Two-Column Tabletop Workbench -->
    <main class="hub-grid">
      <!-- LEFT: Sanctuary Pasture & Run Setup -->
      <section class="corrugated-slab pasture-panel">
        <div class="washi-tape"></div>

        <!-- Living Watercolor Pasture Meadow -->
        <div class="meadow-diorama">
          <div class="meadow-label">
            <h2 class="font-display">Sanctuary Pasture</h2>
            <small>{{ rescuedAnimals.length }} Freed Friend{{ rescuedAnimals.length === 1 ? '' : 's' }} Resting Safely</small>
          </div>
          <div class="meadow-standees">
            <div
              v-for="(animal, idx) in rescuedAnimals"
              :key="animal.id"
              class="pasture-critter"
              :style="{ animationDelay: `${idx * 0.35}s` }"
            >
              <img class="standee-sprite" :src="animal.sprite" :alt="animal.name" />
              <span class="critter-name">{{ animal.name }}</span>
            </div>
          </div>
        </div>

        <!-- Animal Leader Selection -->
        <div class="setup-block">
          <div class="block-head">
            <h3 class="font-display">1. Choose Sanctuary Leader</h3>
            <small>{{ unlockedLeaders.length }}/{{ LEADER_ORDER.length }} Unlocked</small>
          </div>

          <div class="leader-row">
            <button
              v-for="lid in LEADER_ORDER"
              :key="lid"
              type="button"
              class="seed-packet leader-tile"
              :class="{
                selected: selectedLeaderId === lid,
                locked: !meta.unlockedLeaderIds.includes(lid),
              }"
              @click="selectLeader(lid)"
            >
              <img
                class="leader-thumb standee-sprite"
                :src="ANIMAL_BLUEPRINTS[lid].sprite"
                :alt="ANIMAL_BLUEPRINTS[lid].name"
              />
              <div class="leader-info">
                <strong>{{ ANIMAL_BLUEPRINTS[lid].name }}</strong>
                <small v-if="meta.unlockedLeaderIds.includes(lid)">
                  {{ ANIMAL_BLUEPRINTS[lid].title }}
                </small>
                <small v-else class="lock-hint">
                  🔒 {{ ANIMAL_BLUEPRINTS[lid].unlockHint }}
                </small>
              </div>
            </button>
          </div>

          <!-- Selected Leader Spotlight -->
          <div class="leader-spotlight">
            <div class="spot-stats">
              <span class="paper-pill">❤️ {{ selectedLeader.maxHp }} HP</span>
              <span class="paper-pill">⏱ {{ selectedLeader.timerMax }} Timer</span>
              <span class="paper-pill">⚔️ {{ selectedLeader.attackDamage }} {{ selectedLeader.attackName }}</span>
            </div>
            <p class="spot-passive">
              <strong>{{ selectedLeader.passiveName }}:</strong> {{ selectedLeader.passiveDesc }}
            </p>
          </div>

          <!-- Unlockable Ally Seed Pouch -->
          <div class="pouch-row">
            <div class="block-head">
              <h4 class="font-display">Ally Seed Pouch</h4>
              <small v-if="!canChooseAllyPouch">Unlock a 2nd Leader to mix seed pools!</small>
              <small v-else>Mix 2 bonus cards from another unlocked friend</small>
            </div>
            <div v-if="canChooseAllyPouch" class="pouch-pills">
              <button
                type="button"
                class="paper-btn small-btn"
                :class="{ gold: selectedAllyPouchId === null }"
                @click="selectedAllyPouchId = null"
              >
                Pure {{ selectedLeader.name }}
              </button>
              <button
                v-for="lid in unlockedLeaders.filter((id) => id !== selectedLeaderId)"
                :key="lid"
                type="button"
                class="paper-btn small-btn"
                :class="{ gold: selectedAllyPouchId === lid }"
                @click="selectedAllyPouchId = lid"
              >
                + {{ ANIMAL_BLUEPRINTS[lid].name }}'s Seeds
              </button>
            </div>
          </div>
        </div>

        <!-- Mode & 4-Season Bulletin Board -->
        <div class="setup-block">
          <div class="block-head">
            <h3 class="font-display">2. Rules Mode &amp; Season</h3>
          </div>

          <div class="mode-grid">
            <button
              type="button"
              class="seed-packet mode-card"
              :class="{ selected: selectedMode === 'daylight_dial' }"
              @click="selectedMode = 'daylight_dial'"
            >
              <div class="mode-title font-display">☀️ Daylight Dial</div>
              <small>
                Primary Mode — Cards cost Hours (1h–3h) on the Season Sun Dial, ticking crops &amp; unit timers live!
              </small>
            </button>
            <button
              type="button"
              class="seed-packet mode-card"
              :class="{ selected: selectedMode === 'solar_cascade' }"
              @click="selectedMode = 'solar_cascade'"
            >
              <div class="mode-title font-display">🌻 Solar Cascade</div>
              <small>
                Bonus Mode — 3 Sunlight per turn, end-of-turn ticks, and Heirloom harvests refund +1 Sun &amp; Draw 1!
              </small>
            </button>
          </div>

          <!-- 4-Season Strip -->
          <div class="season-strip">
            <div
              v-for="sid in SEASON_ORDER"
              :key="sid"
              class="season-stamp"
              :class="{ active: SEASON_CONFIGS[sid].availableInMvp, upcoming: !SEASON_CONFIGS[sid].availableInMvp }"
              :title="SEASON_CONFIGS[sid].boardRuleDesc"
            >
              <strong>{{ SEASON_CONFIGS[sid].name.split(' ')[0] }}</strong>
              <span>{{ SEASON_CONFIGS[sid].daylightHours }}h Day</span>
              <em v-if="!SEASON_CONFIGS[sid].availableInMvp">Act Soon</em>
              <em v-else>Playable</em>
            </div>
          </div>
        </div>

        <!-- Launch Buttons -->
        <div class="launch-row">
          <button
            v-if="gameStore.savedRunExists"
            type="button"
            class="paper-btn gold diecut launch-btn"
            @click="resumeSavedMeadowRun"
          >
            <CraftIcon name="play" :size="17" /> Resume Spring Run
          </button>
          <button
            type="button"
            class="paper-btn primary diecut launch-btn"
            @click="launchRun"
          >
            <CraftIcon name="play" :size="17" /> Start Spring Patch Run
          </button>
        </div>
      </section>

      <!-- RIGHT: 3-Pot Sanctuary Windowsill -->
      <aside class="paper-card windowsill-panel">
        <span class="brass-pin tl"></span>
        <span class="brass-pin tr"></span>

        <div class="ws-head">
          <h2 class="font-display">🪴 3-Pot Windowsill</h2>
          <p>
            Plant Heirloom Seeds here between runs. Every battle you win grows your pots—harvest ripe pots into a <strong>Starting Lunchbox</strong>!
          </p>
        </div>

        <!-- Packed Lunchbox Callout -->
        <div v-if="meta.packedLunchbox" class="lunchbox-card">
          <span class="lb-tag">🎒 PACKED FOR NEXT RUN</span>
          <strong>{{ meta.packedLunchbox.name }}</strong>
          <small>{{ meta.packedLunchbox.desc }}</small>
        </div>
        <div v-else class="lunchbox-empty">
          🎒 No Lunchbox packed yet — harvest a ripe pot below!
        </div>

        <!-- 3 Terracotta Pots -->
        <div class="pots-shelf">
          <div v-for="(pot, idx) in meta.windowsill" :key="idx" class="seed-packet pot-slot">
            <template v-if="pot">
              <div class="pot-top">
                <strong>{{ pot.name }}</strong>
                <span class="paper-pill" :class="{ 'ripe-pill': pot.growth >= pot.maxGrowth }">
                  {{ pot.growth >= pot.maxGrowth ? '✨ Ripe!' : `${pot.growth}/${pot.maxGrowth} Wins` }}
                </span>
              </div>
              <div class="pot-art">
                <img class="standee-sprite" :src="pot.sprite" :alt="pot.name" />
                <div class="pot-desc">
                  <small>{{ pot.perkDesc }}</small>
                  <div class="growth-pips">
                    <span
                      v-for="n in pot.maxGrowth"
                      :key="n"
                      class="g-pip"
                      :class="{ filled: n <= pot.growth }"
                    ></span>
                  </div>
                </div>
              </div>
              <button
                v-if="pot.growth >= pot.maxGrowth"
                type="button"
                class="paper-btn gold"
                @click="harvestSanctuaryPot(idx as 0 | 1 | 2)"
              >
                🧺 Harvest into Lunchbox
              </button>
              <span v-else class="growing-note">Win {{ pot.maxGrowth - pot.growth }} more battle(s) to ripen</span>
            </template>

            <template v-else>
              <div class="empty-pot">
                <strong>Terracotta Pot {{ idx + 1 }}</strong>
                <small>Empty rich soil ready for a seed.</small>
                <button
                  type="button"
                  class="paper-btn"
                  @click="plantingSlot = plantingSlot === idx ? null : (idx as 0 | 1 | 2)"
                >
                  {{ plantingSlot === idx ? 'Cancel' : '🌱 Plant Seed' }}
                </button>
              </div>
            </template>
          </div>
        </div>

        <!-- Seed Drawer when Planting a Pot -->
        <div v-if="plantingSlot !== null" class="seed-picker animate-pop">
          <div class="block-head">
            <h4 class="font-display">Choose Seed for Pot {{ plantingSlot + 1 }}</h4>
            <button type="button" class="paper-btn small-btn" @click="plantingSlot = null">✕</button>
          </div>
          <div class="seed-options">
            <button
              v-for="s in WINDOWSILL_SEED_LIST"
              :key="s.id"
              type="button"
              class="paper-btn seed-opt-btn"
              :disabled="meta.heirloomSeeds < s.seedCost"
              @click="handlePlantSeed(s.id)"
            >
              <img class="mini-sprite" :src="s.sprite" :alt="s.name" />
              <div class="seed-opt-meta">
                <strong>{{ s.name }}</strong>
                <small>{{ s.perk.desc }}</small>
              </div>
              <span class="paper-pill">{{ s.seedCost === 0 ? 'Free' : `🌱 ${s.seedCost}` }}</span>
            </button>
          </div>
        </div>

        <!-- Quick How-To Card -->
        <div class="howto-card">
          <h4 class="font-display">Quick Field Notes</h4>
          <ul>
            <li><strong>Animals Guard Rows:</strong> Direct farm attacks hit your front Animal instead of your growing Soil Plot.</li>
            <li><strong>Sow → Ripen → Harvest:</strong> Harvesting is always <strong>Free</strong> — pick early or wait for Heirloom!</li>
            <li><strong>Washi-Tape Scions:</strong> Tape earned Scions onto any Card or Animal to mutate your deck.</li>
          </ul>
        </div>
      </aside>
    </main>

    <!-- Seed Tin Almanac Modal -->
    <div v-if="showAlmanac" class="modal-backdrop" @click.self="showAlmanac = false">
      <div class="paper-card almanac-modal animate-pop">
        <div class="almanac-head">
          <div>
            <h2 class="font-display">📖 Sanctuary Seed Tin</h2>
            <small>
              Cards {{ meta.discoveredCardIds.length }}/{{ ALL_CARD_IDS.length }} •
              Scions {{ meta.discoveredScionIds.length }}/{{ ALL_SCION_IDS.length }} •
              Relics {{ meta.discoveredRelicIds.length }}/{{ ALL_RELIC_IDS.length }}
            </small>
          </div>
          <button type="button" class="paper-btn" @click="showAlmanac = false">
            <CraftIcon name="close" :size="16" /> Close
          </button>
        </div>

        <div class="almanac-tabs">
          <button type="button" class="paper-btn" :class="{ gold: almanacTab === 'cards' }" @click="almanacTab = 'cards'">
            Seed Packets ({{ ALL_CARD_IDS.length }})
          </button>
          <button type="button" class="paper-btn" :class="{ gold: almanacTab === 'scions' }" @click="almanacTab = 'scions'">
            Washi Scions ({{ ALL_SCION_IDS.length }})
          </button>
          <button type="button" class="paper-btn" :class="{ gold: almanacTab === 'relics' }" @click="almanacTab = 'relics'">
            Soil Relics ({{ ALL_RELIC_IDS.length }})
          </button>
        </div>

        <div class="almanac-list scroll-soft">
          <template v-if="almanacTab === 'cards'">
            <div
              v-for="cid in ALL_CARD_IDS"
              :key="cid"
              class="seed-packet alm-item"
              :class="{ unseen: !meta.discoveredCardIds.includes(cid) }"
            >
              <img class="mini-sprite" :src="CARD_REGISTRY[cid].sprite" :alt="CARD_REGISTRY[cid].name" />
              <div>
                <strong>{{ CARD_REGISTRY[cid].name }} ({{ CARD_REGISTRY[cid].cost }})</strong>
                <small>{{ CARD_REGISTRY[cid].description }}</small>
              </div>
            </div>
          </template>
          <template v-else-if="almanacTab === 'scions'">
            <div v-for="sid in ALL_SCION_IDS" :key="sid" class="seed-packet alm-item">
              <span class="alm-icon">{{ SCION_REGISTRY[sid].icon }}</span>
              <div>
                <strong>{{ SCION_REGISTRY[sid].name }}</strong>
                <small>Card: {{ SCION_REGISTRY[sid].cardSummary }}</small>
                <small v-if="SCION_REGISTRY[sid].canAttachTo !== 'card'">
                  Animal: {{ SCION_REGISTRY[sid].animalSummary }}
                </small>
              </div>
            </div>
          </template>
          <template v-else>
            <div v-for="rid in ALL_RELIC_IDS" :key="rid" class="seed-packet alm-item">
              <span class="alm-icon">{{ RELIC_REGISTRY[rid].icon }}</span>
              <div>
                <strong>{{ RELIC_REGISTRY[rid].name }}</strong>
                <small>{{ RELIC_REGISTRY[rid].description }}</small>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hub-page {
  max-width: 1220px;
  margin: 0 auto;
  padding: 14px 16px 32px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hub-topbar {
  padding: 9px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hub-badge {
  font-size: 1rem;
  font-weight: 700;
}

.hero-crest {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
  margin: 2px 0;
}

.logo-img {
  width: min(390px, 78vw);
  height: auto;
  filter: drop-shadow(0 8px 14px rgba(34, 15, 4, 0.34));
}

.hero-tagline {
  margin: 0;
  color: #fdf6e4;
  font-weight: 800;
  font-size: 0.94rem;
  text-shadow: 0 2px 4px rgba(38, 16, 4, 0.65);
}

.hub-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr);
  gap: 18px;
  align-items: start;
}

.pasture-panel {
  padding: 20px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.meadow-diorama {
  background:
    radial-gradient(ellipse at 50% 80%, rgba(162, 212, 114, 0.45), transparent 72%),
    linear-gradient(180deg, #d8ecfa 0%, #eaf5df 44%, #a8cf74 45%, #84b451 100%);
  border: 2px solid var(--ink);
  border-radius: 13px;
  padding: 12px 14px 10px;
  box-shadow: inset 0 2px 6px rgba(42, 20, 6, 0.12);
}

.meadow-label {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
}

.meadow-label h2 {
  font-size: 1.12rem;
}

.meadow-label small {
  font-weight: 800;
  color: #2f5719;
  font-size: 0.78rem;
}

.meadow-standees {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 18px;
  flex-wrap: wrap;
  min-height: 92px;
}

.pasture-critter {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  animation: bobGentle 3.2s ease-in-out infinite;
}

.pasture-critter img {
  height: 76px;
  width: auto;
}

.critter-name {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  background: rgba(255, 252, 242, 0.92);
  border: 1.4px solid var(--ink);
  border-radius: 999px;
  padding: 1px 8px;
}

.setup-block {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.block-head h3 {
  font-size: 1.02rem;
}

.block-head h4 {
  font-size: 0.9rem;
}

.block-head small {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.leader-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}

.leader-tile {
  padding: 12px 9px 9px;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  transition: transform 0.12s ease;
}

.leader-tile:hover:not(.locked) {
  transform: translateY(-2px);
}

.leader-tile.selected {
  border-color: #b56510;
  box-shadow: 0 0 0 2.5px #f6d674, var(--shadow-cutout);
}

.leader-tile.locked {
  opacity: 0.65;
  cursor: not-allowed;
  filter: grayscale(0.45);
}

.leader-thumb {
  height: 52px;
  width: 52px;
  object-fit: contain;
  flex-shrink: 0;
}

.leader-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.leader-info strong {
  font-family: 'Fredoka', sans-serif;
  font-size: 0.92rem;
}

.leader-info small {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.2;
}

.lock-hint {
  color: #7c381f !important;
}

.leader-spotlight {
  background: rgba(255, 252, 243, 0.76);
  border: 1.5px solid rgba(74, 44, 23, 0.25);
  border-radius: 11px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.spot-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.spot-passive {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.pouch-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pouch-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.small-btn {
  padding: 4px 10px;
  min-height: 30px;
  font-size: 0.78rem;
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.mode-card {
  padding: 14px 11px 11px;
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mode-card.selected {
  border-color: #b56510;
  box-shadow: 0 0 0 2.5px #f6d674, var(--shadow-cutout);
}

.mode-title {
  font-size: 0.98rem;
  font-weight: 700;
}

.mode-card small {
  font-size: 0.77rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.28;
}

.season-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.season-stamp {
  background: rgba(255, 251, 240, 0.8);
  border: 1.6px solid var(--ink);
  border-radius: 10px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  font-size: 0.74rem;
}

.season-stamp.active {
  background: #e4f3d1;
  border-color: #325e19;
}

.season-stamp.upcoming {
  opacity: 0.62;
  border-style: dashed;
}

.season-stamp em {
  font-style: normal;
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  color: var(--ink-soft);
}

.launch-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}

.launch-btn {
  font-size: 1rem;
  padding: 10px 20px;
}

/* Windowsill Panel */
.windowsill-panel {
  padding: 18px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ws-head h2 {
  font-size: 1.15rem;
}

.ws-head p {
  margin: 4px 0 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.32;
}

.lunchbox-card {
  background: linear-gradient(180deg, #fff5ce, #f5dc8e);
  border: 2px solid var(--ink);
  border-radius: 11px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lb-tag {
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #7c480b;
}

.lunchbox-empty {
  background: rgba(235, 220, 190, 0.55);
  border: 1.5px dashed rgba(74, 44, 23, 0.35);
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 0.79rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.pots-shelf {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.pot-slot {
  padding: 13px 11px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.pot-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.ripe-pill {
  background: #f6e08b;
  color: #5c3204;
}

.pot-art {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pot-art img {
  height: 52px;
  width: 52px;
  object-fit: contain;
}

.pot-desc {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
}

.pot-desc small {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.growth-pips {
  display: flex;
  gap: 5px;
}

.g-pip {
  width: 18px;
  height: 7px;
  border-radius: 999px;
  border: 1.4px solid var(--ink);
  background: #e9d9b8;
}

.g-pip.filled {
  background: #5ca138;
}

.growing-note {
  font-size: 0.74rem;
  font-weight: 800;
  color: var(--ink-soft);
}

.empty-pot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.empty-pot small {
  color: var(--ink-soft);
  font-weight: 700;
  font-size: 0.76rem;
}

.seed-picker {
  background: rgba(255, 250, 238, 0.94);
  border: 2px solid var(--ink);
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.seed-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.seed-opt-btn {
  justify-content: flex-start;
  text-align: left;
  padding: 7px 9px;
}

.mini-sprite {
  width: 34px;
  height: 34px;
  object-fit: contain;
  flex-shrink: 0;
}

.seed-opt-meta {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.seed-opt-meta small {
  font-family: 'Nunito', sans-serif;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.howto-card {
  background: rgba(246, 235, 210, 0.75);
  border: 1.5px solid rgba(74, 44, 23, 0.25);
  border-radius: 11px;
  padding: 10px 12px;
}

.howto-card h4 {
  font-size: 0.9rem;
  margin-bottom: 5px;
}

.howto-card ul {
  margin: 0;
  padding-left: 16px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* Almanac Modal */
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

.almanac-modal {
  width: 100%;
  max-width: 720px;
  max-height: 85dvh;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.almanac-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.almanac-head small {
  font-weight: 700;
  color: var(--ink-soft);
}

.almanac-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.almanac-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 8px;
  max-height: 55dvh;
  padding-right: 4px;
}

.alm-item {
  padding: 12px 10px 9px;
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.alm-item.unseen {
  opacity: 0.55;
}

.alm-item strong {
  display: block;
  font-family: 'Fredoka', sans-serif;
  font-size: 0.88rem;
}

.alm-item small {
  display: block;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.25;
}

.alm-icon {
  font-size: 1.45rem;
  line-height: 1;
}

@media (max-width: 900px) {
  .hub-grid {
    grid-template-columns: 1fr;
  }
  .mode-grid {
    grid-template-columns: 1fr;
  }
}
</style>
