import { ANIMAL_BLUEPRINTS, SPRING_RESCUE_COMPANION_IDS } from '../data/animals';
import { CARD_REGISTRY } from '../data/cards';
import { ENEMY_BLUEPRINTS, type EncounterDef } from '../data/enemies';
import { SCION_REGISTRY } from '../data/scions';
import { SEASON_CONFIGS } from '../data/seasons';
import type {
  BattleAnimal,
  BattleEnemy,
  BattleState,
  CropStage,
  DeckCard,
  PlantedCrop,
  RowIndex,
  RunAnimal,
  RunState,
  VisualCue,
} from './types';

let uidSeq = 1;
function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export function shuffleArray<T>(items: readonly T[], rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getEffectiveCardCost(card: DeckCard): number {
  const def = CARD_REGISTRY[card.defId];
  if (!def) return 1;
  let cost = def.cost;
  if (def.kind === 'action' && card.scionIds.includes('spring_sprout')) {
    cost = Math.max(1, cost - 1);
  }
  return cost;
}

export function getCropStage(crop: PlantedCrop): CropStage {
  if (crop.ticks >= crop.heirloomAt) return 'heirloom';
  if (crop.ticks >= crop.ripeAt) return 'ripe';
  return 'seedling';
}

export function getAnimalAtRow(battle: BattleState, row: RowIndex): BattleAnimal | undefined {
  return battle.animals.find((a) => a.row === row && !a.spooked && a.hp > 0);
}

export function getLeader(battle: BattleState): BattleAnimal | undefined {
  return battle.animals.find((a) => a.role === 'leader');
}

export function getAliveEnemiesInRow(battle: BattleState, row: RowIndex): BattleEnemy[] {
  return battle.enemies.filter((e) => e.alive && e.row === row);
}

export function getFrontEnemyInRow(battle: BattleState, row: RowIndex): BattleEnemy | undefined {
  return getAliveEnemiesInRow(battle, row)[0];
}

function pushCue(
  battle: BattleState,
  text: string,
  tone: VisualCue['tone'],
  row?: RowIndex,
  side: VisualCue['side'] = 'board'
): void {
  battle.recentCues.push({
    id: nextUid('cue'),
    text,
    tone,
    row,
    side,
  });
  if (battle.recentCues.length > 14) {
    battle.recentCues.splice(0, battle.recentCues.length - 14);
  }
}

function pushLog(battle: BattleState, line: string): void {
  battle.battleLog.unshift(line);
  if (battle.battleLog.length > 40) {
    battle.battleLog.length = 40;
  }
}

function createBattleAnimal(runAnimal: RunAnimal, row: RowIndex | null): BattleAnimal {
  const hasSpringSprout = runAnimal.scionIds.includes('spring_sprout');
  const hasPumpkin = runAnimal.scionIds.includes('pumpkin_rind');
  const hasBramble = runAnimal.scionIds.includes('bramble_thorns');
  const timerMax = hasSpringSprout ? Math.max(2, runAnimal.timerMax - 1) : runAnimal.timerMax;

  return {
    uid: runAnimal.uid,
    blueprintId: runAnimal.blueprintId,
    name: runAnimal.name,
    title: runAnimal.title,
    sprite: runAnimal.sprite,
    role: runAnimal.role,
    row,
    hp: runAnimal.hp,
    maxHp: runAnimal.maxHp,
    armor: hasPumpkin ? 6 : 0,
    timer: timerMax,
    timerMax,
    attackDamage: runAnimal.attackDamage + (runAnimal.scionIds.includes('chili_scion') ? 2 : 0),
    passiveKind: runAnimal.passiveKind,
    passiveName: runAnimal.passiveName,
    passiveDesc: runAnimal.passiveDesc,
    thorns: hasBramble ? 3 : 0,
    boost: 0,
    burn: 0,
    acid: 0,
    scionIds: [...runAnimal.scionIds],
    spooked: false,
    benchCooldown: 0,
  };
}

function createBattleEnemy(
  enemyId: string,
  row: RowIndex,
  startTimerOffset = 0
): BattleEnemy {
  const bp = ENEMY_BLUEPRINTS[enemyId];
  if (!bp) throw new Error(`Unknown enemy blueprint: ${enemyId}`);
  const initialTimer = Math.max(1, bp.timerMax + startTimerOffset);
  return {
    uid: nextUid(`en_${enemyId}`),
    blueprintId: bp.id,
    name: bp.name,
    title: bp.title,
    sprite: bp.sprite,
    row,
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    armor: 0,
    timer: initialTimer,
    timerMax: bp.timerMax,
    attackDamage: bp.attackDamage,
    attackArc: bp.attackArc,
    isBoss: Boolean(bp.isBoss),
    burn: 0,
    acid: 0,
    appliesAcid: bp.appliesAcid ?? 0,
    appliesDelay: bp.appliesDelay ?? 0,
    summonsCrowEvery: bp.summonsCrowEvery ?? 0,
    attacksDone: 0,
    intentLabel: bp.intentLabel,
    alive: true,
  };
}

export function drawCards(battle: BattleState, count: number, rng = Math.random): number {
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    if (battle.hand.length >= 8) break;
    if (battle.drawPile.length === 0) {
      if (battle.discardPile.length === 0) break;
      battle.drawPile = shuffleArray(battle.discardPile, rng);
      battle.discardPile = [];
    }
    const next = battle.drawPile.pop();
    if (next) {
      battle.hand.push(next);
      drawn += 1;
    }
  }
  return drawn;
}

