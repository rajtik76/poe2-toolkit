/**
 * Renders GGG's numeric `(stat_id, value)` pairs into text using `stat_descriptions.csd` (plain UTF-16 text despite
 * the extension), shared by passive nodes, item mods and gem stats.
 *
 * File format, one block per description:
 * ```
 *   description
 *   \t<N> <stat_id_1> ... <stat_id_N>
 *   \t<lineCount>
 *   \t\t<cond_1> ... <cond_N> "text with {0} {1}" [handler index]...
 *   \tlang "French"          <- other languages follow; English is read here
 * ```
 * Every stat id is indexed to the block that renders it; rendering picks the line whose conditions all accept the values.
 */

interface Condition {
  min: number;
  max: number;
  except?: number;
}

interface Variant {
  /** The line as the file writes it, trimmed: what {@link pickStatDescriptions} hands on. */
  source: string;
  conditions: Condition[];
  text: string;
  handlers: string[];
  gemQuality: boolean;
  tableOnly: boolean;
}

interface StatRecord {
  statIds: string[];
  variants: Variant[];
  order: number;
}

/** Opaque handle from {@link buildStatIndex}, consumed by {@link renderBlock}. */
export interface StatIndex {
  byStat: Map<string, StatRecord>;
  /** What the lines show for the values some stats look up, see {@link StatDescriptions.names}. */
  names?: StatValueNames;
}

/**
 * The names a value of a stat stands for, by the lookup its line has (`mages_legacy_index`) and the value: 7 is "Jade" in
 * Mageblood's "Legacy of Jade". As the game writes them, keyword links in them.
 */
export type StatValueNames = Readonly<Record<string, Readonly<Record<number, string>>>>;

export interface RenderOptions {
  /**
   * Values (parallel to `statIds`) that pick a block's line first, 0 too; `selectBy` picks only where no line takes them.
   * How the game words a gem's quality bonus: "+0(0-1) Targets" where the file words 0, "+0(0-1) time" where it words 1
   * alone. A block with lines for the quality bonus (`gem_quality`) is picked among those.
   */
  selectFirst?: number[];
  /** Values (parallel to `statIds`) that pick each block's line and whether it shows, instead of the rendered values. Lets a range renderer give a zero end the line of its other end. */
  selectBy?: number[];
  /**
   * Values of a range's other end (parallel to `statIds`): a line that shows both ends is picked over one that shows
   * these values alone, so both ends read one template. Lets a range renderer keep "(1-2) seconds" where the file words
   * 1 apart ("1 second").
   */
  selectWith?: number[];
  quality?: boolean;
  descriptionOrder?: boolean;
  /**
   * What a line shows for a passive's skill id (the `passive_hash` handler: "Passives in Radius of {} can be Allocated").
   * The file holds the id alone, the game's client fills in the name; without this the id stays.
   */
  passiveName?: (skill: number) => string;
  /**
   * Keep the game's keyword links in the line (`[Hit|Hits]`, `[Totem]`) instead of reducing them to the text they show.
   * A tooltip renderer reads the key to underline the word and open its popup.
   */
  markup?: boolean;
}

export interface RenderedBlock {
  lines: string[];
  lineStatIds: string[][];
  unresolved: string[];
}

function parseCondition(token: string): Condition {
  if (token === '#') {
    return { min: -Infinity, max: Infinity };
  }

  if (token.startsWith('!')) {
    return { min: -Infinity, max: Infinity, except: Number(token.slice(1)) };
  }

  if (token.includes('|')) {
    const [lo, hi] = token.split('|');

    return {
      min: lo === '#' ? -Infinity : Number(lo),
      max: hi === '#' ? Infinity : Number(hi),
    };
  }

  const exact = Number(token);

  return { min: exact, max: exact };
}

const LINE_FLAG = /^[a-z_]+$/;

function parseDescriptionLine(line: string): Variant {
  const trimmed = line.trim();
  const firstQuote = trimmed.indexOf('"');
  const lastQuote = trimmed.lastIndexOf('"');

  const tokens = trimmed.slice(0, firstQuote).trim().split(/\s+/).filter(Boolean);
  const flags = tokens.filter((token) => LINE_FLAG.test(token));
  const conditions = tokens.filter((token) => !LINE_FLAG.test(token)).map(parseCondition);
  const text = trimmed.slice(firstQuote + 1, lastQuote);
  const handlers = trimmed.slice(lastQuote + 1).trim().split(/\s+/).filter(Boolean);

  return {
    source: trimmed,
    conditions,
    text,
    handlers,
    gemQuality: flags.includes('gem_quality'),
    tableOnly: flags.includes('table_only'),
  };
}

/**
 * Per-stat lookup from the decoded text of a `stat_descriptions.csd`. Only the first (English) language block is kept.
 * A stat described by several blocks keeps the last, as PoB resolves it: `skill_stat_descriptions.csd` ends with
 * skill-table blocks that supersede some tooltip blocks (e.g. `projectile_speed_+%`), so gem tooltips read through
 * each skill's own statset file, which describes those stats again.
 */
export function buildStatIndex(csd: string): StatIndex {
  // Drop a leading UTF-16 byte-order mark if the decoder left one in.
  const text = csd.charCodeAt(0) === 0xfeff ? csd.slice(1) : csd;
  const lines = text.split(/\r\n|\n/);
  const byStat = new Map<string, StatRecord>();
  let order = 0;

  let i = 0;

  while (i < lines.length) {
    const marker = lines[i]!.trim();
    // `no_description <stat>` hides a stat: an empty block that supersedes any earlier one.
    const hidden = marker.match(/^no_description\s+(\S+)$/)?.[1];

    if (hidden) {
      byStat.set(hidden, { statIds: [hidden], variants: [], order });
      order += 1;
      i += 1;
      continue;
    }

    if (marker !== 'description') {
      i += 1;
      continue;
    }

    i += 1;

    if (i >= lines.length) {
      throw new Error(`malformed stat_descriptions.csd: "description" at line ${i - 1} has no header line`);
    }

    const header = lines[i]!.trim().split(/\s+/);
    const statCount = Number(header[0]);

    if (!Number.isInteger(statCount) || statCount < 0 || header.length < 1 + statCount) {
      throw new Error(`malformed stat_descriptions.csd: bad stat-count header "${lines[i]}" at line ${i}`);
    }

    const statIds = header.slice(1, 1 + statCount);
    i += 1;

    if (i >= lines.length) {
      throw new Error(`malformed stat_descriptions.csd: header at line ${i - 1} has no line-count line`);
    }

    const lineCount = Number(lines[i]!.trim());

    if (!Number.isInteger(lineCount) || lineCount < 0) {
      throw new Error(`malformed stat_descriptions.csd: bad line count "${lines[i]}" at line ${i}`);
    }

    i += 1;

    const variants: Variant[] = [];

    for (let k = 0; k < lineCount && i < lines.length; k += 1, i += 1) {
      variants.push(parseDescriptionLine(lines[i]!));
    }

    for (const id of statIds) {
      byStat.set(id, { statIds, variants, order });
    }

    order += 1;
  }

  return { byStat };
}

