/** `@poe2-toolkit/stat-descriptions`: the game's stat description files, parsed, and the lines of stats by them. No DOM, no Node. */

export {
  buildStatIndex,
  gameDecimals,
  unknownHandlers,
  inUnit,
  csdInclude,
  blockStats,
  isPassiveStat,
  statValueNames,
  pickStatDescriptions,
  statIndexOf,
  renderBlock,
  shownValues,
  shownUnits,
  mergeRangeLine,
  shownRange,
  renderRange,
  mergeRolledLine,
  renderRolled,
  statOrder,
} from './statDescriptions.js';
export type {
  StatIndex,
  StatValueNames,
  RenderOptions,
  RenderedBlock,
  ValueUnit,
  StatDescriptionBlock,
  StatDescriptions,
  RangeOptions,
  ShownRange,
} from './statDescriptions.js';