function applyDawnEffects(battle: BattleState, rng = Math.random): void {
  // Tick bench cooldowns
  for (const animal of battle.animals) {
    if (animal.row === null && !animal.spooked && animal.benchCooldown > 0) {
      animal.benchCooldown -= 1;
    }
  }

  // Living Wool passive & Sweet Nectar Animal Scion
  for (const animal of battle.animals) {
    if (animal.row === null || animal.spooked || animal.hp <= 0) continue;

    if (animal.scionIds.includes('sweet_nectar') && animal.hp < animal.maxHp) {
      const healed = Math.min(2, animal.maxHp - animal.hp);
      animal.hp += healed;
      pushCue(battle, `+${healed} HP`, 'heal', animal.row, 'animal');
    }

    if (animal.passiveKind === 'living_wool') {
      const targetRows: RowIndex[] = [animal.row];
      if (animal.row > 0) targetRows.push((animal.row - 1) as RowIndex);
      if (animal.row < 2) targetRows.push((animal.row + 1) as RowIndex);
      for (const r of targetRows) {
        const ally = getAnimalAtRow(battle, r);
        if (ally) {
          ally.armor += 3;
          pushCue(battle, '+3 Wool', 'armor', r, 'animal');
        }
      }
      pushLog(battle, `🐑 ${animal.name}'s Living Wool shields adjacent Sanctuary allies (+3 Armor).`);
    }
  }

  // Morning Dew Jar relic ripens 1 random planted crop each Dawn after Day 1
  if (battle.day > 1 && battle.relicIds.includes('morning_dew_jar')) {
    const plantedRows = ([0, 1, 2] as RowIndex[]).filter((r) => battle.plots[r] !== null);
    if (plantedRows.length > 0) {
      const pick = plantedRows[Math.floor(rng() * plantedRows.length)];
      ripenPlotBy(battle, pick, 1);
      pushLog(battle, `💧 Morning Dew Jar ripens Plot ${pick + 1} (+1)!`);
    }
  }
}

export function createBattleState(
  run: RunState,
  nodeId: string,
  encounter: EncounterDef,
  rng = Math.random
): BattleState {
  const season = SEASON_CONFIGS[run.seasonId];
  const activeRunAnimals = run.animals.filter((a) => !a.crated && a.hp > 0);
  const leaderRun = activeRunAnimals.find((a) => a.role === 'leader') ?? activeRunAnimals[0];
  const companions = activeRunAnimals.filter((a) => a.uid !== leaderRun.uid).slice(0, 2);

  const animals: BattleAnimal[] = [];
  // Place Leader on Row 0 (or Row 1 if only 1 enemy in row 1)
  const leaderRow: RowIndex = encounter.spawns.some((s) => s.row === 0) ? 0 : 1;
  animals.push(createBattleAnimal(leaderRun, leaderRow));

  const openRows = ([0, 1, 2] as RowIndex[]).filter((r) => r !== leaderRow);
  companions.forEach((comp, idx) => {
    animals.push(createBattleAnimal(comp, openRows[idx] ?? null));
  });

  // Apply Rich Loam relic (+2 HP at battle start)
  if (run.relicIds.includes('rich_loam')) {
    for (const a of animals) {
      a.hp = Math.min(a.maxHp, a.hp + 2);
    }
  }

  const enemies = encounter.spawns.map((s) =>
    createBattleEnemy(s.enemyId, s.row, s.startTimerOffset ?? 0)
  );

  // Build deck with Early Bird Ribbon cards pulled to top of Day 1 draw
  const clonedDeck: DeckCard[] = run.deck.map((c) => ({
    uid: c.uid,
    defId: c.defId,
    scionIds: [...c.scionIds],
  }));
  const earlyBirdCards = clonedDeck.filter((c) => c.scionIds.includes('early_bird'));
  const regularCards = shuffleArray(
    clonedDeck.filter((c) => !c.scionIds.includes('early_bird')),
    rng
  );
  // Pop draws from end of drawPile, so put earlyBirdCards at the end!
  const drawPile = [...regularCards, ...earlyBirdCards];

  // Configure Barn Rescue if applicable
  let barnRescue: BattleState['barnRescue'];
  if (encounter.isBarnRescue) {
    const ownedIds = new Set(run.animals.map((a) => a.blueprintId));
    const rescueId =
      SPRING_RESCUE_COMPANION_IDS.find((id) => !ownedIds.has(id)) ??
      SPRING_RESCUE_COMPANION_IDS[0];
    const bp = ANIMAL_BLUEPRINTS[rescueId];
    barnRescue = {
      cageHp: encounter.rescueCageHp ?? 10,
      cageMaxHp: encounter.rescueCageHp ?? 10,
      row: encounter.rescueCageRow ?? 2,
      companionBlueprintId: bp.id,
      companionName: bp.name,
      companionSprite: bp.sprite,
      freed: false,
    };
  }

  const battle: BattleState = {
    id: nextUid('battle'),
    nodeId,
    nodeTitle: encounter.title,
    mode: run.mode,
    seasonId: run.seasonId,
    day: 1,
    dialHours: 0,
    dialMax: season.daylightHours,
    sunlight: season.solarBaseSunlight,
    sunlightMax: season.solarBaseSunlight,
    freeShiftUsed: false,
    plots: [null, null, null],
    animals,
    enemies,
    drawPile,
    hand: [],
    discardPile: [],
    relicIds: [...run.relicIds],
    heirloomsHarvestedThisBattle: 0,
    enemiesDefeatedThisBattle: 0,
    battleLog: [`🌅 Day 1 Dawns at ${encounter.title}!`],
    recentCues: [],
    status: 'playing',
    barnRescue,
  };

  const openingDraw = 5 + (run.relicIds.includes('four_leaf_clover') ? 1 : 0);
  drawCards(battle, openingDraw, rng);
  applyDawnEffects(battle, rng);
  return battle;
}

export function canPlayCard(
  battle: BattleState,
  cardUid: string,
  targetRow?: RowIndex
): { ok: boolean; reason?: string } {
  if (battle.status !== 'playing') return { ok: false, reason: 'Battle has ended.' };
  const card = battle.hand.find((c) => c.uid === cardUid);
  if (!card) return { ok: false, reason: 'Card not in hand.' };
  const def = CARD_REGISTRY[card.defId];
  if (!def) return { ok: false, reason: 'Unknown card.' };

  const cost = getEffectiveCardCost(card);
  if (battle.mode === 'solar_cascade') {
    if (battle.sunlight < cost) {
      return { ok: false, reason: `Needs ${cost} Sunlight (you have ${battle.sunlight}).` };
    }
  } else if (battle.dialHours >= battle.dialMax) {
    return { ok: false, reason: 'Daylight spent — rest until Dawn.' };
  }

  if (def.targetRule === 'empty_plot') {
    if (targetRow === undefined) return { ok: false, reason: 'Pick an empty Soil Plot.' };
    if (battle.plots[targetRow] !== null) {
      return { ok: false, reason: 'That Soil Plot already has a growing crop.' };
    }
  } else if (def.targetRule === 'any_plot') {
    if (targetRow === undefined) return { ok: false, reason: 'Pick a planted Soil Plot.' };
    if (battle.plots[targetRow] === null) {
      return { ok: false, reason: 'Plant a Seed in a Soil Plot first.' };
    }
  } else if (def.targetRule === 'row') {
    if (targetRow === undefined) return { ok: false, reason: 'Choose a row on the board.' };
  }

  return { ok: true };
}