/** printf terms: `d` integer, `g` shortest decimal, `.2f` exactly two decimals. */
type ValueFormat = 'd' | 'g' | '.2f';

interface DisplayValue {
  value: number;
  format: ValueFormat;
  /** Shown in place of the number. */
  text?: string;
}

/** The handler of a passive's skill id, which {@link RenderOptions.passiveName} names. */
const PASSIVE_HANDLER = 'passive_hash';

/**
 * How a line writes a raw value: divided by `divisor` (100 for a leech held in hundredths, 60 for a regeneration held per
 * minute, -1 for a "reduced" line of a negative value). {@link inUnit} applies it.
 */
export interface ValueUnit {
  divisor: number;
  /** The decimals it is rounded to; without it the line writes the whole fraction, to six digits. */
  decimals?: number;
  /** Only there with `decimals`: to the nearest, a half up, or down. */
  rounding?: 'nearest' | 'down';
}

interface ValueHandler {
  /** What it does as a unit; none for one that is no division ("100 more than", "one in"). */
  unit?: ValueUnit;
  apply: (value: number) => number;
  /** Of every value, or of the one given: see {@link ifRequired}. */
  format?: ValueFormat | ((value: number) => ValueFormat);
}

/**
 * A number to a fixed count of decimals as the game writes a cost and a time: a 32-bit float, an exact half to the even
 * digit. A cost of 24.85 is "24.9" (as a float a little more) and 30.05 is "30.0" (a little less); 25.75 is "25.8" and
 * 29.25 is "29.2" (exact halves), a cast time of 0.125 is "0.12". Seen in the game (1.0.1.2.2); not known for the numbers
 * of stat lines, which keep their own rounding.
 */
export function gameDecimals(value: number, places: number): string {
  const factor = 10 ** places;
  // A 32-bit float times 100 has no rounding error in the 64 bits here: a half is a half.
  const scaled = Math.fround(value) * factor;
  const below = Math.floor(scaled);
  const half = scaled - below === 0.5;

  return ((half ? below + (below % 2 === 0 ? 0 : 1) : Math.round(scaled)) / factor).toFixed(places);
}

function roundTo(value: number, decimals = 0): number {
  const factor = 10 ** decimals;

  return Math.floor(value * factor + 0.5) / factor;
}

function floorTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;

  return Math.floor(value * factor + 0.0001) / factor;
}

const divideBy = (divisor: number): ValueHandler => ({ unit: { divisor }, apply: (v) => v / divisor, format: 'g' });
const divideRounded = (divisor: number, decimals: number): ValueHandler => ({
  unit: { divisor, decimals, rounding: 'nearest' },
  apply: (v) => roundTo(v / divisor, decimals),
  format: 'g',
});
/**
 * A handler named `..._2dp_if_required`: two decimals are written where the exact value needs as many or more, a zero too,
 * else only those it needs. 4200 ms is "4.2" in the game and one of 4195 to 4204 beside it "4.20", on two Hateforges
 * (1.0.1.2.3).
 */
function ifRequired(handler: ValueHandler, exact: (value: number) => number): ValueHandler {
  const fits = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

  return { ...handler, format: (value) => (fits(exact(value)) ? 'g' : '.2f') };
}

const divideIfRequired = (divisor: number): ValueHandler => ifRequired(divideRounded(divisor, 2), (v) => v / divisor);
const divideToInteger = (divisor: number): ValueHandler => ({ unit: { divisor, decimals: 0, rounding: 'nearest' }, apply: (v) => roundTo(v / divisor) });

/**
 * GGG's numeric value handlers by name. `_Ndp` rounds to N decimals, otherwise a division keeps its full fraction.
 * A handler that doesn't set `format` keeps the current one. Non-numeric and unknown handlers leave the value untouched
 * ({@link unknownHandlers} names the unknown). `StatDescriptionFunctions` lists a dozen more that no file of the game uses
 * (`mod_100`, `divide_by_ten_thousand_0dp`): left out, as nothing shows what they should give.
 */
const VALUE_HANDLERS: Record<string, ValueHandler> = {
  negate: { unit: { divisor: -1 }, apply: (v) => -v },
  negate_and_double: { unit: { divisor: -0.5 }, apply: (v) => -2 * v },
  invert_chance: { apply: (v) => 100 - v },
  double: { unit: { divisor: 0.5 }, apply: (v) => v * 2 },
  times_one_point_five: { apply: (v) => v * 1.5 },
  multiply_by_four: { apply: (v) => v * 4 },
  multiply_by_four_and_negate: { apply: (v) => -v * 4 },
  multiply_by_ten: { apply: (v) => v * 10 },
  times_twenty: { apply: (v) => v * 20 },
  multiply_by_one_hundred: { apply: (v) => v * 100 },
  plus_two_hundred: { apply: (v) => v + 200 },
  add_one: { apply: (v) => v + 1 },
  subtract_one: { apply: (v) => v - 1 },
  '30%_of_value': { apply: (v) => v * 0.3 },
  '60%_of_value': { apply: (v) => v * 0.6 },
  multiplicative_damage_modifier: { apply: (v) => 100 + v },
  multiplicative_permyriad_damage_modifier: { apply: (v) => 100 + v / 100, format: 'g' },
  one_hundred_divide_by_value: { apply: (v) => roundTo(100 / v, 2), format: 'g' },
  divide_by_two_0dp: divideToInteger(2),
  divide_by_three: divideBy(3),
  divide_by_four: divideBy(4),
  divide_by_five: divideBy(5),
  divide_by_six: divideBy(6),
  divide_by_ten_0dp: divideToInteger(10),
  divide_by_ten_1dp: divideRounded(10, 1),
  // A whole number of tenths is exact.
  divide_by_ten_1dp_if_required: divideRounded(10, 1),
  divide_by_twelve: divideBy(12),
  divide_by_fifteen_0dp: divideToInteger(15),
  divide_by_twenty: divideBy(20),
  divide_by_twenty_then_double_0dp: { apply: (v) => roundTo(v / 20) * 2 },
  divide_by_fifty: divideBy(50),
  divide_by_one_hundred: divideBy(100),
  divide_by_one_hundred_0dp: divideRounded(100, 0),
  divide_by_one_hundred_1dp: divideRounded(100, 1),
  divide_by_one_hundred_2dp: divideRounded(100, 2),
  divide_by_one_hundred_2dp_if_required: divideIfRequired(100),
  divide_by_one_hundred_and_negate: { unit: { divisor: -100 }, apply: (v) => -v / 100, format: 'g' },
  divide_by_one_thousand: divideBy(1000),
  divide_by_ten_thousand_1dp: divideRounded(10000, 1),
  // Stored per minute, described per second. The undecorated variant rounds down.
  per_minute_to_per_second: { unit: { divisor: 60, decimals: 1, rounding: 'down' }, apply: (v) => floorTo(v / 60, 1), format: 'g' },
  per_minute_to_per_second_0dp: divideToInteger(60),
  per_minute_to_per_second_1dp: divideRounded(60, 1),
  per_minute_to_per_second_2dp: divideRounded(60, 2),
  per_minute_to_per_second_2dp_if_required: divideIfRequired(60),
  milliseconds_to_seconds: divideBy(1000),
  milliseconds_to_seconds_halved: divideBy(2000),
  milliseconds_to_seconds_0dp: divideToInteger(1000),
  milliseconds_to_seconds_1dp: divideRounded(1000, 1),
  milliseconds_to_seconds_2dp: divideRounded(1000, 2),
  milliseconds_to_seconds_2dp_if_required: divideIfRequired(1000),
  deciseconds_to_seconds: { apply: (v) => v / 10, format: '.2f' },
  // A turn rate as the seconds one full turn takes, 360 / degrees per second (PyPoE's TQNumberFormat: multiplier 360,
  // exponent -1): Blade Vortex's 540 is "orbit you every 0.67 seconds". Neither Path of Building nor poe2db converts it.
  degrees_per_second_to_degrees_2dp_if_required: ifRequired({ apply: (v) => (v ? roundTo(360 / v, 2) : 0) }, (v) => (v ? 360 / v : 0)),
};

