import type { SeasonConfig, SeasonId } from '../engine/types';

export const SEASON_CONFIGS: Record<SeasonId, SeasonConfig> = {
  spring: {
    id: 'spring',
    name: 'Spring Garden Patch',
    subtitle: 'Sunlit beds & backyard breakout — defend your fresh sprouts from farmhands.',
    daylightHours: 6,
    solarBaseSunlight: 3,
    boardRuleName: 'Morning Dew',
    boardRuleDesc: 'Balanced 6h Daylight Dial. First Seed sown each day enters with +1 bonus Ripeness.',
    bossId: 'scarecrow',
    availableInMvp: true,
    paletteTint: '#68a142',
  },
  summer: {
    id: 'summer',
    name: 'Summer Glasshouse',
    subtitle: 'Long 7h sunlit days — fast ripening, but unwatered plots risk Scorch!',
    daylightHours: 7,
    solarBaseSunlight: 3,
    boardRuleName: 'Glasshouse Heat',
    boardRuleDesc: '7h Daylight Dial. Crops ripen fast, but dry plots Scorch at Dusk if unwatered.',
    bossId: 'tractor',
    availableInMvp: false,
    paletteTint: '#e4ae38',
  },
  autumn: {
    id: 'autumn',
    name: 'Autumn Harvest Feedlot',
    subtitle: 'Brisk 5h days packed with Barn Rescues and bountiful Heirloom yields.',
    daylightHours: 5,
    solarBaseSunlight: 3,
    boardRuleName: 'Golden Harvest',
    boardRuleDesc: '5h Daylight Dial. Heirloom harvests grant +2 bonus Seeds and extra Armor.',
    bossId: 'baler',
    availableInMvp: false,
    paletteTint: '#cf5642',
  },
  winter: {
    id: 'winter',
    name: 'Winter Cold-Storage',
    subtitle: 'Short 4h freezing days — huddle animals to keep soil plots warm against Frost!',
    daylightHours: 4,
    solarBaseSunlight: 3,
    boardRuleName: 'Sanctuary Hearth',
    boardRuleDesc: '4h Daylight Dial. Exposed empty-lane plots Frost over at Dusk unless guarded.',
    bossId: 'harvester',
    availableInMvp: false,
    paletteTint: '#559eb4',
  },
};

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