function checkBattleOutcome(battle: BattleState): void {
  if (battle.status !== 'playing') return;
  const leader = getLeader(battle);
  if (!leader || leader.hp <= 0) {
    battle.status = 'defeat';
    pushLog(battle, `💔 ${leader?.name ?? 'Leader'} has to retreat back to the Sanctuary.`);
    return;
  }
  const anyEnemyAlive = battle.enemies.some((e) => e.alive);
  if (!anyEnemyAlive) {
    battle.status = 'victory';
    pushLog(battle, `🎉 Field secured! The farm machines retreat from ${battle.nodeTitle}!`);
  }
}

function damageEnemy(
  battle: BattleState,
  enemy: BattleEnemy,
  rawDamage: number,
  sourceLabel: string,
  bonusBurn = 0,
  bonusAcid = 0,
  delayTimer = 0
): number {
  if (!enemy.alive) return 0;
  let total = Math.max(0, rawDamage + enemy.acid);
  if (enemy.armor > 0) {
    const blocked = Math.min(enemy.armor, total);
    enemy.armor -= blocked;
    total -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - total);
  if (total > 0) {
    pushCue(battle, `-${total}`, 'damage', enemy.row, 'enemy');
  }
  if (bonusBurn > 0) {
    enemy.burn += bonusBurn;
    pushCue(battle, `🔥 Burn +${bonusBurn}`, 'status', enemy.row, 'enemy');
  }
  if (bonusAcid > 0) {
    enemy.acid += bonusAcid;
    pushCue(battle, `🍋 Acid +${bonusAcid}`, 'status', enemy.row, 'enemy');
  }
  if (delayTimer > 0) {
    enemy.timer += delayTimer;
    pushCue(battle, `⏱ +${delayTimer}`, 'status', enemy.row, 'enemy');
  }

  if (enemy.hp <= 0) {
    enemy.alive = false;
    battle.enemiesDefeatedThisBattle += 1;
    pushLog(battle, `💥 ${sourceLabel} sent ${enemy.name} packing!`);
  }
  return total;
}

function damageBarnCage(battle: BattleState, amount: number, sourceLabel: string): void {
  const rescue = battle.barnRescue;
  if (!rescue || rescue.freed || amount <= 0) return;
  rescue.cageHp = Math.max(0, rescue.cageHp - amount);
  pushCue(battle, `Cage -${amount}`, 'damage', rescue.row, 'enemy');
  if (rescue.cageHp <= 0) {
    rescue.freed = true;
    const bp = ANIMAL_BLUEPRINTS[rescue.companionBlueprintId];
    const openRow: RowIndex | null =
      getAnimalAtRow(battle, rescue.row) === undefined
        ? rescue.row
        : (([0, 1, 2] as RowIndex[]).find((r) => getAnimalAtRow(battle, r) === undefined) ?? null);
    const rescuedAnimal: BattleAnimal = {
      uid: nextUid(`rescued_${bp.id}`),
      blueprintId: bp.id,
      name: bp.name,
      title: bp.title,
      sprite: bp.sprite,
      role: 'companion',
      row: openRow,
      hp: bp.maxHp,
      maxHp: bp.maxHp,
      armor: 3,
      timer: bp.timerMax,
      timerMax: bp.timerMax,
      attackDamage: bp.attackDamage,
      passiveKind: bp.passiveKind,
      passiveName: bp.passiveName,
      passiveDesc: bp.passiveDesc,
      thorns: 0,
      boost: 0,
      burn: 0,
      acid: 0,
      scionIds: [],
      spooked: false,
      benchCooldown: 0,
    };
    battle.animals.push(rescuedAnimal);
    pushCue(battle, `🔓 ${bp.name} Freed!`, 'harvest', openRow ?? rescue.row, 'animal');
    pushLog(
      battle,
      `🔓 ${sourceLabel} smashed the Burlap Cage! ${bp.name} leaps out to join the fight!`
    );
  }
}

function hitRowEnemies(
  battle: BattleState,
  row: RowIndex,
  damage: number,
  sourceLabel: string,
  opts: {
    pierceRow?: boolean;
    aoeAllEnemies?: boolean;
    burn?: number;
    acid?: number;
    delayTimer?: number;
  } = {}
): void {
  const burn = opts.burn ?? 0;
  const acid = opts.acid ?? 0;
  const delayTimer = opts.delayTimer ?? 0;

  if (opts.aoeAllEnemies) {
    const alive = battle.enemies.filter((e) => e.alive);
    for (const enemy of alive) {
      damageEnemy(battle, enemy, damage, sourceLabel, burn, acid, delayTimer);
    }
    if (battle.barnRescue && !battle.barnRescue.freed) {
      damageBarnCage(battle, damage, sourceLabel);
    }
    checkBattleOutcome(battle);
    return;
  }

  const rowEnemies = getAliveEnemiesInRow(battle, row);
  if (rowEnemies.length === 0) {
    // Check barn rescue cage in this row!
    if (battle.barnRescue && !battle.barnRescue.freed && battle.barnRescue.row === row) {
      damageBarnCage(battle, damage, sourceLabel);
      checkBattleOutcome(battle);
      return;
    }
    // Fallback: if row is completely clear, hit nearest front alive enemy so Revolt crops never whiff!
    const fallback = battle.enemies.find((e) => e.alive);
    if (fallback) {
      damageEnemy(battle, fallback, damage, sourceLabel, burn, acid, delayTimer);
      checkBattleOutcome(battle);
    }
    return;
  }

  if (opts.pierceRow) {
    for (const enemy of rowEnemies) {
      damageEnemy(battle, enemy, damage, sourceLabel, burn, acid, delayTimer);
    }
    if (battle.barnRescue && !battle.barnRescue.freed && battle.barnRescue.row === row) {
      damageBarnCage(battle, damage, sourceLabel);
    }
  } else {
    damageEnemy(battle, rowEnemies[0], damage, sourceLabel, burn, acid, delayTimer);
  }
  checkBattleOutcome(battle);
}