/** The names after a line that count nothing: the marks of the line itself. */
const LINE_MARKS: ReadonlySet<string> = new Set(['canonical_line', 'canonical_stat']);

/**
 * The lookups the client fills with a text (a passive's, a monster mod's, a skill's name), which leave the number in the
 * line where nothing gives the name ({@link StatDescriptions.names}, {@link RenderOptions.passiveName}).
 */
const LOOKUP_HANDLERS: ReadonlySet<string> = new Set([
  'affliction_reward_type', 'conquerors_reforge_currency_hash_index', 'display_indexable_support', 'greater_affinity',
  'headhunter_indexable_monster_mod_name', 'lesser_affinity', 'mages_legacy_index', 'medium_affinity', 'mod_value_to_item_class',
  'passive_hash', 'passive_keystone_index', 'soul_entrapment_soul_name', 'specific_skill', 'tempest_mod_text',
  'tree_expansion_jewel_passive', 'ultimatum_wager_type_hash',
]);

/**
 * The handlers the lines of an index name that the renderer does not know, each once, sorted: neither a value handler nor
 * one of the known names that count nothing. The renderer leaves their values as they are, so a number a new handler of
 * the game's converts would show raw. Empty for every description file of 1.0.0.5.3.
 */
export function unknownHandlers(index: StatIndex): string[] {
  const unknown = new Set<string>();

  for (const { variants } of index.byStat.values()) {
    for (const { handlers } of variants) {
      // A name is a word, what follows it the place of its value.
      handlers.filter((token) => !/^\d+$/.test(token) && !Object.hasOwn(VALUE_HANDLERS, token) && !LINE_MARKS.has(token) && !LOOKUP_HANDLERS.has(token)).forEach((name) => unknown.add(name));
    }
  }

  return [...unknown].sort();
}

/**
 * The unit a line's handlers write its value `at` in: `undefined` where none changes it, `null` where they do what no unit
 * says.
 */
function unitOf(handlers: readonly string[], at: number): ValueUnit | null | undefined {
  // Each handler is followed by the place of its value; the marker `canonical_line`, by none, is no value handler.
  return handlers
    .filter((name, h) => Object.hasOwn(VALUE_HANDLERS, name) && Number(handlers[h + 1]) - 1 === at)
    .reduce<ValueUnit | null | undefined>((before, name) => {
      const { unit } = VALUE_HANDLERS[name]!;

      if (before === undefined) {
        return unit ?? null;
      }

      // One after another is one division as long as nothing was rounded between them.
      return before === null || unit === undefined || before.decimals !== undefined ? null : { ...unit, divisor: before.divisor * unit.divisor };
    }, undefined);
}

/** A raw value as a line writes it in its unit ({@link shownUnits}, mod-extractor's `ModRoll.unit`): 711 in hundredths is 7.11. */
export function inUnit({ divisor, decimals, rounding }: ValueUnit, value: number): number {
  const divided = value / divisor;
  const written = decimals === undefined ? Number(divided.toPrecision(6)) : rounding === 'down' ? floorTo(divided, decimals) : roundTo(divided, decimals);

  // Never -0.
  return written + 0;
}

/** What a line shows in place of a value its handler looks up, `undefined` for the value itself. `stat` as the file names it. */
type NameOf = (handler: string, value: number, stat: string) => string | undefined;

const chainOf = (index: StatIndex | StatIndex[]): StatIndex[] => (Array.isArray(index) ? index : [index]);

/** The names a lookup gives, by value: those of the first index that has them. */
function lookupOf(index: StatIndex | StatIndex[], handler: string): Readonly<Record<number, string>> | undefined {
  return chainOf(index).find(({ names }) => names !== undefined && Object.hasOwn(names, handler))?.names![handler];
}

/** The passives alone, by {@link RenderOptions.passiveName}. */
const passiveNaming = ({ passiveName }: Pick<RenderOptions, 'passiveName'>): NameOf => (handler, value) => (handler === PASSIVE_HANDLER ? passiveName?.(value) : undefined);

/** The passives and what the index has names for. */
function naming(index: StatIndex | StatIndex[], options: Pick<RenderOptions, 'passiveName'>): NameOf {
  const passive = passiveNaming(options);

  return (handler, value, stat) => passive(handler, value, stat) ?? lookupOf(index, handler)?.[value];
}

/** Runs a line's handlers in order. They come as `name argument` pairs, except the bare marker `canonical_line`. */
function applyHandlers(values: number[], handlers: string[], naming?: { statIds: readonly string[]; nameOf: NameOf }): DisplayValue[] {
  const out = values.map((value): DisplayValue => ({ value, format: 'd' }));

  let h = 0;

  while (h < handlers.length) {
    const name = handlers[h]!;

    if (name === 'canonical_line') {
      h += 1;
      continue;
    }

    const handler = VALUE_HANDLERS[name];
    const index = Number(handlers[h + 1]) - 1;

    h += 2;

    if (!(index >= 0 && index < out.length)) {
      continue;
    }

    const current = out[index]!;

    const text = naming?.nameOf(name, current.value, naming.statIds[index]!);

    if (text !== undefined) {
      out[index] = { ...current, text };
      continue;
    }

    if (!handler) {
      continue;
    }

    const { format = current.format } = handler;

    out[index] = { value: handler.apply(current.value), format: typeof format === 'function' ? format(current.value) : format };
  }

  return out;
}

function formatValue({ value, format, text }: DisplayValue): string {
  if (text !== undefined) {
    return text;
  }

  if (format === '.2f') {
    return value.toFixed(2);
  }

  return String(format === 'g' ? Number(value.toPrecision(6)) : Math.round(value));
}

/**
 * Variant whose per-stat conditions all accept the values, or `null`: a value with no line is not displayed (`1|#`
 * and `#|-1` leave 0 out on purpose). `gem_quality` lines count only for a gem's quality bonus, `table_only` never (PoB drops them).
 */
