export type GameMode = 'daylight_dial' | 'solar_cascade';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type RowIndex = 0 | 1 | 2;

export type CropStage = 'seedling' | 'ripe' | 'heirloom';

export type CropFamily = 'nourish' | 'revolt';

export type CardKind = 'seed' | 'action';

export type TargetRule = 'empty_plot' | 'any_plot' | 'row' | 'ally' | 'none';

export type ScionId =
  | 'chili_scion'
  | 'bramble_thorns'
  | 'pumpkin_rind'
  | 'sour_sap'
  | 'spring_sprout'
  | 'sweet_nectar'
  | 'early_bird'
  | 'perennial_root';

export interface SeasonConfig {
  id: SeasonId;
  name: string;
  subtitle: string;
  daylightHours: number;
  solarBaseSunlight: number;
  boardRuleName: string;
  boardRuleDesc: string;
  bossId: string;
  availableInMvp: boolean;
  paletteTint: string;
}

export interface CropStageEffect {
  armor?: number;
  heal?: number;
  thorns?: number;
  boost?: number;
  draw?: number;
  damage?: number;
  pierceRow?: boolean;
  aoeAllEnemies?: boolean;
  burn?: number;
  acid?: number;
  delayTimer?: number;
  ripenOtherPlots?: number;
  tickRowAnimal?: number;
  summary: string;
}

export interface ActionEffect {
  damage?: number;
  pierceRow?: boolean;
  aoeAllEnemies?: boolean;
  burn?: number;
  acid?: number;
  delayTimer?: number;
  armor?: number;
  armorAllAllies?: number;
  heal?: number;
  healAllAllies?: number;
  thorns?: number;
  boost?: number;
  draw?: number;
  ripenPlot?: number;
  ripenAllPlots?: number;
  cleansePlot?: boolean;
  moveLeaderToRow?: boolean;
  tickAnimal?: number;
  tickAllAnimals?: number;
  gainSunlight?: number;
  rewindDial?: number;
}

export interface CardDef {
  id: string;
  name: string;
  kind: CardKind;
  cost: number;
  pool: 'stitch' | 'truffle' | 'cluck' | 'woolly' | 'shared';
  rarity: 'starter' | 'common' | 'rare';
  sprite: string;
  accentColor: string;
  targetRule: TargetRule;
  description: string;
  cropFamily?: CropFamily;
  perennial?: boolean;
  ripeAt?: number;
  heirloomAt?: number;
  cropHp?: number;
  stages?: Record<CropStage, CropStageEffect>;
  action?: ActionEffect;
}

export interface DeckCard {
  uid: string;
  defId: string;
  scionIds: ScionId[];
}

export interface ScionDef {
  id: ScionId;
  name: string;
  icon: string;
  color: string;
  canAttachTo: 'both' | 'card' | 'animal';
  cardSummary: string;
  animalSummary: string;
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
}

export type AnimalPassiveKind =
  | 'hearty_grazer'
  | 'truffle_forager'
  | 'dawn_crow'
  | 'living_wool'
  | 'tin_wrecker';

export interface AnimalBlueprint {
  id: string;
  name: string;
  title: string;
  species: string;
  sprite: string;
  role: 'leader' | 'companion';
  playableAsLeader: boolean;
  maxHp: number;
  timerMax: number;
  attackDamage: number;
  attackName: string;
  attackDesc: string;
  passiveKind: AnimalPassiveKind;
  passiveName: string;
  passiveDesc: string;
  starterDeckIds?: string[];
  pouchCardIds: string[];
  signatureCardIds: string[];
  accentColor: string;
  unlockHint?: string;
  blurb: string;
}

export interface RunAnimal {
  uid: string;
  blueprintId: string;
  name: string;
  title: string;
  sprite: string;
  role: 'leader' | 'companion';
  hp: number;
  maxHp: number;
  timerMax: number;
  attackDamage: number;
  passiveKind: AnimalPassiveKind;
  passiveName: string;
  passiveDesc: string;
  scionIds: ScionId[];
  crated: boolean;
}

export interface EnemyBlueprint {
  id: string;
  name: string;
  title: string;
  sprite: string;
  maxHp: number;
  timerMax: number;
  attackDamage: number;
  attackArc: 'direct' | 'lobbed' | 'sweep';
  isBoss?: boolean;
  appliesAcid?: number;
  appliesDelay?: number;
  summonsCrowEvery?: number;
  intentLabel: string;
  blurb: string;
}

export interface PlantedCrop {
  uid: string;
  cardUid: string;
  cardDefId: string;
  name: string;
  sprite: string;
  cropFamily: CropFamily;
  perennial: boolean;
  ticks: number;
  ripeAt: number;
  heirloomAt: number;
  hp: number;
  maxHp: number;
  scionIds: ScionId[];
  hazard: 'scorch' | 'frost' | null;
}

export interface BattleAnimal {
  uid: string;
  blueprintId: string;
  name: string;
  title: string;
  sprite: string;
  role: 'leader' | 'companion';
  row: RowIndex | null;
  hp: number;
  maxHp: number;
  armor: number;
  timer: number;
  timerMax: number;
  attackDamage: number;
  passiveKind: AnimalPassiveKind;
  passiveName: string;
  passiveDesc: string;
  thorns: number;
  boost: number;
  burn: number;
  acid: number;
  scionIds: ScionId[];
  spooked: boolean;
  benchCooldown: number;
}