function damageAnimal(
  battle: BattleState,
  animal: BattleAnimal,
  rawDamage: number,
  attacker?: BattleEnemy
): void {
  let dmg = Math.max(0, rawDamage + animal.acid);
  if (animal.armor > 0) {
    const blocked = Math.min(animal.armor, dmg);
    animal.armor -= blocked;
    dmg -= blocked;
    if (blocked > 0) {
      pushCue(battle, `🛡️ -${blocked}`, 'armor', animal.row ?? undefined, 'animal');
    }
  }

  if (dmg > 0) {
    animal.hp = Math.max(0, animal.hp - dmg);
    pushCue(battle, `-${dmg} HP`, 'damage', animal.row ?? undefined, 'animal');
  }

  // Thorns recoil against melee/direct/sweep attackers
  if (attacker && attacker.alive && animal.thorns > 0) {
    damageEnemy(battle, attacker, animal.thorns, `${animal.name}'s Thorns`);
  }

  if (animal.hp <= 0) {
    if (animal.role === 'companion') {
      // No animal permadeath: companion gets spooked and retreats to Sanctuary Bench!
      animal.hp = 1;
      animal.spooked = true;
      const oldRow = animal.row;
      animal.row = null;
      pushCue(battle, `💨 Spooked!`, 'status', oldRow ?? undefined, 'animal');
      pushLog(
        battle,
        `💨 ${animal.name} got spooked and retreated safely to the Sanctuary Bench for this battle.`
      );
    } else {
      pushLog(battle, `💔 ${animal.name} took a heavy hit and fell!`);
    }
  }
  checkBattleOutcome(battle);
}

function damagePlot(battle: BattleState, row: RowIndex, rawDamage: number, sourceName: string): void {
  const crop = battle.plots[row];
  if (!crop) return;
  crop.hp = Math.max(0, crop.hp - rawDamage);
  pushCue(battle, `-${rawDamage} Crop`, 'damage', row, 'plot');
  if (crop.hp <= 0) {
    battle.plots[row] = null;
    // Return seed card safely to discard pile so deck stays intact
    battle.discardPile.push({
      uid: crop.cardUid,
      defId: crop.cardDefId,
      scionIds: [...crop.scionIds],
    });
    pushCue(battle, `Uprooted!`, 'damage', row, 'plot');
    pushLog(battle, `⚠️ ${sourceName} uprooted ${crop.name} in Row ${row + 1}!`);
  } else {
    pushLog(battle, `⚠️ ${sourceName} bruised ${crop.name} in Row ${row + 1} (${crop.hp}/${crop.maxHp} HP).`);
  }
}

export function ripenPlotBy(battle: BattleState, row: RowIndex, amount: number): boolean {
  const crop = battle.plots[row];
  if (!crop || amount <= 0) return false;
  if (crop.hazard === 'frost') {
    pushCue(battle, '❄️ Frosted', 'status', row, 'plot');
    return false;
  }
  const prevStage = getCropStage(crop);
  crop.ticks = Math.min(crop.heirloomAt, crop.ticks + amount);
  const newStage = getCropStage(crop);
  if (newStage !== prevStage) {
    const label = newStage === 'heirloom' ? '✨ Heirloom!' : '🌿 Ripe!';
    pushCue(battle, label, 'ripen', row, 'plot');
    pushLog(battle, `🌱 ${crop.name} in Row ${row + 1} grew to ${newStage.toUpperCase()}!`);
  }
  return true;
}

function resolveAnimalAttack(battle: BattleState, animal: BattleAnimal): void {
  if (animal.row === null || animal.spooked || animal.hp <= 0 || battle.status !== 'playing') return;
  const dmg = Math.max(1, animal.attackDamage + animal.boost);
  const hasChili = animal.scionIds.includes('chili_scion');
  const hasSour = animal.scionIds.includes('sour_sap');

  let burn = hasChili ? 2 : 0;
  let acid = hasSour ? 2 : 0;
  let delay = 0;

  if (animal.passiveKind === 'truffle_forager') {
    acid += 1;
  } else if (animal.passiveKind === 'living_wool') {
    animal.armor += 3;
    pushCue(battle, '+3 Armor', 'armor', animal.row, 'animal');
  } else if (animal.passiveKind === 'tin_wrecker') {
    acid += 1;
    delay += 1;
    const front = getFrontEnemyInRow(battle, animal.row);
    if (front && front.armor > 0) {
      front.armor = 0;
    }
  }

  pushLog(battle, `🐾 ${animal.name} strikes Row ${animal.row + 1} for ${dmg} dmg!`);
  hitRowEnemies(battle, animal.row, dmg, animal.name, { burn, acid, delayTimer: delay });

  // Post-attack passives!
  if (animal.passiveKind === 'truffle_forager') {
    if (ripenPlotBy(battle, animal.row, 1)) {
      pushLog(battle, `🐖 ${animal.name} snuffles Row ${animal.row + 1}'s soil (+1 Ripeness)!`);
    }
  } else if (animal.passiveKind === 'dawn_crow') {
    let any = false;
    for (const r of [0, 1, 2] as RowIndex[]) {
      if (ripenPlotBy(battle, r, 1)) any = true;
    }
    if (any) {
      pushLog(battle, `🐓 ${animal.name}'s Sunrise Crow ripens all planted plots +1!`);
    }
  }
}

function tickAnimalBy(battle: BattleState, animal: BattleAnimal, ticks: number): void {
  if (animal.row === null || animal.spooked || animal.hp <= 0 || ticks <= 0) return;
  for (let i = 0; i < ticks; i += 1) {
    if (battle.status !== 'playing') return;
    animal.timer -= 1;
    if (animal.timer <= 0) {
      animal.timer = animal.timerMax;
      resolveAnimalAttack(battle, animal);
    }
  }
}