function selectVariant(variants: Variant[], rawValues: number[], options: RenderOptions, otherEnd?: number[]): Variant | null {
  const accepts = (variant: Variant, values: number[]): boolean =>
    !variant.tableOnly &&
    (!variant.gemQuality || options.quality === true) &&
    variant.conditions.every((cond, i) => {
      const value = values[i] ?? 0;

      return value >= cond.min && value <= cond.max && value !== cond.except;
    });
  const own = variants.find((variant) => accepts(variant, rawValues)) ?? null;

  if (!otherEnd) {
    return own;
  }

  // A line with text that shows the other end of the range too, so both ends merge into one line.
  const shared = variants.find((variant) => variant.text !== '' && accepts(variant, rawValues) && accepts(variant, otherEnd));

  if (shared) {
    return shared;
  }

  // A line the file keeps for one value alone ("Has 1 Charm Slot" beside "2|#"): the other end's general line words the
  // range. Where every value has a line of its own (a lure's name, a ring's size), no line words a range: each end its own.
  const forOne = (variant: Variant): boolean => variant.conditions.length > 0 && variant.conditions.every((cond) => cond.min === cond.max);
  const others = own !== null && forOne(own)
    ? variants.find((variant) => variant.text !== '' && !forOne(variant) && accepts(variant, otherEnd))
    : undefined;

  return others ?? own;
}

/** Fills `{0}`, `{0:+d}`, `{0:d}` and the bare `{}` (implicit next index). */
/** A value's place in a template: `{0}`, `{0:+d}`, or the bare `{}` that takes the next index. */
const PLACEHOLDER = /\{(\d*)(?::([^}]+))?\}/g;

function fillTemplate(text: string, values: DisplayValue[]): string {
  let implicitIndex = 0;

  return text.replace(PLACEHOLDER, (_, index: string, format: string | undefined) => {
    const value = values[index === '' ? implicitIndex++ : Number(index)];

    if (value == null) {
      return '';
    }

    const printed = formatValue(value);

    return format === '+d' && !printed.startsWith('-') ? `+${printed}` : printed;
  });
}

function stripBbcode(text: string): string {
  return text.replace(/\[([^\]]+)\]/g, (_, inner: string) => {
    const pipe = inner.lastIndexOf('|');

    return pipe === -1 ? inner : inner.slice(pipe + 1);
  });
}

function keepOrStrip(text: string, markup: boolean | undefined): string {
  return markup ? text : stripBbcode(text);
}

export function csdInclude(csd: string): string | null {
  return csd.match(/^\uFEFF?\s*include "([^"]+)"/m)?.[1] ?? null;
}

function findRecord(index: StatIndex, statId: string): StatRecord | undefined {
  // Some stats are keyed with a "base_" prefix in the description file (curse_duration_+% -> base_curse_duration_+%).
  return index.byStat.get(statId) ?? index.byStat.get(`base_${statId}`);
}

/**
 * The block of a chain that describes a stat, and how far down the chain it is. A block one of whose stats a more specific
 * index hides (`no_description`) shows no line, whichever of its stats leads to it: Gas Arrow's explosion hides its radius,
 * and the flag stat described with it does not bring the line back.
 */
function resolveRecord(chain: readonly StatIndex[], statId: string): { record: StatRecord; depth: number } | null {
  const depth = chain.findIndex((scope) => findRecord(scope, statId));

  if (depth === -1) {
    return null;
  }

  const record = findRecord(chain[depth]!, statId)!;
  const hidden = record.statIds.some((id) => chain.slice(0, depth).some((scope) => findRecord(scope, id)?.variants.length === 0));

  return { record: hidden ? { ...record, variants: [] } : record, depth };
}

/**
 * The stats the block describing `statId` renders together, as {@link renderBlock} finds it (the most specific index of a
 * chain first), in the block's order and as the file names them (a stat may carry a `base_` prefix there). Empty when
 * no index describes it. Lets a caller render one stat with the others its line needs: a gem's quality bonus with the
 * skill's own values ("Gains a Stage every 0.73 seconds, up to a maximum of 1 Stages").
 */
export function blockStats(index: StatIndex | StatIndex[], statId: string): string[] {
  const chain = Array.isArray(index) ? index : [index];

  for (const scope of chain) {
    const record = findRecord(scope, statId);

    if (record) {
      return [...record.statIds];
    }
  }

  return [];
}

/**
 * Whether a line writes the stat's value as a passive (`passive_hash`): the value is a passive's skill id, which
 * {@link RenderOptions.passiveName} names. False for a stat the index does not describe.
 */
export function isPassiveStat(index: StatIndex, statId: string): boolean {
  return lookupsOf(index, statId).includes(PASSIVE_HANDLER);
}

/**
 * Whether a line writes a name in place of the stat's value (Mageblood's legacy, a skill, a passive): the value is the
 * number of something, no amount. {@link statValueNames} has the names, where the index has them. False for a stat the
 * index does not describe.
 */
export function isNamedStat(index: StatIndex, statId: string): boolean {
  return lookupsOf(index, statId).length > 0;
}

/** The handlers that look a value up, of the lines that write the stat's. */
function lookupsOf(index: StatIndex | StatIndex[], statId: string): string[] {
  const record = resolveRecord(chainOf(index), statId)?.record;

  return record?.variants.flatMap(({ handlers }) => handlers.filter((name, at) => {
    const named = LOOKUP_HANDLERS.has(name) ? record.statIds[Number(handlers[at + 1]) - 1] : undefined;

    return named !== undefined && (named === statId || named === `base_${statId}`);
  })) ?? [];
}

/**
 * The names the values of a stat stand for, by value ({@link StatDescriptions.names}): a line shows the name, not the number.
 * `null` for a stat whose values are amounts, and for one the index has no names of. The way back from a name on an item
 * to the value of its mod.
 */
export function statValueNames(index: StatIndex | StatIndex[], statId: string): Readonly<Record<number, string>> | null {
  return lookupsOf(index, statId).map((handler) => lookupOf(index, handler)).find((names) => names !== undefined) ?? null;
}

/** One description block as plain data: the stats it renders together and its lines, as the file writes them. */
export interface StatDescriptionBlock {
  /** The stats the block renders together, as the file names them (a stat may carry a `base_` prefix there). */
  stats: string[];
  /**
   * Its English lines as the file writes them, trimmed: the value ranges that pick a line, its text and its handlers
   * (`1|# "{0}% increased [Armour|Armour]"`). Empty for a stat the game hides (`no_description`).
   */
  lines: string[];
  /**
   * Its place in the file (an included file's before the more specific one's, as `descriptionOrder` lists them): lines
   * rendered with `descriptionOrder` come in this order, across sets picked apart from the same file too.
   */
  order: number;
}

/**
 * The description blocks a set of stats needs, as JSON: what {@link pickStatDescriptions} gives and
 * {@link statIndexOf} reads back. Lets a browser render those stats at any values without the whole description file.
 */