export interface BattleEnemy {
  uid: string;
  blueprintId: string;
  name: string;
  title: string;
  sprite: string;
  row: RowIndex;
  hp: number;
  maxHp: number;
  armor: number;
  timer: number;
  timerMax: number;
  attackDamage: number;
  attackArc: 'direct' | 'lobbed' | 'sweep';
  isBoss: boolean;
  burn: number;
  acid: number;
  appliesAcid: number;
  appliesDelay: number;
  summonsCrowEvery: number;
  attacksDone: number;
  intentLabel: string;
  alive: boolean;
}

export interface VisualCue {
  id: string;
  text: string;
  tone: 'damage' | 'heal' | 'armor' | 'ripen' | 'harvest' | 'status' | 'info';
  row?: RowIndex;
  side?: 'plot' | 'animal' | 'enemy' | 'board';
}

export interface BattleState {
  id: string;
  nodeId: string;
  nodeTitle: string;
  mode: GameMode;
  seasonId: SeasonId;
  day: number;
  dialHours: number;
  dialMax: number;
  sunlight: number;
  sunlightMax: number;
  freeShiftUsed: boolean;
  plots: [PlantedCrop | null, PlantedCrop | null, PlantedCrop | null];
  animals: BattleAnimal[];
  enemies: BattleEnemy[];
  drawPile: DeckCard[];
  hand: DeckCard[];
  discardPile: DeckCard[];
  relicIds: string[];
  heirloomsHarvestedThisBattle: number;
  enemiesDefeatedThisBattle: number;
  battleLog: string[];
  recentCues: VisualCue[];
  status: 'playing' | 'victory' | 'defeat';
  barnRescue?: {
    cageHp: number;
    cageMaxHp: number;
    row: RowIndex;
    companionBlueprintId: string;
    companionName: string;
    companionSprite: string;
    freed: boolean;
  };
}

export interface PreviewChip {
  kind: 'good' | 'warn' | 'danger';
  text: string;
}

export interface CardHoverPreview {
  playable: boolean;
  reason?: string;
  costValue: number;
  costLabel: string;
  hitsDusk: boolean;
  cropsRipening: { row: RowIndex; name: string; newStage: CropStage }[];
  animalsTriggering: { uid: string; name: string; row: RowIndex }[];
  enemiesTriggering: { uid: string; name: string; row: RowIndex; damage: number; arc: 'direct' | 'lobbed' | 'sweep' }[];
  chips: PreviewChip[];
}

export type TrailNodeType =
  | 'skirmish'
  | 'barn_rescue'
  | 'event'
  | 'market'
  | 'graft_bench'
  | 'elite'
  | 'boss';

export interface TrailNode {
  id: string;
  stage: number;
  lane: number;
  type: TrailNodeType;
  name: string;
  subtitle: string;
  encounterId?: string;
  nextIds: string[];
  completed: boolean;
}

export interface MarketItem {
  id: string;
  kind: 'card' | 'scion' | 'relic' | 'heal' | 'prune';
  title: string;
  desc: string;
  cost: number;
  cardDefId?: string;
  scionId?: ScionId;
  relicId?: string;
  purchased: boolean;
}

export interface WildEventChoice {
  id: string;
  label: string;
  outcomeDesc: string;
  effect:
    | 'heal_and_seeds'
    | 'free_scion_take_dmg'
    | 'gain_rare_card'
    | 'prune_card'
    | 'gain_relic_risk';
}

export interface WildEventDef {
  id: string;
  title: string;
  sprite: string;
  story: string;
  choices: WildEventChoice[];
}

export interface RewardState {
  seedsEarned: number;
  cardChoices: string[];
  scionChoices: ScionId[];
  relicChoices: string[];
  claimedCard: boolean;
  claimedScion: boolean;
  claimedRelic: boolean;
  rescuedCompanionName?: string;
  rescuedCompanionSprite?: string;
}

export interface RunState {
  id: string;
  mode: GameMode;
  seasonId: SeasonId;
  seasonName: string;
  leaderId: string;
  allyPouchId: string | null;
  nodes: TrailNode[];
  currentNodeId: string | null;
  completedNodeIds: string[];
  animals: RunAnimal[];
  deck: DeckCard[];
  scionInventory: ScionId[];
  relicIds: string[];
  seeds: number;
  battlesWon: number;
  enemiesDefeated: number;
  heirloomsHarvested: number;
  companionsRescued: number;
  activeLunchboxLabel: string | null;
  pendingReward: RewardState | null;
  pendingMarket: MarketItem[] | null;
  pendingEvent: { event: WildEventDef; resolvedText: string | null } | null;
  pendingBenchUsed: boolean;
  status: 'map' | 'battle' | 'reward' | 'market' | 'graft_bench' | 'event' | 'victory' | 'defeat';
}

export type WindowsillSeedId = 'salad_mix' | 'golden_spud' | 'pepper_pouch' | 'clover_bundle';

export interface WindowsillPot {
  seedId: WindowsillSeedId;
  name: string;
  sprite: string;
  growth: number;
  maxGrowth: number;
  perkLabel: string;
  perkDesc: string;
}

export interface LunchboxPerk {
  id: WindowsillSeedId;
  name: string;
  desc: string;
  bonusMaxHp?: number;
  bonusSeeds?: number;
  starterScionId?: ScionId;
  extraCardDefId?: string;
}

export interface SanctuaryMeta {
  heirloomSeeds: number;
  runsPlayed: number;
  runsWon: number;
  battlesWonTotal: number;
  heirloomsHarvestedTotal: number;
  companionsRescuedTotal: number;
  unlockedLeaderIds: string[];
  rescuedAnimalIds: string[];
  windowsill: [WindowsillPot | null, WindowsillPot | null, WindowsillPot | null];
  packedLunchbox: LunchboxPerk | null;
  discoveredCardIds: string[];
  discoveredScionIds: string[];
  discoveredRelicIds: string[];
}