function resolveEnemyAttack(battle: BattleState, enemy: BattleEnemy): void {
  if (!enemy.alive || battle.status !== 'playing') return;
  enemy.attacksDone += 1;

  if (enemy.attackArc === 'sweep') {
    // Sweeps every row with an animal or crop!
    pushLog(battle, `🌾 ${enemy.name} unleashes ${enemy.intentLabel}!`);
    for (const r of [0, 1, 2] as RowIndex[]) {
      if (battle.status !== 'playing') return;
      const defender = getAnimalAtRow(battle, r);
      if (defender) {
        damageAnimal(battle, defender, enemy.attackDamage, enemy);
        if (enemy.appliesDelay > 0 && defender.hp > 0 && !defender.spooked) {
          defender.timer += enemy.appliesDelay;
        }
      } else if (battle.plots[r]) {
        damagePlot(battle, r, Math.max(2, Math.floor(enemy.attackDamage * 0.7)), enemy.name);
      }
    }
  } else if (enemy.attackArc === 'lobbed') {
    // Lobbed arcs OVER animals to strike Soil Plots directly; falls back to animal if plot empty!
    const plot = battle.plots[enemy.row];
    const defender = getAnimalAtRow(battle, enemy.row);
    if (plot) {
      pushLog(battle, `💨 ${enemy.name} lobs over defenders to strike Row ${enemy.row + 1}'s crop!`);
      damagePlot(battle, enemy.row, enemy.attackDamage, enemy.name);
      if (defender && enemy.appliesAcid > 0) {
        defender.acid += enemy.appliesAcid;
        pushCue(battle, `🍋 Acid +${enemy.appliesAcid}`, 'status', enemy.row, 'animal');
      }
    } else if (defender) {
      pushLog(battle, `💨 ${enemy.name} lobs at ${defender.name} for ${enemy.attackDamage} dmg!`);
      damageAnimal(battle, defender, enemy.attackDamage);
      if (enemy.appliesAcid > 0 && defender.hp > 0 && !defender.spooked) {
        defender.acid += enemy.appliesAcid;
        pushCue(battle, `🍋 Acid +${enemy.appliesAcid}`, 'status', enemy.row, 'animal');
      }
    } else {
      const leader = getLeader(battle);
      if (leader) {
        damageAnimal(battle, leader, Math.max(1, enemy.attackDamage - 1));
      }
    }
  } else {
    // Direct attack: hits Animal standing in row first, else tramples Soil Plot, else hits Leader!
    const defender = getAnimalAtRow(battle, enemy.row);
    if (defender) {
      pushLog(battle, `🪓 ${enemy.name} strikes ${defender.name} in Row ${enemy.row + 1} for ${enemy.attackDamage}!`);
      damageAnimal(battle, defender, enemy.attackDamage, enemy);
      if (enemy.appliesDelay > 0 && defender.hp > 0 && !defender.spooked) {
        defender.timer += enemy.appliesDelay;
        pushCue(battle, `⏱ +${enemy.appliesDelay}`, 'status', enemy.row, 'animal');
      }
    } else if (battle.plots[enemy.row]) {
      pushLog(battle, `🚜 Row ${enemy.row + 1} is unguarded — ${enemy.name} tramples the Soil Plot!`);
      damagePlot(battle, enemy.row, enemy.attackDamage, enemy.name);
    } else {
      const leader = getLeader(battle);
      if (leader) {
        pushLog(battle, `🪓 ${enemy.name} breaks through Row ${enemy.row + 1} to strike ${leader.name}!`);
        damageAnimal(battle, leader, enemy.attackDamage, enemy);
      }
    }
  }

  // Boss Crow summon mechanic!
  if (
    enemy.alive &&
    enemy.summonsCrowEvery > 0 &&
    enemy.attacksDone % enemy.summonsCrowEvery === 0 &&
    battle.enemies.filter((e) => e.alive).length < 4
  ) {
    // Pick a row with a planted crop, or least populated row
    const plantedRow = ([0, 1, 2] as RowIndex[]).find((r) => battle.plots[r] !== null);
    const spawnRow: RowIndex = plantedRow ?? (enemy.row === 0 ? 2 : 0);
    const crow = createBattleEnemy('crow', spawnRow, 0);
    battle.enemies.push(crow);
    pushCue(battle, '🐦 Crow Summoned!', 'status', spawnRow, 'enemy');
    pushLog(battle, `🐦 ${enemy.name} whistles in a Straw Crow over Row ${spawnRow + 1}!`);
  }
}

export function advanceBoardTicks(battle: BattleState, ticks: number): void {
  for (let step = 0; step < ticks; step += 1) {
    if (battle.status !== 'playing') return;

    // 1. Ripen all planted crops by +1
    for (const r of [0, 1, 2] as RowIndex[]) {
      if (battle.plots[r]) {
        ripenPlotBy(battle, r, 1);
      }
    }

    // 2. Tick all standing Sanctuary Animals (Allies act before Enemies on ties!)
    const standingAnimals = battle.animals.filter((a) => a.row !== null && !a.spooked && a.hp > 0);
    for (const animal of standingAnimals) {
      if (battle.status !== 'playing') return;
      animal.timer -= 1;
      if (animal.timer <= 0) {
        animal.timer = animal.timerMax;
        resolveAnimalAttack(battle, animal);
      }
    }

    if (battle.status !== 'playing') return;

    // 3. Tick all alive Enemies
    const aliveEnemies = [...battle.enemies.filter((e) => e.alive)];
    for (const enemy of aliveEnemies) {
      if (battle.status !== 'playing' || !enemy.alive) continue;
      enemy.timer -= 1;
      if (enemy.timer <= 0) {
        enemy.timer = enemy.timerMax;
        resolveEnemyAttack(battle, enemy);
      }
    }
  }
}