export interface StatDescriptions {
  /** Each block once, in the order the file has them. */
  blocks: StatDescriptionBlock[];
  /**
   * Each stat to the index in `blocks` of the block that renders it, keyed by the id a caller renders it by (and by the
   * file's `base_` name too where that resolves the same). The file can describe a stat twice; the block it resolves to
   * is the one kept here, not every block that names it.
   */
  stats: Record<string, number>;
  /**
   * The names of the values the lines look up, by the lookup's name in `lines` and the value: `renderBlock` writes them in
   * place of the numbers. The description file has none, they are other tables' (mod-extractor adds them to its
   * `descriptions`). Without them the number stays.
   */
  names?: StatValueNames;
}

/**
 * The blocks that render `statIds`, each resolved as {@link renderBlock} resolves it, as plain data to store or send:
 * {@link statIndexOf} makes an index of them again, and rendering through that index gives the same lines as through
 * `index`. A stat no index describes is left out. A chain comes out as one index: a stat keeps the block it resolves
 * to, and `descriptionOrder` still puts an included file's lines first.
 */
export function pickStatDescriptions(index: StatIndex | StatIndex[], statIds: Iterable<string>): StatDescriptions {
  const chain = Array.isArray(index) ? index : [index];
  // The block a stat resolves to, as renderBlock resolves it: the first scope that describes it, by the id or "base_" id.
  const resolve = (statId: string): { record: StatRecord; depth: number; at: string } | null => {
    const found = resolveRecord(chain, statId);

    // By depth and order: the index holds a copy of a block under each stat it renders, so identity does not tell them apart.
    return found && { ...found, at: `${found.depth}:${found.record.order}` };
  };
  const picked = new Map<string, { record: StatRecord; depth: number }>();
  const blockOf = new Map<string, string>();
  const add = (statId: string, resolved: NonNullable<ReturnType<typeof resolve>>): void => {
    picked.set(resolved.at, resolved);
    blockOf.set(statId, resolved.at);
  };

  for (const statId of statIds) {
    const resolved = resolve(statId);

    if (!resolved) {
      continue;
    }

    add(statId, resolved);

    // The block's other stats, under the ids a caller passes, where the whole chain leads them to this block too: the
    // block renders their values with the one asked for.
    for (const member of resolved.record.statIds) {
      for (const id of new Set([member, member.replace(/^base_/, '')])) {
        const own = blockOf.has(id) ? null : resolve(id);

        if (own?.at === resolved.at) {
          add(id, own);
        }
      }
    }
  }

  const ordered = [...picked.entries()].sort(([, a], [, b]) => a.depth - b.depth || a.record.order - b.record.order);
  const indexAt = new Map(ordered.map(([at], blockIndex) => [at, blockIndex]));
  const stats: Record<string, number> = {};

  for (const [statId, at] of blockOf) {
    stats[statId] = indexAt.get(at)!;
  }

  const handlers = new Set(ordered.flatMap(([, { record }]) => record.variants.flatMap((variant) => variant.handlers)));
  const names = Object.fromEntries([...LOOKUP_HANDLERS].flatMap((handler) => {
    const known = handlers.has(handler) ? lookupOf(chain, handler) : undefined;

    return known === undefined ? [] : [[handler, known]];
  }));

  return {
    ...(Object.keys(names).length > 0 && { names }),
    blocks: ordered.map(([, { record, depth }]) => ({
      stats: [...record.statIds],
      lines: record.variants.map((variant) => variant.source),
      // The order alone within a file; a file further down the chain (an included one) before every block of the one
      // before it, as renderBlock's descriptionOrder lists them.
      order: record.order - depth * CHAIN_STRIDE,
    })),
    stats,
  };
}

/** Wider than any description file's count of blocks: the blocks of an included file of a chain come before it. */
const CHAIN_STRIDE = 1_000_000;

/** One index per set: parsing every line again on each call would cost a tooltip that is built on every change. */
const indexes = new WeakMap<StatDescriptions, StatIndex>();

/**
 * An index of the blocks {@link pickStatDescriptions} picked, for {@link renderBlock} and {@link renderRange}. Given
 * several sets picked from the same file (a mod extractor's and a rune extractor's), one index of them all: a stat
 * renders through the first set that has it, and the lines keep the file's order across the sets. The index of a set is
 * kept for the next call with the same set; treat it as read-only.
 *
 * @throws when `descriptions.stats` points at a block that is not there.
 */
export function statIndexOf(descriptions: StatDescriptions | readonly StatDescriptions[]): StatIndex {
  if (!Array.isArray(descriptions)) {
    return indexOfSet(descriptions as StatDescriptions);
  }

  const byStat = new Map<string, StatRecord>();
  const names = Object.assign({}, ...(descriptions as readonly StatDescriptions[]).map((set) => set.names).reverse()) as StatValueNames;

  for (const set of descriptions as readonly StatDescriptions[]) {
    for (const [statId, record] of indexOfSet(set).byStat) {
      if (!byStat.has(statId)) {
        byStat.set(statId, record);
      }
    }
  }

  return { byStat, names };
}

function indexOfSet(descriptions: StatDescriptions): StatIndex {
  const known = indexes.get(descriptions);

  if (known) {
    return known;
  }

  const records = descriptions.blocks.map(
    (block): StatRecord => ({ statIds: [...block.stats], variants: block.lines.map(parseDescriptionLine), order: block.order }),
  );
  const byStat = new Map<string, StatRecord>();

  for (const [statId, blockIndex] of Object.entries(descriptions.stats)) {
    const record = records[blockIndex];

    if (!record) {
      throw new Error(`stat descriptions: "${statId}" points at block ${blockIndex}, which is not there`);
    }

    byStat.set(statId, record);
  }

  const index = { byStat, ...(descriptions.names && { names: descriptions.names }) };

  indexes.set(descriptions, index);

  return index;
}

/**
 * Renders a full stat block. A block may render several stats together (e.g. min/max added damage): its placeholders
 * come from whichever of them it provides (others 0) and all are marked consumed. No line when all values are zero or
 * no variant accepts them.
 *
 * Given a chain of indexes (a file followed by its includes, see {@link csdInclude}), each stat resolves in the first
 * index describing it, as in PoB. With `descriptionOrder`, lines from included files come first.
 *
 * @param index - A {@link StatIndex} from {@link buildStatIndex}, or a chain of them, most specific first.
 * @param statIds - Stat ids to render.
 * @param vals - Raw stat values, parallel to `statIds`.
 * @param options - See {@link RenderOptions}.
 */
export function renderBlock(
  index: StatIndex | StatIndex[],
  statIds: string[],
  vals: number[],
  options: RenderOptions = {},
): RenderedBlock {
  return drawBlock(index, statIds, vals, options, naming(index, options));
}

