<script setup lang="ts">
import { computed, ref } from 'vue';
import { CARD_REGISTRY } from '../data/cards';
import { RELIC_REGISTRY } from '../data/relics';
import { SCION_REGISTRY } from '../data/scions';
import type { DeckCard } from '../engine/types';
import {
  benchCraftScion,
  benchPruneCard,
  benchWaterAll,
  continueToTrailMap,
  gameStore,
  pickRewardCard,
  pickRewardRelic,
  pickRewardScion,
  pickWildEvent,
  purchaseMarketItem,
  tapeScionOnAnimal,
  tapeScionOnCard,
} from '../stores/gameStore';
import SeedCard from './SeedCard.vue';

const run = computed(() => gameStore.run!);
const pruningMode = ref<{ context: 'market' | 'bench' | 'event'; refId?: string } | null>(null);
const selectedScionIdx = ref<number | null>(null);

function dummyCard(defId: string): DeckCard {
  return { uid: `preview_${defId}`, defId, scionIds: [] };
}

function handleMarketBuy(itemId: string, kind: string): void {
  if (kind === 'prune') {
    pruningMode.value = { context: 'market', refId: itemId };
    return;
  }
  purchaseMarketItem(itemId);
}

function handleEventChoice(choiceId: string, effect: string): void {
  if (effect === 'prune_card') {
    pruningMode.value = { context: 'event', refId: choiceId };
    return;
  }
  pickWildEvent(choiceId);
}

function confirmPrune(cardUid: string): void {
  if (!pruningMode.value) return;
  const ctx = pruningMode.value;
  if (ctx.context === 'market' && ctx.refId) {
    purchaseMarketItem(ctx.refId, cardUid);
  } else if (ctx.context === 'event' && ctx.refId) {
    pickWildEvent(ctx.refId, cardUid);
  } else if (ctx.context === 'bench') {
    benchPruneCard(cardUid);
  }
  pruningMode.value = null;
}

function applyBenchScionCard(cardUid: string): void {
  if (selectedScionIdx.value === null) return;
  if (tapeScionOnCard(selectedScionIdx.value, cardUid)) {
    selectedScionIdx.value = null;
  }
}

function applyBenchScionAnimal(animalUid: string): void {
  if (selectedScionIdx.value === null) return;
  if (tapeScionOnAnimal(selectedScionIdx.value, animalUid)) {
    selectedScionIdx.value = null;
  }
}
</script>