function processDuskStatuses(battle: BattleState): void {
  // Burn & Acid decay on Enemies
  for (const enemy of battle.enemies) {
    if (!enemy.alive) continue;
    if (enemy.burn > 0) {
      const burnDmg = enemy.burn;
      enemy.hp = Math.max(0, enemy.hp - burnDmg);
      pushCue(battle, `🔥 -${burnDmg}`, 'damage', enemy.row, 'enemy');
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) {
        enemy.alive = false;
        battle.enemiesDefeatedThisBattle += 1;
        pushLog(battle, `🔥 Burn drove ${enemy.name} off the field!`);
      }
    }
    if (enemy.acid > 0) {
      enemy.acid = Math.max(0, enemy.acid - 1);
    }
  }

  // Acid decay & light Armor retention (keep half Armor across Dusk so block carries strategically!)
  for (const animal of battle.animals) {
    if (animal.acid > 0) animal.acid = Math.max(0, animal.acid - 1);
    if (animal.armor > 0) animal.armor = Math.floor(animal.armor / 2);
  }

  checkBattleOutcome(battle);
}

function startNextDawn(battle: BattleState, rng = Math.random): void {
  if (battle.status !== 'playing') return;

  // Discard remaining hand
  while (battle.hand.length > 0) {
    const c = battle.hand.pop();
    if (c) battle.discardPile.push(c);
  }

  battle.day += 1;
  battle.dialHours = 0;
  battle.sunlight = battle.sunlightMax;
  battle.freeShiftUsed = false;

  drawCards(battle, 5, rng);
  applyDawnEffects(battle, rng);
  pushLog(battle, `🌅 Day ${battle.day} Dawns! Fresh Seed Packets drawn.`);
}

export function playCard(
  battle: BattleState,
  cardUid: string,
  targetRow?: RowIndex,
  rng = Math.random
): boolean {
  const check = canPlayCard(battle, cardUid, targetRow);
  if (!check.ok) return false;

  const idx = battle.hand.findIndex((c) => c.uid === cardUid);
  const card = battle.hand[idx];
  const def = CARD_REGISTRY[card.defId];
  const cost = getEffectiveCardCost(card);

  // Clear stale visual cues before new card action
  battle.recentCues = [];

  // Remove card from hand
  battle.hand.splice(idx, 1);

  const hasChili = card.scionIds.includes('chili_scion');
  const hasBramble = card.scionIds.includes('bramble_thorns');
  const hasPumpkin = card.scionIds.includes('pumpkin_rind');
  const hasSour = card.scionIds.includes('sour_sap');
  const hasSpring = card.scionIds.includes('spring_sprout');
  const hasNectar = card.scionIds.includes('sweet_nectar');
  const hasPerennial = card.scionIds.includes('perennial_root');

  let dialRewind = 0;
  let bonusSunlight = 0;

  if (def.kind === 'seed' && targetRow !== undefined) {
    // Spring Morning Dew: first seed planted when all plots empty gets +1 bonus tick!
    const allPlotsEmpty = battle.plots.every((p) => p === null);
    const initialTicks =
      (battle.seasonId === 'spring' && allPlotsEmpty ? 1 : 0) + (hasSpring ? 1 : 0);
    const maxHp = (def.cropHp ?? 6) + (hasPerennial ? 2 : 0);
    const crop: PlantedCrop = {
      uid: nextUid('crop'),
      cardUid: card.uid,
      cardDefId: card.defId,
      name: def.name,
      sprite: def.sprite,
      cropFamily: def.cropFamily ?? 'nourish',
      perennial: Boolean(def.perennial || hasPerennial),
      ticks: Math.min(def.heirloomAt ?? 4, initialTicks),
      ripeAt: def.ripeAt ?? 2,
      heirloomAt: def.heirloomAt ?? 4,
      hp: maxHp,
      maxHp,
      scionIds: [...card.scionIds],
      hazard: null,
    };
    battle.plots[targetRow] = crop;
    pushCue(battle, `🌱 Sown!`, 'ripen', targetRow, 'plot');
    pushLog(
      battle,
      `🌱 Sowed ${def.name} in Row ${targetRow + 1}${initialTicks > 0 ? ` (+${initialTicks} Dew start!)` : ''}.`
    );
  } else if (def.kind === 'action' && def.action) {
    const act = def.action;
    const row = targetRow ?? getLeader(battle)?.row ?? 0;

    if (act.moveLeaderToRow && targetRow !== undefined) {
      const leader = getLeader(battle);
      if (leader && leader.row !== targetRow) {
        const occupant = getAnimalAtRow(battle, targetRow);
        const oldRow = leader.row;
        leader.row = targetRow;
        if (occupant) occupant.row = oldRow;
        pushCue(battle, 'Moved!', 'info', targetRow, 'animal');
        if (battle.relicIds.includes('bouncy_mulch')) {
          leader.armor += 3;
          pushCue(battle, '+3 Mulch', 'armor', targetRow, 'animal');
        }
      }
    }

    const rowAlly = getAnimalAtRow(battle, row) ?? getLeader(battle);
    if (act.armor && rowAlly) {
      rowAlly.armor += act.armor;
      pushCue(battle, `+${act.armor} Armor`, 'armor', rowAlly.row ?? undefined, 'animal');
    }
    if (act.armorAllAllies) {
      for (const a of battle.animals) {
        if (a.row !== null && !a.spooked && a.hp > 0) {
          a.armor += act.armorAllAllies;
          pushCue(battle, `+${act.armorAllAllies} Armor`, 'armor', a.row, 'animal');
        }
      }
    }
    if (act.thorns) {
      for (const a of battle.animals) {
        if (a.row !== null && !a.spooked && a.hp > 0) {
          a.thorns += act.thorns;
          pushCue(battle, `+${act.thorns} Thorns`, 'status', a.row, 'animal');
        }
      }
    }
    if (act.heal && rowAlly) {
      const healed = Math.min(act.heal, rowAlly.maxHp - rowAlly.hp);
      rowAlly.hp += healed;
      if (healed > 0) pushCue(battle, `+${healed} HP`, 'heal', rowAlly.row ?? undefined, 'animal');
    }
    if (act.healAllAllies) {
      for (const a of battle.animals) {
        if (a.row !== null && !a.spooked && a.hp > 0) {
          const healed = Math.min(act.healAllAllies, a.maxHp - a.hp);
          a.hp += healed;
          if (healed > 0) pushCue(battle, `+${healed} HP`, 'heal', a.row, 'animal');
        }
      }
    }

    if (act.ripenPlot && targetRow !== undefined) {
      const plot = battle.plots[targetRow];
      if (plot) {
        if (act.cleansePlot) {
          plot.hazard = null;
          plot.hp = Math.min(plot.maxHp, plot.hp + 3);
        }
        ripenPlotBy(battle, targetRow, act.ripenPlot);
      }
    }
    if (act.ripenAllPlots) {
      for (const r of [0, 1, 2] as RowIndex[]) {
        ripenPlotBy(battle, r, act.ripenAllPlots);
      }
    }

    if (act.damage) {
      const totalDmg = act.damage + (hasChili ? 3 : 0);
      hitRowEnemies(battle, row, totalDmg, def.name, {
        pierceRow: act.pierceRow,
        aoeAllEnemies: act.aoeAllEnemies,
        burn: (act.burn ?? 0) + (hasChili ? 2 : 0),
        acid: (act.acid ?? 0) + (hasSour ? 2 : 0),
        delayTimer: act.delayTimer ?? 0,
      });
    } else if (hasSour) {
      const front = getFrontEnemyInRow(battle, row);
      if (front) {
        front.acid += 2;
        pushCue(battle, '🍋 Acid +2', 'status', row, 'enemy');
      }
    }

    // Apply defensive/healing scions attached to this Action card!
    if (rowAlly) {
      if (hasPumpkin) {
        rowAlly.armor += 4;
        pushCue(battle, '+4 Rind', 'armor', rowAlly.row ?? undefined, 'animal');
      }
      if (hasBramble) {
        rowAlly.armor += 2;
        rowAlly.thorns += 2;
        pushCue(battle, '+2 Thorns', 'status', rowAlly.row ?? undefined, 'animal');
      }
      if (hasNectar) {
        const healed = Math.min(3, rowAlly.maxHp - rowAlly.hp);
        rowAlly.hp += healed;
        if (healed > 0) pushCue(battle, `+${healed} Nectar`, 'heal', rowAlly.row ?? undefined, 'animal');
      }
    }

    if (act.tickAllAnimals) {
      for (const a of battle.animals) {
        if (a.row !== null && !a.spooked && a.hp > 0) {
          tickAnimalBy(battle, a, act.tickAllAnimals);
        }
      }
    }
    if (act.draw) {
      drawCards(battle, act.draw, rng);
    }
    if (act.rewindDial) dialRewind += act.rewindDial;
    if (act.gainSunlight) bonusSunlight += act.gainSunlight;

    pushLog(battle, `🃏 Played ${def.name}.`);
    battle.discardPile.push(card);
  }

  checkBattleOutcome(battle);
  if (battle.status !== 'playing') return true;

  // Step 2: Mode-specific resource & tick resolution!
  if (battle.mode === 'daylight_dial') {
    const netTicks = Math.max(0, cost - dialRewind);
    if (netTicks > 0) {
      advanceBoardTicks(battle, netTicks);
    }
    battle.dialHours = Math.max(0, battle.dialHours + cost - dialRewind);
    if (battle.status === 'playing' && battle.dialHours >= battle.dialMax) {
      pushLog(battle, `🌇 Dusk settles on Day ${battle.day}!`);
      processDuskStatuses(battle);
      if (battle.status === 'playing') {
        startNextDawn(battle, rng);
      }
    }
  } else {
    battle.sunlight = Math.max(0, battle.sunlight - cost + bonusSunlight);
  }

  return true;
}