/** {@link renderBlock}, the values looked up shown as `nameOf` says. */
function drawBlock(index: StatIndex | StatIndex[], statIds: string[], vals: number[], options: RenderOptions, nameOf: NameOf): RenderedBlock {
  const rendered: { line: string; stats: string[]; depth: number; order: number }[] = [];
  const unresolved = eachBlock(index, statIds, vals, options, ({ record, variant, rawValues, supplied, depth }) => {
    if (variant?.text) {
      rendered.push({
        // GGG writes a two-line stat with a literal "\n" in the template: the line comes out with a real line break.
        line: keepOrStrip(fillTemplate(variant.text, applyHandlers(rawValues, variant.handlers, { statIds: record.statIds, nameOf })), options.markup).replace(
          /\\n/g,
          '\n',
        ),
        stats: supplied,
        depth,
        order: record.order,
      });
    }
  });

  if (options.descriptionOrder) {
    rendered.sort((a, b) => b.depth - a.depth || a.order - b.order);
  }

  return {
    lines: rendered.map((entry) => entry.line),
    lineStatIds: rendered.map((entry) => entry.stats),
    unresolved,
  };
}

/** A block of the description file as {@link eachBlock} meets it: the line the values pick and the values it reads. */
interface BlockVisit {
  record: StatRecord;
  /** The line the values pick, or `null` for none: the values are not shown. */
  variant: Variant | null;
  /** The raw values of the block's stats, in the block's order. */
  rawValues: number[];
  /** The block's stats among those given, as given. */
  supplied: string[];
  depth: number;
}

/**
 * Walks the blocks that describe `statIds`, each once, in the order the stats are given: the line each block's values
 * pick, as {@link renderBlock} reads it. Returns the stats no block describes.
 */
function eachBlock(index: StatIndex | StatIndex[], statIds: string[], vals: number[], options: RenderOptions, visit: (block: BlockVisit) => void): string[] {
  const chain = Array.isArray(index) ? index : [index];
  const valueByStat = new Map(statIds.map((id, i) => [id, vals[i]!]));
  const selectByStat = new Map(statIds.map((id, i) => [id, (options.selectBy ?? vals)[i]!]));
  const selectFirst = options.selectFirst;
  const firstByStat = selectFirst ? new Map(statIds.map((id, i) => [id, selectFirst[i]!])) : null;
  const selectWith = options.selectWith;
  const otherEndByStat = selectWith ? new Map(statIds.map((id, i) => [id, selectWith[i]!])) : null;
  const consumed = new Set<string>();
  const unresolved: string[] = [];

  for (const statId of statIds) {
    if (consumed.has(statId)) {
      continue;
    }

    const found = resolveRecord(chain, statId);

    if (!found) {
      unresolved.push(statId);
      continue;
    }

    const { record, depth } = found;
    const supplied = record.statIds.flatMap((id) => {
      const stripped = id.replace(/^base_/, '');

      return valueByStat.has(id) ? [id] : valueByStat.has(stripped) ? [stripped] : [];
    });

    // The block's stat ids may carry a "base_" prefix the source stat lacks: fall back to the stripped id.
    const lookup = (values: Map<string, number>, id: string): number =>
      values.get(id) ?? values.get(id.replace(/^base_/, '')) ?? 0;
    const rawValues = record.statIds.map((id) => lookup(valueByStat, id));
    const selectValues = record.statIds.map((id) => lookup(selectByStat, id));
    const otherEnd = otherEndByStat ? record.statIds.map((id) => lookup(otherEndByStat, id)) : undefined;
    const forQuality = record.variants.filter((line) => line.gemQuality);
    const own = firstByStat ? selectVariant(forQuality.length > 0 ? forQuality : record.variants, record.statIds.map((id) => lookup(firstByStat, id)), options) : null;
    const variant = own ?? (selectValues.some((value) => value !== 0) ? selectVariant(record.variants, selectValues, options, otherEnd) : null);

    visit({ record, variant, rawValues, supplied, depth });

    for (const id of supplied) {
      consumed.add(id);
    }
  }

  return unresolved;
}

/**
 * Each stat's value as its line shows it, its handlers applied (`per_minute_to_per_second`, `divide_by_one_hundred`,
 * `negate`), parallel to `statIds`; `null` for a stat no line shows (no block describes it, or its values pick no
 * line). What a tooltip prints, as numbers: the way back from a shown number to the raw value searches a roll's range
 * for the value this shows as that number (mod-core's `rawModValues`).
 */
export function shownValues(index: StatIndex | StatIndex[], statIds: string[], vals: number[], options: Omit<RenderOptions, 'selectWith'> = {}): (number | null)[] {
  return shownWith(index, statIds, vals, options);
}

/**
 * {@link shownValues} with every option, `selectWith` too: one end of a range as {@link renderRange} picks its lines.
 * `printedOnly` leaves out a stat whose line prints no number for it ("Instant Recovery", "25% chance to inflict
 * Bleeding" with the 25 written in the text).
 */
function shownWith(
  index: StatIndex | StatIndex[],
  statIds: string[],
  vals: number[],
  options: RenderOptions,
  { printedOnly = false, lines }: ShownLines = {},
): (number | null)[] {
  const shown = new Map<string, number>();

  eachBlock(index, statIds, vals, options, ({ record, variant: own, rawValues }) => {
    const variant = lines?.pick(record, own) ?? own;

    if (variant?.text) {
      const values = applyHandlers(rawValues, variant.handlers);
      const printed = printedOnly ? printedIndexes(variant.text) : null;

      record.statIds.forEach((id, i) => {
        if (printed !== null && !printed.has(i)) {
          return;
        }

        // As printed: a fraction under the integer format reads rounded, as the line shows it ("8" for 7.5).
        const value = Number(formatValue(values[i]!));

        shown.set(id, value);
        shown.set(id.replace(/^base_/, ''), value);
      });
    }
  });

  return statIds.map((id) => shown.get(id) ?? null);
}

/**
 * The unit each stat's line writes its value in, over the range of a roll, parallel to `statIds`: `undefined` where the
 * line writes the raw value or no number for it, `null` where it writes one by a rule that is no unit ("one in"). Read
 * from the line {@link shownRange} reads both ends through: the high end's.
 */
export function shownUnits(index: StatIndex | StatIndex[], statIds: string[], mins: number[], maxs: number[]): (ValueUnit | null | undefined)[] {
  const units = new Map<string, ValueUnit | null | undefined>();

  eachBlock(index, statIds, maxs, rangeEnds(mins, maxs, true, {}).high, ({ record, variant }) => {
    if (variant?.text) {
      const printed = printedIndexes(variant.text);

      record.statIds.forEach((id, i) => {
        const unit = printed.has(i) ? unitOf(variant.handlers, i) : undefined;

        units.set(id, unit);
        units.set(id.replace(/^base_/, ''), unit);
      });
    }
  });

  return statIds.map((id) => units.get(id));
}

/** How {@link shownWith} reads the lines of a range's end. */
interface ShownLines {
  /** Leave out a stat whose line prints no number for it. */
  printedOnly?: boolean;
  /** The line each block reads in place of the one its values pick. */
  lines?: { pick: (record: StatRecord, own: Variant | null) => Variant | null };
}