<template>
  <div class="node-wrap">
    <section class="corrugated-slab node-panel animate-pop">
      <div class="washi-tape"></div>
      <span class="brass-pin tl"></span>
      <span class="brass-pin tr"></span>

      <!-- ===== BATTLE REWARDS ===== -->
      <template v-if="run.status === 'reward' && run.pendingReward">
        <div class="panel-header">
          <div>
            <h1 class="font-display">🌻 Field Cleared! Harvest Rewards</h1>
            <p class="panel-sub">
              Earned <strong>🌱 +{{ run.pendingReward.seedsEarned }} Seeds</strong> and all Sanctuary Animals rested for <strong>+3 HP</strong>.
            </p>
          </div>
          <span class="paper-pill">🌱 {{ run.seeds }} Seeds</span>
        </div>

        <div v-if="run.pendingReward.rescuedCompanionName" class="rescue-banner">
          <img
            class="rescue-img standee-sprite"
            :src="run.pendingReward.rescuedCompanionSprite"
            :alt="run.pendingReward.rescuedCompanionName"
          />
          <div>
            <strong>🔓 {{ run.pendingReward.rescuedCompanionName }} Joined Your Sanctuary Crew!</strong>
            <small>Added to your battle roster + 2 signature Seed Packets tucked into your pouch!</small>
          </div>
        </div>

        <!-- Card Draft -->
        <div class="section-box">
          <div class="sec-head">
            <h3 class="font-display">1. Draft a Seed Packet</h3>
            <span v-if="run.pendingReward.claimedCard" class="paper-pill ok-pill">✓ Claimed</span>
          </div>
          <div v-if="!run.pendingReward.claimedCard" class="cards-offer">
            <SeedCard
              v-for="cid in run.pendingReward.cardChoices"
              :key="cid"
              :card="dummyCard(cid)"
              :mode="run.mode"
              @click="pickRewardCard(cid)"
            />
          </div>
        </div>

        <!-- Scion Draft -->
        <div class="section-box">
          <div class="sec-head">
            <h3 class="font-display">2. Pick a Washi-Tape Scion</h3>
            <span v-if="run.pendingReward.claimedScion" class="paper-pill ok-pill">✓ Added to Pouch</span>
          </div>
          <div v-if="!run.pendingReward.claimedScion" class="choice-grid">
            <button
              v-for="sid in run.pendingReward.scionChoices"
              :key="sid"
              type="button"
              class="seed-packet choice-card"
              @click="pickRewardScion(sid)"
            >
              <strong class="font-display">{{ SCION_REGISTRY[sid].icon }} {{ SCION_REGISTRY[sid].name }}</strong>
              <small>Card: {{ SCION_REGISTRY[sid].cardSummary }}</small>
              <small v-if="SCION_REGISTRY[sid].canAttachTo !== 'card'">
                Animal: {{ SCION_REGISTRY[sid].animalSummary }}
              </small>
            </button>
          </div>
        </div>

        <!-- Elite Soil Relic Draft -->
        <div v-if="run.pendingReward.relicChoices.length > 0" class="section-box">
          <div class="sec-head">
            <h3 class="font-display">3. Elite Soil Relic</h3>
            <span v-if="run.pendingReward.claimedRelic" class="paper-pill ok-pill">✓ Claimed</span>
          </div>
          <div v-if="!run.pendingReward.claimedRelic" class="choice-grid">
            <button
              v-for="rid in run.pendingReward.relicChoices"
              :key="rid"
              type="button"
              class="seed-packet choice-card"
              @click="pickRewardRelic(rid)"
            >
              <strong class="font-display">{{ RELIC_REGISTRY[rid].icon }} {{ RELIC_REGISTRY[rid].name }}</strong>
              <small>{{ RELIC_REGISTRY[rid].description }}</small>
            </button>
          </div>
        </div>

        <div class="footer-actions">
          <button type="button" class="paper-btn primary diecut" @click="continueToTrailMap">
            Continue Down the Trail →
          </button>
        </div>
      </template>

      <!-- ===== COMPOST MARKET ===== -->
      <template v-else-if="run.status === 'market' && run.pendingMarket">
        <div class="panel-header">
          <div>
            <h1 class="font-display">🌽 Farmer's Compost Market</h1>
            <p class="panel-sub">Trade salvaged Seeds for Seed Packets, Washi Scions, Relics, or Pruning.</p>
          </div>
          <span class="paper-pill">🌱 {{ run.seeds }} Seeds</span>
        </div>

        <div class="choice-grid">
          <button
            v-for="item in run.pendingMarket"
            :key="item.id"
            type="button"
            class="seed-packet choice-card"
            :class="{ bought: item.purchased }"
            :disabled="item.purchased || run.seeds < item.cost"
            @click="handleMarketBuy(item.id, item.kind)"
          >
            <div class="choice-top">
              <strong class="font-display">{{ item.title }}</strong>
              <span class="paper-pill">{{ item.purchased ? 'Sold' : `🌱 ${item.cost}` }}</span>
            </div>
            <small>{{ item.desc }}</small>
          </button>
        </div>

        <div class="footer-actions">
          <button type="button" class="paper-btn primary diecut" @click="continueToTrailMap">
            Leave Market →
          </button>
        </div>
      </template>

      <!-- ===== THE GRAFTING BENCH ===== -->
      <template v-else-if="run.status === 'graft_bench'">
        <div class="panel-header">
          <div>
            <h1 class="font-display">🩹 The Grafting Bench</h1>
            <p class="panel-sub">
              Pick 1 rest action, plus tape any Washi-Tape Scions from your pouch onto Cards or Animals!
            </p>
          </div>
          <span class="paper-pill">🩹 {{ run.scionInventory.length }} Scions Ready</span>
        </div>

        <div class="choice-grid">
          <button
            type="button"
            class="seed-packet choice-card"
            :disabled="run.pendingBenchUsed"
            @click="benchWaterAll"
          >
            <strong class="font-display">🚿 Cool Watering (+8 HP All)</strong>
            <small>Refresh every Sanctuary Animal with cool spring water.</small>
          </button>
          <button
            type="button"
            class="seed-packet choice-card"
            :disabled="run.pendingBenchUsed"
            @click="benchCraftScion"
          >
            <strong class="font-display">🩹 Craft Free Washi Scion</strong>
            <small>Snip a fresh random Washi-Tape Scion to tape immediately below!</small>
          </button>
          <button
            type="button"
            class="seed-packet choice-card"
            :disabled="run.pendingBenchUsed || run.deck.length <= 5"
            @click="pruningMode = { context: 'bench' }"
          >
            <strong class="font-display">✂️ Prune 1 Card</strong>
            <small>Trim an extra card from your Seed Pouch for leaner draws.</small>
          </button>
        </div>

        <!-- Live Scion Taping Workshop -->
        <div v-if="run.scionInventory.length > 0" class="section-box">
          <h3 class="font-display">🩹 Tape Washi Scions from Your Pouch</h3>
          <div class="scion-bar">
            <button
              v-for="(sid, idx) in run.scionInventory"
              :key="`${sid}_${idx}`"
              type="button"
              class="paper-btn"
              :class="{ gold: selectedScionIdx === idx }"
              @click="selectedScionIdx = selectedScionIdx === idx ? null : idx"
            >
              {{ SCION_REGISTRY[sid].icon }} {{ SCION_REGISTRY[sid].name }}
            </button>
          </div>

          <div v-if="selectedScionIdx !== null && run.scionInventory[selectedScionIdx]" class="tape-workshop">
            <p class="panel-sub">
              <strong>Selected:</strong> {{ SCION_REGISTRY[run.scionInventory[selectedScionIdx]].cardSummary }}
            </p>
            <div
              v-if="SCION_REGISTRY[run.scionInventory[selectedScionIdx]].canAttachTo !== 'card'"
              class="scion-bar"
            >
              <button
                v-for="a in run.animals"
                :key="a.uid"
                type="button"
                class="paper-btn sky"
                :disabled="a.scionIds.length >= 2 || a.scionIds.includes(run.scionInventory[selectedScionIdx])"
                @click="applyBenchScionAnimal(a.uid)"
              >
                🐾 Tape onto {{ a.name }} ({{ a.scionIds.length }}/2)
              </button>
            </div>
            <div class="cards-offer">
              <SeedCard
                v-for="card in run.deck"
                :key="card.uid"
                :card="card"
                :mode="run.mode"
                compact
                :disabled="
                  card.scionIds.length >= 2 ||
                  card.scionIds.includes(run.scionInventory[selectedScionIdx]) ||
                  (run.scionInventory[selectedScionIdx] === 'perennial_root' &&
                    CARD_REGISTRY[card.defId]?.kind !== 'seed')
                "
                @click="applyBenchScionCard(card.uid)"
              />
            </div>
          </div>
        </div>

        <div class="footer-actions">
          <button type="button" class="paper-btn primary diecut" @click="continueToTrailMap">
            Back to Trail Map →
          </button>
        </div>
      </template>

      <!-- ===== WILD PATCH EVENT ===== -->
      <template v-else-if="run.status === 'event' && run.pendingEvent">
        <div class="event-head">
          <img
            class="event-sprite standee-sprite"
            :src="run.pendingEvent.event.sprite"
            :alt="run.pendingEvent.event.title"
          />
          <div>
            <span class="paper-pill">🌿 Wild Patch Encounter</span>
            <h1 class="font-display">{{ run.pendingEvent.event.title }}</h1>
            <p class="event-story">{{ run.pendingEvent.event.story }}</p>
          </div>
        </div>

        <div v-if="!run.pendingEvent.resolvedText" class="choice-grid">
          <button
            v-for="ch in run.pendingEvent.event.choices"
            :key="ch.id"
            type="button"
            class="seed-packet choice-card"
            :disabled="ch.effect === 'prune_card' && run.deck.length <= 5"
            @click="handleEventChoice(ch.id, ch.effect)"
          >
            <strong class="font-display">{{ ch.label }}</strong>
            <small>{{ ch.outcomeDesc }}</small>
          </button>
        </div>

        <div v-else class="resolved-box">
          <strong>✨ Outcome:</strong> {{ run.pendingEvent.resolvedText }}
        </div>

        <div class="footer-actions">
          <button
            v-if="run.pendingEvent.resolvedText"
            type="button"
            class="paper-btn primary diecut"
            @click="continueToTrailMap"
          >
            Continue Down the Trail →
          </button>
        </div>
      </template>
    </section>

    <!-- Prune Card Picker Modal -->
    <div v-if="pruningMode" class="modal-backdrop" @click.self="pruningMode = null">
      <div class="paper-card prune-modal animate-pop">
        <div class="panel-header">
          <h2 class="font-display">✂️ Pick a Seed Packet to Prune</h2>
          <button type="button" class="paper-btn" @click="pruningMode = null">Cancel</button>
        </div>
        <div class="cards-offer scroll-soft">
          <SeedCard
            v-for="card in run.deck"
            :key="card.uid"
            :card="card"
            :mode="run.mode"
            compact
            @click="confirmPrune(card.uid)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.node-wrap {
  max-width: 980px;
  margin: 0 auto;
  padding: 24px 16px 36px;
}