export function harvestPlot(battle: BattleState, row: RowIndex, rng = Math.random): boolean {
  if (battle.status !== 'playing') return false;
  const crop = battle.plots[row];
  if (!crop) return false;
  const def = CARD_REGISTRY[crop.cardDefId];
  if (!def || !def.stages) return false;

  battle.recentCues = [];
  const stage = getCropStage(crop);
  const eff = def.stages[stage];

  const hasChili = crop.scionIds.includes('chili_scion');
  const hasBramble = crop.scionIds.includes('bramble_thorns');
  const hasPumpkin = crop.scionIds.includes('pumpkin_rind');
  const hasSour = crop.scionIds.includes('sour_sap');
  const hasNectar = crop.scionIds.includes('sweet_nectar');

  const rowAnimal = getAnimalAtRow(battle, row) ?? getLeader(battle);

  pushCue(
    battle,
    `${stage === 'heirloom' ? '✨' : '🧺'} Harvested ${crop.name}!`,
    'harvest',
    row,
    'plot'
  );
  pushLog(battle, `🧺 Harvested ${stage.toUpperCase()} ${crop.name} from Row ${row + 1}: ${eff.summary}`);

  if (stage === 'heirloom') {
    battle.heirloomsHarvestedThisBattle += 1;
  }

  // Nourish / Buff effects on row Animal
  if (rowAnimal) {
    let armorGain = (eff.armor ?? 0) + (hasPumpkin ? 4 : 0) + (hasBramble ? 2 : 0);
    let healGain = (eff.heal ?? 0) + (hasNectar ? 3 : 0);
    const thornsGain = (eff.thorns ?? 0) + (hasBramble ? 2 : 0);

    // Stitch's signature passive: Hearty Grazer!
    let stitchGrazerTick = false;
    if (crop.cropFamily === 'nourish' && rowAnimal.passiveKind === 'hearty_grazer') {
      armorGain += 2;
      stitchGrazerTick = true;
    }

    if (stage === 'heirloom' && battle.relicIds.includes('heirloom_compost')) {
      healGain += 2;
    }

    if (armorGain > 0) {
      rowAnimal.armor += armorGain;
      pushCue(battle, `+${armorGain} Armor`, 'armor', rowAnimal.row ?? undefined, 'animal');
    }
    if (healGain > 0) {
      const actualHeal = Math.min(healGain, rowAnimal.maxHp - rowAnimal.hp);
      rowAnimal.hp += actualHeal;
      if (actualHeal > 0) {
        pushCue(battle, `+${actualHeal} HP`, 'heal', rowAnimal.row ?? undefined, 'animal');
      }
    }
    if (thornsGain > 0) {
      rowAnimal.thorns += thornsGain;
      pushCue(battle, `+${thornsGain} Thorns`, 'status', rowAnimal.row ?? undefined, 'animal');
    }
    if (eff.boost) {
      rowAnimal.boost += eff.boost;
      pushCue(battle, `+${eff.boost} ATK`, 'status', rowAnimal.row ?? undefined, 'animal');
    }

    if (eff.tickRowAnimal) {
      tickAnimalBy(battle, rowAnimal, eff.tickRowAnimal);
    }
    if (stitchGrazerTick) {
      pushLog(battle, `🐄 ${rowAnimal.name}'s Hearty Grazer triggers (+2 Armor & ticks forward 1)!`);
      tickAnimalBy(battle, rowAnimal, 1);
    }
  }

  // Revolt / Attack effects
  if (eff.damage || (crop.cropFamily === 'revolt' && hasChili)) {
    const relicBonus =
      crop.cropFamily === 'revolt' && battle.relicIds.includes('stolen_trowel') ? 2 : 0;
    const totalDmg = (eff.damage ?? 0) + relicBonus + (hasChili ? 3 : 0);
    hitRowEnemies(battle, row, totalDmg, `${crop.name} (${stage})`, {
      pierceRow: eff.pierceRow,
      aoeAllEnemies: eff.aoeAllEnemies,
      burn: (eff.burn ?? 0) + (hasChili ? 2 : 0),
      acid: (eff.acid ?? 0) + (hasSour ? 2 : 0),
      delayTimer: eff.delayTimer ?? 0,
    });
  } else if (hasSour) {
    hitRowEnemies(battle, row, 0, crop.name, { acid: 2 });
  }

  if (stage === 'heirloom' && battle.relicIds.includes('heirloom_compost')) {
    hitRowEnemies(battle, row, 3, 'Heirloom Compost', { aoeAllEnemies: true });
  }

  if (eff.ripenOtherPlots) {
    for (const r of [0, 1, 2] as RowIndex[]) {
      if (r !== row && battle.plots[r]) {
        ripenPlotBy(battle, r, eff.ripenOtherPlots);
      }
    }
  }

  if (eff.draw) {
    drawCards(battle, eff.draw, rng);
  }

  // Clear or regrow Perennial!
  if (crop.perennial) {
    crop.ticks = 0;
    crop.hp = Math.min(crop.maxHp, crop.hp + 2);
    pushCue(battle, '♻️ Regrows!', 'ripen', row, 'plot');
  } else {
    battle.plots[row] = null;
    battle.discardPile.push({
      uid: crop.cardUid,
      defId: crop.cardDefId,
      scionIds: [...crop.scionIds],
    });
  }

  // Solar Cascade bonus: Heirloom harvests refund +1 Sunlight & draw 1 card!
  if (battle.mode === 'solar_cascade' && stage === 'heirloom' && battle.status === 'playing') {
    battle.sunlight += 1;
    drawCards(battle, 1, rng);
    pushCue(battle, '🌻 +1 Sun • +1 Card!', 'harvest', row, 'board');
    pushLog(battle, `🌻 Solar Cascade! Heirloom harvest refunds +1 Sunlight & draws 1 card!`);
  }

  checkBattleOutcome(battle);
  return true;
}