/** The indexes of the values a template prints, as {@link fillTemplate} reads its placeholders. */
function printedIndexes(text: string): Set<number> {
  let implicitIndex = 0;

  return new Set([...text.matchAll(PLACEHOLDER)].map(([, index]) => (index === '' ? implicitIndex++ : Number(index))));
}

/** How {@link renderRange} reads the two ends of a range. */
export interface RangeOptions extends Omit<RenderOptions, 'selectBy' | 'selectWith' | 'selectFirst'> {
  /**
   * Whether a zero end takes the line of the other end. True for a roll, where 0 is a value like any other ("+(0-2)
   * Charm Slots"); false for a skill from one gem level to another, where 0 means the game shows no line at that level
   * (no level limit on a curse, no bonus yet). Default true.
   */
  zeroTakesOtherEnd?: boolean;
  /** Whether each range reads low to high whatever end holds which value (a roll), or first end to second (levels). Default true. */
  ascending?: boolean;
}

/**
 * Merges a line rendered at a range's first end with the same line at its second, showing each number that differs as
 * `(first-second)`, or low to high when `ascending`. Lines whose wording differs (a value-dependent variant, "reduced"
 * at one end and "increased" at the other) cannot share a template, so the second end's line is kept whole.
 */
export function mergeRangeLine(minLine: string, maxLine: string, ascending = true): string {
  // A minus sign only where no digit or bracket stands before it: the hyphen of a template's own "{0}-{1}" is text.
  const number = /(?<![\d)])-?\d+(?:\.\d+)?/g;
  const minSegments = minLine.split(number);
  const maxSegments = maxLine.split(number);
  const minNumbers = minLine.match(number) ?? [];
  const maxNumbers = maxLine.match(number) ?? [];

  if (minSegments.length !== maxSegments.length || minSegments.some((seg, i) => seg !== maxSegments[i])) {
    return maxLine;
  }

  // `split` always yields one more segment than there are numbers, so every segment index below is present.
  let out = minSegments[0]!;

  for (let i = 0; i < minNumbers.length; i += 1) {
    const lo = minNumbers[i]!;
    const hi = maxNumbers[i]!;

    if (lo === hi) {
      out += lo;
    } else {
      out += !ascending || Number(lo) <= Number(hi) ? `(${lo}-${hi})` : `(${hi}-${lo})`;
    }

    out += minSegments[i + 1]!;
  }

  return out;
}

/**
 * The options each end of a range renders with, as {@link renderRange} and {@link shownRange} read it: a zero end picks
 * the line of the other end (unless `zeroTakesOtherEnd` is false), and each end prefers a line that shows the other end
 * too.
 */
function rangeEnds(
  mins: number[],
  maxs: number[],
  zeroTakesOtherEnd: boolean,
  renderOptions: RenderOptions,
): { low: RenderOptions; high: RenderOptions } {
  const pickAt = (end: number, other: number): number => (end !== 0 || !zeroTakesOtherEnd ? end : other);
  const lowSelect = mins.map((min, i) => pickAt(min, maxs[i]!));
  const highSelect = maxs.map((max, i) => pickAt(max, mins[i]!));
  // Each end prefers a line that shows the other end too: "Inherent Rage loss starts (1-2) seconds later", where the file
  // words 1 apart, keeps the range.
  // An end with no line of its own (a 0 the other end does not stand in for) asks nothing of the other end's line.
  const withOther = (own: number[], other: number[]): number[] => other.map((value, i) => (value === 0 ? own[i]! : value));

  return {
    low: { ...renderOptions, selectBy: lowSelect, selectWith: withOther(lowSelect, highSelect) },
    high: { ...renderOptions, selectBy: highSelect, selectWith: withOther(highSelect, lowSelect) },
  };
}

/** A stat's range as its line shows it: see {@link shownRange}. */
export interface ShownRange {
  /** The lower number the line shows, or the first end's with `ascending: false`; `null` where no line shows that end. */
  min: number | null;
  /** The higher number the line shows, or the second end's with `ascending: false`; `null` where no line shows that end. */
  max: number | null;
}

/**
 * Each stat's range as its line shows it, its handlers applied at both ends, parallel to `statIds`: the numbers of
 * {@link renderRange}'s `(low-high)`. Each end picks its line as `renderRange` does, so a zero end shows the other end's
 * line at 0. Low to high when `ascending` (the default), as the line writes the range: a negated "reduced" roll of
 * -10 to -20 shows 10 to 20. Where the ends are worded apart ("reduced" at one, "increased" at the other), `renderRange`
 * keeps the high end's line, and both ends are read through it: -10 to 10 on "10% increased" shows -10 to 10. An end no
 * line shows is `null`, and the other end stays in its place; so is a stat whose line prints no number for it
 * ("Instant Recovery", "25% chance to inflict Bleeding" with the 25 in the text).
 */
export function shownRange(
  index: StatIndex | StatIndex[],
  statIds: string[],
  mins: number[],
  maxs: number[],
  options: RangeOptions = {},
): ShownRange[] {
  const { zeroTakesOtherEnd = true, ascending = true, ...renderOptions } = options;
  const ends = rangeEnds(mins, maxs, zeroTakesOtherEnd, renderOptions);
  const highLines = new Map<StatRecord, Variant | null>();
  const high = shownWith(index, statIds, maxs, ends.high, {
    printedOnly: true,
    lines: {
      pick: (record, own) => {
        highLines.set(record, own);

        return own;
      },
    },
  });
  // Where the two ends are worded apart ("reduced" at one, "increased" at the other), renderRange keeps the high end's
  // line whole: the low end is read through that line too, its sign kept ("-10" to "10% increased").
  const low = shownWith(index, statIds, mins, ends.low, {
    printedOnly: true,
    lines: {
      pick: (record, own) => {
        const other = highLines.get(record);

        return own?.text && other?.text && own.text !== other.text ? other : own;
      },
    },
  });

  return low.map((first, i) => {
    // Both ends are parallel to `statIds`.
    const second = high[i] as number | null;

    return ascending && first !== null && second !== null && second < first ? { min: second, max: first } : { min: first, max: second };
  });
}

/**
 * Renders stats that span a range, one line per block with each changing number as `(low-high)`: a mod's roll, or a
 * skill's stats from one gem level to another. Each end is rendered on its own and the two merged
 * ({@link mergeRangeLine}). For a roll, a zero end has no line of its own (`1|#`, `#|-1` leave 0 out), so it takes the
 * line of the other end: `(0-2)` picks as 2, keeping "+(0-2) Charm Slots" on one template; `zeroTakesOtherEnd: false`
 * turns that off for level ranges. The two ends pair by the stats each line renders, not by position: a line only one
 * end draws stays as that end renders it, in its place among the others. A value looked up has its name
 * where both ends are the same, and stays a number elsewhere, as two names are no range: "Legacy of (1-14)".
 */
