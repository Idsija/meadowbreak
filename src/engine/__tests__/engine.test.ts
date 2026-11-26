import { describe, expect, it } from 'vitest';
import { SPRING_ENCOUNTERS } from '../../data/enemies';
import {
  createBattleState,
  getCropStage,
  getLeader,
  harvestPlot,
  playCard,
  recallCompanionToBench,
  restUntilDawn,
  shiftAnimalRow,
} from '../combat';
import { computeCardHoverPreview } from '../preview';
import {
  applyBattleOutcomeToRun,
  attachScionToAnimal,
  attachScionToCard,
  createDeckCard,
  createNewRun,
  createRunAnimal,
} from '../run';
import {
  advanceWindowsillGrowth,
  defaultSanctuaryMeta,
  evaluateSanctuaryUnlocks,
  harvestWindowsillPot,
  plantWindowsillPot,
} from '../sanctuary';

const fixedRng = () => 0.25;

describe('Meadowbreak Engine — Daylight Dial & Solar Cascade', () => {
  it('advances Daylight Dial, ripens crops, and fires Allies before Enemies on ties', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'daylight_dial' });
    const battle = createBattleState(run, 'n0', SPRING_ENCOUNTERS.skirmish_patch, fixedRng);

    // Put a Spud Seed (1h) and Moo-ve It (2h) directly into hand for deterministic test
    const spud = createDeckCard('spud_seed');
    const moo = createDeckCard('moo_ve_it');
    battle.hand = [spud, moo];

    // Sow Spud in Row 0: Spring Morning Dew starts it at 1 tick, then 1h cost ticks it +1 -> 2 (Ripe!)
    const ok = playCard(battle, spud.uid, 0, fixedRng);
    expect(ok).toBe(true);
    expect(battle.dialHours).toBe(1);
    expect(battle.plots[0]).not.toBeNull();
    expect(getCropStage(battle.plots[0]!)).toBe('ripe');

    // Harvest Ripe Spud for Stitch: +8 Armor + Hearty Grazer (+2 Armor & ticks Stitch 1!)
    const leader = getLeader(battle)!;
    const beforeTimer = leader.timer;
    expect(harvestPlot(battle, 0, fixedRng)).toBe(true);
    expect(battle.plots[0]).toBeNull(); // Non-perennial clears plot
    expect(leader.armor).toBe(10);
    expect(leader.timer).toBe(beforeTimer - 1);
  });

  it('triggers Dusk and draws a fresh Dawn hand when Daylight Dial reaches dialMax', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'daylight_dial' });
    const battle = createBattleState(run, 'n0', SPRING_ENCOUNTERS.skirmish_patch, fixedRng);

    expect(battle.day).toBe(1);
    restUntilDawn(battle, fixedRng);
    expect(battle.day).toBe(2);
    expect(battle.dialHours).toBe(0);
    expect(battle.hand.length).toBeGreaterThanOrEqual(5);
  });

  it('refunds +1 Sunlight and draws 1 card when harvesting an Heirloom crop in Solar Cascade mode', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'solar_cascade' });
    const battle = createBattleState(run, 'n0', SPRING_ENCOUNTERS.skirmish_patch, fixedRng);

    const radish = createDeckCard('radish_seed'); // Heirloom at 2 ticks!
    const water = createDeckCard('watering_can'); // +2 ripen!
    battle.hand = [radish, water];
    battle.sunlight = 3;

    // Sow radish (1 Sun) -> enters with 1 Dew tick
    expect(playCard(battle, radish.uid, 0, fixedRng)).toBe(true);
    expect(battle.sunlight).toBe(2);

    // Water radish (1 Sun) -> reaches Heirloom (2/2)!
    expect(playCard(battle, water.uid, 0, fixedRng)).toBe(true);
    expect(battle.sunlight).toBe(1);
    expect(getCropStage(battle.plots[0]!)).toBe('heirloom');

    // Harvest Heirloom -> +1 Sunlight refund + 1 bonus card draw (plus Rocket Radish's own Draw 2)!
    const handBefore = battle.hand.length;
    expect(harvestPlot(battle, 0, fixedRng)).toBe(true);
    expect(battle.sunlight).toBe(2);
    expect(battle.hand.length).toBeGreaterThan(handBefore);
    expect(battle.heirloomsHarvestedThisBattle).toBe(1);
  });

  it('regrows Perennial crops to Seedling on Harvest instead of clearing the plot', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'solar_cascade' });
    const battle = createBattleState(run, 'n0', SPRING_ENCOUNTERS.skirmish_patch, fixedRng);

    const bramble = createDeckCard('blackberry_seed');
    battle.hand = [bramble];
    expect(playCard(battle, bramble.uid, 0, fixedRng)).toBe(true);
    expect(battle.plots[0]?.perennial).toBe(true);

    expect(harvestPlot(battle, 0, fixedRng)).toBe(true);
    expect(battle.plots[0]).not.toBeNull();
    expect(battle.plots[0]?.ticks).toBe(0);
    expect(getCropStage(battle.plots[0]!)).toBe('seedling');
  });

  it('accurately previews enemy attacks and crop ripening without mutating live battle state', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'daylight_dial' });
    const battle = createBattleState(run, 'n0', SPRING_ENCOUNTERS.skirmish_patch, fixedRng);

    // Force Barnaby Digger in Row 0 to timer 2
    const digger = battle.enemies.find((e) => e.blueprintId === 'digger')!;
    digger.timer = 2;
    const moo = createDeckCard('moo_ve_it'); // 2h, delays Barnaby +2 so he WON'T attack
    const pea = createDeckCard('pea_seed'); // 2h, advances 2h so Barnaby WILL attack
    battle.hand = [moo, pea];

    const previewPea = computeCardHoverPreview(battle, pea.uid, 1);
    expect(previewPea.playable).toBe(true);
    expect(previewPea.enemiesTriggering.some((e) => e.uid === digger.uid)).toBe(true);
    // Live state must remain completely unmutated!
    expect(battle.dialHours).toBe(0);
    expect(battle.plots[1]).toBeNull();

    const previewMoo = computeCardHoverPreview(battle, moo.uid, 0);
    expect(previewMoo.enemiesTriggering.some((e) => e.uid === digger.uid)).toBe(false);
  });

  it('supports Row Shifting, Barn Rescue cage breaking, and Companion Bench Recall', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'solar_cascade' });
    const battle = createBattleState(run, 'n1a', SPRING_ENCOUNTERS.barn_rescue, fixedRng);

    // Shift Stitch from Row 0 to Row 2 (where the Barn Rescue cage is!)
    const leader = getLeader(battle)!;
    expect(shiftAnimalRow(battle, leader.uid, 2)).toBe(true);
    expect(leader.row).toBe(2);
    expect(battle.freeShiftUsed).toBe(true);

    // Smash the cage (10 HP) using two Moo-ve It cards (6 dmg each)
    const hit1 = createDeckCard('moo_ve_it');
    const hit2 = createDeckCard('moo_ve_it');
    battle.hand = [hit1, hit2];
    battle.sunlight = 4;
    playCard(battle, hit1.uid, 2, fixedRng);
    playCard(battle, hit2.uid, 2, fixedRng);

    expect(battle.barnRescue?.freed).toBe(true);
    const companion = battle.animals.find((a) => a.role === 'companion')!;
    expect(companion).toBeDefined();

    // Recall companion to Sanctuary Bench!
    companion.hp = Math.max(1, companion.maxHp - 6);
    const hpBefore = companion.hp;
    expect(recallCompanionToBench(battle, companion.uid)).toBe(true);
    expect(companion.row).toBeNull();
    expect(companion.hp).toBe(hpBefore + 4);
  });
});