export function shiftAnimalRow(
  battle: BattleState,
  animalUid: string,
  targetRow: RowIndex
): boolean {
  if (battle.status !== 'playing' || battle.freeShiftUsed) return false;
  const animal = battle.animals.find((a) => a.uid === animalUid && a.row !== null && !a.spooked);
  if (!animal || animal.row === targetRow) return false;

  battle.recentCues = [];
  const oldRow = animal.row!;
  const occupant = getAnimalAtRow(battle, targetRow);
  animal.row = targetRow;
  if (occupant) {
    occupant.row = oldRow;
  }
  battle.freeShiftUsed = true;

  if (battle.relicIds.includes('bouncy_mulch')) {
    animal.armor += 3;
    pushCue(battle, '+3 Mulch', 'armor', targetRow, 'animal');
  }
  pushCue(battle, 'Shifted!', 'info', targetRow, 'animal');
  pushLog(battle, `🐾 ${animal.name} shifted to guard Row ${targetRow + 1}.`);
  return true;
}

export function recallCompanionToBench(battle: BattleState, animalUid: string): boolean {
  if (battle.status !== 'playing') return false;
  const comp = battle.animals.find(
    (a) => a.uid === animalUid && a.role === 'companion' && a.row !== null && !a.spooked
  );
  if (!comp) return false;
  battle.recentCues = [];
  const oldRow = comp.row!;
  const heal = Math.min(4, comp.maxHp - comp.hp);
  comp.hp += heal;
  comp.row = null;
  comp.benchCooldown = 1;
  pushCue(battle, `Rested +${heal} HP`, 'heal', oldRow, 'animal');
  pushLog(battle, `🏡 ${comp.name} stepped back to the Sanctuary Bench (+${heal} HP).`);
  return true;
}

export function deployCompanionFromBench(
  battle: BattleState,
  animalUid: string,
  targetRow: RowIndex
): boolean {
  if (battle.status !== 'playing') return false;
  const comp = battle.animals.find(
    (a) =>
      a.uid === animalUid &&
      a.role === 'companion' &&
      a.row === null &&
      !a.spooked &&
      a.benchCooldown === 0
  );
  if (!comp) return false;
  if (getAnimalAtRow(battle, targetRow)) return false;

  battle.recentCues = [];
  comp.row = targetRow;
  pushCue(battle, 'Deployed!', 'info', targetRow, 'animal');
  pushLog(battle, `🐾 ${comp.name} stepped back out to guard Row ${targetRow + 1}!`);
  return true;
}

export function restUntilDawn(battle: BattleState, rng = Math.random): void {
  if (battle.status !== 'playing') return;
  battle.recentCues = [];

  if (battle.mode === 'daylight_dial') {
    const remainingTicks = Math.max(1, battle.dialMax - battle.dialHours);
    pushLog(battle, `🌇 Resting until Dusk (+${remainingTicks}h pass)...`);
    advanceBoardTicks(battle, remainingTicks);
  } else {
    pushLog(battle, `🌇 Ending turn — board ticks forward 1.`);
    advanceBoardTicks(battle, 1);
  }

  if (battle.status !== 'playing') return;
  processDuskStatuses(battle);
  if (battle.status === 'playing') {
    startNextDawn(battle, rng);
  }
}

export function getScionBadgesForCard(card: DeckCard) {
  return card.scionIds.map((id) => SCION_REGISTRY[id]).filter(Boolean);
}