export function renderRange(
  index: StatIndex | StatIndex[],
  statIds: string[],
  mins: number[],
  maxs: number[],
  options: RangeOptions = {},
): RenderedBlock {
  const passive = passiveNaming(options);
  const named = naming(index, options);
  // The file may name a stat with a "base_" prefix the one given lacks.
  const isFixed = (stat: string): boolean => {
    const at = statIds.findIndex((id) => id === stat || `base_${id}` === stat);

    return mins[at] === maxs[at];
  };

  return drawRange(index, statIds, mins, maxs, options, (handler, value, stat) => (isFixed(stat) ? named : passive)(handler, value, stat));
}

/** {@link renderRange}, the values looked up shown as `nameOf` says. */
function drawRange(index: StatIndex | StatIndex[], statIds: string[], mins: number[], maxs: number[], options: RangeOptions, nameOf: NameOf): RenderedBlock {
  const { zeroTakesOtherEnd = true, ascending = true, ...renderOptions } = options;
  const ends = rangeEnds(mins, maxs, zeroTakesOtherEnd, renderOptions);
  const low = drawBlock(index, statIds, mins, ends.low, nameOf);
  const high = drawBlock(index, statIds, maxs, ends.high, nameOf);

  const key = (stats: string[]): string => stats.join('\u0000');
  const lowIndex = new Map(low.lineStatIds.map((stats, i) => [key(stats), i]));
  const lines: string[] = [];
  const lineStatIds: string[][] = [];
  let nextLow = 0;
  // Both ends list their lines in the same order (the description files' when asked), so a line only the first end
  // draws goes in before the second end's next line that comes after it there.
  const takeLowUpTo = (end: number): void => {
    // A paired line before end was taken with its high line already, so every line left here is the low end's own.
    for (; nextLow < end; nextLow += 1) {
      lines.push(low.lines[nextLow]!);
      lineStatIds.push(low.lineStatIds[nextLow]!);
    }
  };

  high.lines.forEach((line, i) => {
    const at = lowIndex.get(key(high.lineStatIds[i]!));

    if (at === undefined) {
      lines.push(line);
    } else {
      takeLowUpTo(at);
      nextLow = Math.max(nextLow, at + 1);
      lines.push(mergeRangeLine(low.lines[at]!, line, ascending));
    }

    lineStatIds.push(high.lineStatIds[i]!);
  });
  takeLowUpTo(low.lines.length);

  return { lines, lineStatIds, unresolved: high.unresolved };
}

/** A number of a line, as {@link mergeRangeLine} reads one: a minus sign only where no digit or bracket stands before it. */
const NUMBER = /(?<![\d)])-?\d+(?:\.\d+)?/g;

/** A range of a line {@link renderRange} wrote, `(low-high)`, or a number it left alone. */
const RANGE_OR_NUMBER = /\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(?<![\d)])-?\d+(?:\.\d+)?/g;

/**
 * Merges a line rendered at a mod's rolled values with the same line over its range, as the game's advanced tooltip
 * shows a roll: each number that spans a range as `value(first-second)` ("50(45-54)% increased Spell Damage"), a fixed one
 * as itself. The words are the rolled line's, as the game keeps them where the file words a value apart: "Has 1(1-3)
 * Charm Slot". The numbers pair by their place in the line; where the two lines have not as many, the rolled line is
 * kept whole.
 */
export function mergeRolledLine(valueLine: string, rangeLine: string): string {
  const valueSegments = valueLine.split(NUMBER);
  const values = valueLine.match(NUMBER) ?? [];
  const ranges = [...rangeLine.matchAll(RANGE_OR_NUMBER)];

  if (values.length !== ranges.length) {
    return valueLine;
  }

  // `split` always yields one more segment than there are numbers, so every index below is present.
  return values.reduce((out, value, i) => {
    const [, low, high] = ranges[i]!;

    return `${out}${low === undefined ? value : `${value}(${low}-${high})`}${valueSegments[i + 1]!}`;
  }, valueSegments[0]!);
}

/** Stands for the name of a value looked up, to tell the lines that have one: no text of the game has it. */
const NAMED = '\u0000';

/**
 * Renders a mod at its rolled values with each roll's range beside it, as the game's advanced tooltip (Alt) shows a
 * mod: "50(45-54)% increased Spell Damage", "+3 to Level of all Chaos Spell Skills" for a fixed roll. A range is in the
 * order of the roll's ends, so a roll of -15 to -10 is "12(15-10)% reduced Charm Charges used". Renders the values
 * ({@link renderBlock}) and the range ({@link renderRange}) and merges each line with the range line of the same stats
 * ({@link mergeRolledLine}); a line the range has not stays as the values render it, and so does one with a passive's name.
 * A name of {@link StatDescriptions.names} has "(...)" for its range, as the game writes it: "Grants Lesser Molten Affinity(...)".
 */
export function renderRolled(
  index: StatIndex | StatIndex[],
  statIds: string[],
  values: number[],
  mins: number[],
  maxs: number[],
  options: Omit<RenderOptions, 'selectBy' | 'selectWith' | 'selectFirst'> = {},
): RenderedBlock {
  const nameOf = naming(index, options);
  const rolled = drawBlock(index, statIds, values, options, nameOf);
  // The same lines with a mark in place of each name, in the range too, so that the numbers beside a name still pair.
  const places = drawBlock(index, statIds, values, options, (handler, value, stat) => (nameOf(handler, value, stat) === undefined ? undefined : NAMED)).lines;
  // The ends of a range are no passives, so nothing names them; a line that names one is kept whole, as it rolled.
  const range = drawRange(index, statIds, mins, maxs, { ...options, ascending: false }, (handler) => (lookupOf(index, handler) === undefined ? undefined : NAMED));
  const varies = (stat: string): boolean => mins[statIds.indexOf(stat)] !== maxs[statIds.indexOf(stat)] && statValueNames(index, stat) !== null;
  const key = (stats: string[]): string => stats.join('\u0000');
  const rangeLines = new Map(range.lineStatIds.map((stats, i) => [key(stats), range.lines[i]!]));

  return {
    ...rolled,
    lines: rolled.lines.map((line, i) => {
      const other = rangeLines.get(key(rolled.lineStatIds[i]!));

      if (other === undefined) {
        return line;
      }

      const [before, after] = places[i]!.split(NAMED);

      if (after === undefined) {
        return mergeRolledLine(line, other);
      }

      if (!other.includes(NAMED)) {
        return line;
      }

      // No line of the game's files looks up two values.
      const name = line.slice(before!.length, line.length - after.length);

      return mergeRolledLine(places[i]!, other).replace(NAMED, () => `${name}${rolled.lineStatIds[i]!.some(varies) ? '(...)' : ''}`);
    }),
  };
}

/**
 * The place of the block describing `statId` in its description file, the key `descriptionOrder` sorts lines by (an
 * included file's blocks first): lets a caller put lines it writes itself, a mod's whole range, among rendered ones in
 * the game's order. `null` when the index does not describe the stat.
 */
export function statOrder(index: StatIndex, statId: string): number | null {
  return findRecord(index, statId)?.order ?? null;
}