describe('Meadowbreak Run, Washi-Tape Scions & Open Gate Sanctuary', () => {
  it('attaches Washi-Tape Scions to both Cards and Animals cleanly', () => {
    const meta = defaultSanctuaryMeta();
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'daylight_dial' });
    run.scionInventory.push('perennial_root', 'pumpkin_rind');

    const spudCard = run.deck.find((c) => c.defId === 'spud_seed')!;
    expect(attachScionToCard(run, 0, spudCard.uid)).toBe(true);
    expect(spudCard.scionIds).toContain('perennial_root');

    const leader = run.animals[0];
    const prevHp = leader.maxHp;
    expect(attachScionToAnimal(run, 0, leader.uid)).toBe(true);
    expect(leader.scionIds).toContain('pumpkin_rind');
    expect(leader.maxHp).toBe(prevHp + 4);
  });

  it('grows 3-Pot Windowsill, packs Lunchbox perks, and unlocks Leaders on milestones', () => {
    const meta = defaultSanctuaryMeta();
    // Slot 0 already starts with 1/2 Salad Mix; plant Slot 1 with Golden Spud
    expect(plantWindowsillPot(meta, 1, 'golden_spud')).toBe(true);
    advanceWindowsillGrowth(meta, 1);

    // Slot 0 is now 2/2 ripe -> harvest into Lunchbox!
    const perk = harvestWindowsillPot(meta, 0);
    expect(perk?.bonusMaxHp).toBe(4);
    expect(meta.packedLunchbox?.id).toBe('salad_mix');

    // Starting a run consumes Lunchbox and grants +4 Max HP to Stitch!
    const run = createNewRun(meta, { leaderId: 'stitch', mode: 'daylight_dial' });
    expect(run.animals[0].maxHp).toBe(30); // 26 base + 4 Salad Mix
    expect(meta.packedLunchbox).toBeNull();

    // Clearing Boss unlocks Truffle!
    const bossBattle = createBattleState(run, 'n4', SPRING_ENCOUNTERS.boss_scarecrow, fixedRng);
    bossBattle.status = 'victory';
    bossBattle.heirloomsHarvestedThisBattle = 4;
    const unlocked = applyBattleOutcomeToRun(run, bossBattle, meta, fixedRng);
    expect(unlocked.length).toBeGreaterThanOrEqual(2); // Truffle (1 win) + Cluck (4 heirlooms)!
    expect(meta.unlockedLeaderIds).toContain('truffle');
    expect(meta.unlockedLeaderIds).toContain('cluck');

    // Extra sanity: companion unlock threshold
    meta.companionsRescuedTotal = 2;
    evaluateSanctuaryUnlocks(meta);
    expect(meta.unlockedLeaderIds).toContain('woolly');
    expect(createRunAnimal('truffle', 'leader').name).toBe('Truffle');
  });
});