.node-panel {
  padding: 24px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.panel-header h1 {
  font-size: 1.5rem;
}

.panel-sub {
  margin: 4px 0 0;
  color: var(--ink-soft);
  font-weight: 700;
  font-size: 0.9rem;
}

.rescue-banner {
  background: linear-gradient(180deg, #e7f6d4, #d2ebba);
  border: 2px solid #2e5d18;
  border-radius: 13px;
  padding: 11px 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.rescue-img {
  height: 62px;
  width: auto;
}

.rescue-banner small {
  display: block;
  font-weight: 700;
  color: #2f5719;
}

.section-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ok-pill {
  background: #dff0ca;
  color: #285113;
}

.cards-offer {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  padding: 6px 2px;
}

.choice-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.choice-card {
  padding: 14px 12px 11px;
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: transform 0.12s ease;
}

.choice-card:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: #b56510;
}

.choice-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.choice-card.bought {
  background: #e6ecd8;
}

.choice-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.choice-card small {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.28;
}

.scion-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tape-workshop {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: rgba(255, 250, 236, 0.78);
  border: 1.5px solid rgba(74, 44, 23, 0.25);
  border-radius: 12px;
  padding: 12px;
}

.event-head {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.event-sprite {
  height: 92px;
  width: auto;
}

.event-head h1 {
  margin-top: 6px;
  font-size: 1.5rem;
}

.event-story {
  margin: 6px 0 0;
  font-weight: 700;
  color: var(--ink-soft);
  line-height: 1.4;
}

.resolved-box {
  background: #eaf5dc;
  border: 2px solid #3f7126;
  border-radius: 12px;
  padding: 12px 14px;
  font-weight: 700;
}

.footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(34, 16, 4, 0.58);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 45;
}

.prune-modal {
  width: 100%;
  max-width: 840px;
  max-height: 85dvh;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
