import type {
  Gem, GemLevel, GemLevelScaling, GemRangeNumber, GemStatLine, GemStatRange, GemTooltipArt, GrantedSkill, SkillTypes, SupportRule,
} from '@poe2-toolkit/gem-extractor';
import type { CSSProperties } from 'react';
import { StatBlock } from '../inspector/StatBlock';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { Label } from '../ui/Label';
import { GemColorBadge } from './gemColor';
import { GemIcon } from './GemIcon';
import type { SupportableGem } from './gemQuery';

export interface GemCardProps {
  gem: Gem;
  /** The level shown; absent for a gem the data has no levels for. */
  level: number | undefined;
  requirement: GemLevel | undefined;
  /** The level's numbers, stat lines and quality bonus. */
  scaling: GemLevelScaling | undefined;
  /** The stat lines over the gem's natural level range, when it has more than one level. */
  range: GemStatRange | undefined;
  /** The further skills the gem grants. */
  grantedSkills: readonly GrantedSkill[];
  /** The order the game lists the skills in: 0 the main skill, k `grantedSkills[k - 1]`. */
  displayOrder: readonly number[];
  /** The art every gem tooltip is drawn with. */
  tooltipArt: GemTooltipArt;
  artUrl: (reference: string) => string;
  /** Closes the card, back to every listed gem: the same as picking the bundle. */
  onClose: () => void;
  /** For a support, the skill gems it can support (`canSupport`); absent for a skill gem. */
  supportable?: readonly SupportableGem[] | undefined;
}

/** Fields as the data names them, with their values as they are: null stays null. Compact ones share one row. */
function Fields({ label, fields, compact = false, types = false }: { label: string; fields: Record<string, unknown>; compact?: boolean; types?: boolean }) {
  return (
    <div className={['gem-fields', ...(compact ? ['compact'] : []), ...(types ? ['types'] : [])].join(' ')}>
      <Label>{label}</Label>
      <dl>
        {Object.entries(fields).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const lines = (stats: readonly GemStatLine[]) => stats.map((stat) => stat.text);

/** Costs as the game words them, joined; null for none. */
const costTexts = (costs: readonly { text: string }[]): string | null => costs.map((cost) => cost.text).join(', ') || null;

/** A level's numbers as the data names them. */
function numbersOf(scaling: GemLevelScaling): Record<string, unknown> {
  return {
    cost: scaling.cost,
    costs: costTexts(scaling.costs),
    costMultiplier: scaling.costMultiplier,
    reservationMultiplier: scaling.reservationMultiplier,
    castTime: scaling.castTime,
    cooldown: scaling.cooldown,
    storedUses: scaling.storedUses,
    reservation: scaling.reservation,
    attackSpeed: scaling.attackSpeed,
    attackTime: scaling.attackTime,
    addedAttackTime: scaling.addedAttackTime,
    attackDamage: scaling.attackDamage,
    spellCritChance: scaling.spellCritChance,
    attackCritChance: scaling.attackCritChance,
  };
}

/** A number over the range as the data has it: one value where both ends agree, else `from-to`. */
const ends = ({ from, to }: GemRangeNumber): string => (from === to ? String(from) : `${from}-${to}`);

/** The range's numbers as the data names them. */
function rangeNumbersOf(range: GemStatRange): Record<string, unknown> {
  return {
    costs: costTexts(range.costs),
    cooldown: ends(range.cooldown),
    storedUses: ends(range.storedUses),
    reservation: ends(range.reservation),
    attackSpeed: ends(range.attackSpeed),
    attackTime: ends(range.attackTime),
    addedAttackTime: ends(range.addedAttackTime),
    attackDamage: ends(range.attackDamage),
    spellCritChance: ends(range.spellCritChance),
    attackCritChance: ends(range.attackCritChance),
  };
}

/** A type list as the game writes it, an expression kept in its postfix order; null for none. */
const typeList = (types: readonly string[]): string | null => types.join(' ') || null;

/** A skill's types, or a support's rule over them, as the data names them; nothing when it has neither. */
function TypesOf({ skillTypes, supportRule }: { skillTypes: SkillTypes | null; supportRule: SupportRule | null }) {
  if (supportRule) {
    return (
      <Fields
        label="Support rule"
        types
        fields={{
          requires: typeList(supportRule.requires),
          excludes: typeList(supportRule.excludes),
          adds: typeList(supportRule.adds),
          addsMinion: typeList(supportRule.addsMinion),
          gemsOnly: supportRule.gemsOnly,
          ignoreMinionTypes: supportRule.ignoreMinionTypes,
        }}
      />
    );
  }

  return skillTypes ? (
    <Fields
      label="Skill types"
      types
      fields={{ types: typeList(skillTypes.types), minionTypes: typeList(skillTypes.minionTypes), cannotBeSupported: skillTypes.cannotBeSupported }}
    />
  ) : null;
}

/** The skill gems a support can support, as its tooltip's "Supportable Skills" lists them: a gem taken only through a further skill names it. */
function Supportable({ gems }: { gems: readonly SupportableGem[] }) {
  return (
    <section className="gem-supportable">
      <Label>{`Supportable skill gems · ${gems.length} · canSupport`}</Label>
      <ul>
        {gems.map((entry) => (
          <li key={entry.key}>
            {entry.gem.name}
            {!entry.ownSkill && <span className="gem-supportable-via"> · through {entry.grantedSkills.join(', ')}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One skill's numbers and stat lines at a level, each further stat set under its label and its own attack damage. */
function SkillLevel({ scaling, level }: { scaling: GemLevelScaling | undefined; level: number | undefined }) {
  if (!scaling) {
    return null;
  }

  return (
    <>
      <Fields label={`Numbers · level ${level}`} fields={numbersOf(scaling)} />
      <StatBlock label="Stats · game text" stats={lines(scaling.stats)} />
      {scaling.additionalStatSets?.map((set) => (
        <StatBlock
          key={set.label}
          label={`${set.label}${set.attackDamage === null ? '' : ` · attackDamage ${set.attackDamage}`} · game text`}
          stats={lines(set.stats)}
        />
      ))}
    </>
  );
}

/** A level's quality bonus, at 20 quality and from 0 to 20. */
function QualityAt({ scaling }: { scaling: GemLevelScaling | undefined }) {
  return (
    <>
      <StatBlock label="Quality · at 20 · game text" stats={lines(scaling?.qualityStats ?? [])} />
      <StatBlock label="Quality · 0-20 · game text" stats={scaling?.qualityRange ?? []} />
    </>
  );
}

/** A further skill the gem grants, at the level picked: its name (a granted support has none), weapons, numbers and text. */
function GrantedSkillBlock({ skill, level }: { skill: GrantedSkill; level: number | undefined }) {
  return (
    <section className="gem-granted">
      <Label>{`${skill.name ?? 'Support'} · granted skill · ${skill.id}`}</Label>
      {skill.weaponRequirement && <p className="gem-weapon">Requires: {skill.weaponRequirement.text}</p>}
      <TypesOf skillTypes={skill.skillTypes} supportRule={skill.supportRule} />
      <SkillLevel scaling={skill.levels.find((entry) => entry.level === level)} level={level} />
      <QualityAt scaling={skill.levels.find((entry) => entry.level === level)} />
      {skill.description !== null && <p className="gem-description">{skill.description}</p>}
    </section>
  );
}

/**
 * A url() for a CSS variable. A relative url() in a custom property resolves against the stylesheet that reads it
 * (assets/index.css in the build), not the page, so the href is made absolute against the page first.
 */
function cssUrl(href: string): string {
  return `url("${new URL(href, document.baseURI).href}")`;
}

/**
 * The gem as one card: its art, its words and its numbers at the picked level, drawn with the game's tooltip art.
 * Every value comes straight from the extractor's output; the card only lays it out.
 */
export function GemCard(props: GemCardProps) {
  const { gem, level, requirement, scaling, range, grantedSkills, displayOrder, tooltipArt, artUrl, onClose, supportable } = props;

  // The tooltip's own art goes where Path of Building draws it: the title bar behind the name (the lineage one for a
  // lineage gem), the fallback behind a gem with no hover image, the frame round the icon, the band behind every
  // other stat line. The stat band is a CSS variable, since the lines are the shared StatBlock's.
  const art = {
    '--gem-title': cssUrl(artUrl(gem.lineage ? tooltipArt.titleLineage : tooltipArt.title)),
    '--gem-line-bg': cssUrl(artUrl(tooltipArt.statLineBg)),
  } as CSSProperties;

  return (
    <article className="gem-card" style={art}>
      <img className="gem-hover" src={artUrl(gem.hoverImage ?? tooltipArt.hoverFallback)} alt="" />
      <header className="gem-card-head">
        <span className="gem-icon-framed">
          <GemIcon gem={gem} url={artUrl} />
          <img className="gem-icon-frame" src={artUrl(tooltipArt.iconFrame)} alt="" />
        </span>
        <div>
          <div className="badges">
            <Badge>{gem.type}</Badge>
            <GemColorBadge color={gem.color} />
            {level !== undefined && <Badge>level {level}</Badge>}
            <Badge>{gem.minLevel === gem.maxLevel ? 'fixed' : 'max'} level {gem.maxLevel}</Badge>
            {/* Gem data from before gem-extractor 2.14 has no maxSupportSockets. */}
            {gem.maxSupportSockets > 0 && <Badge>up to {gem.maxSupportSockets} supports</Badge>}
            {gem.tier !== null && <Badge>tier {gem.tier}</Badge>}
          </div>
          <h2>{gem.name}</h2>
          {gem.tags.length > 0 && <p className="gem-tags">{gem.tags.join(', ')}</p>}
          {gem.families.length > 0 && <p className="gem-families">Category: {gem.families.map((family) => family.name).join(', ')}</p>}
          {gem.weaponRequirement && <p className="gem-weapon">Requires: {gem.weaponRequirement.text}</p>}
          {/* Gem data from before gem-extractor 2.10 has no origins. */}
          {gem.origins && <p className="gem-origins">origins: {gem.origins.length > 0 ? gem.origins.join(', ') : 'none (no longer given)'}</p>}
          {gem.ascendancies?.length > 0 && <p className="gem-origins">ascendancy: {gem.ascendancies.map(({ name }) => name).join(', ')}</p>}
          {gem.weaponPairs?.length > 0 && (
            <p className="gem-origins">weapons: {gem.weaponPairs.map((pair) => `${pair.mainHand} + ${pair.offHand}`).join(', ')}</p>
          )}
        </div>
        <IconButton label="Close the gem, back to all gems" onClick={onClose}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 2 L10 10 M10 2 L2 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </IconButton>
      </header>
      <img className="gem-separator" src={artUrl(tooltipArt.separator)} alt="" />
      {requirement && <Fields label={`Requires · level ${level}`} fields={{ ...requirement }} compact />}
      {gem.supportRequirement && <Fields label="Support requirements · per socketed support" fields={{ ...gem.supportRequirement }} compact />}
      <TypesOf skillTypes={gem.skillTypes} supportRule={gem.supportRule} />
      {supportable && <Supportable gems={supportable} />}
      {displayOrder.map((index) => {
        const skill = grantedSkills[index - 1];

        return skill ? <GrantedSkillBlock key={index} skill={skill} level={level} /> : <SkillLevel key={index} scaling={scaling} level={level} />;
      })}
      <QualityAt scaling={scaling} />
      {range && (
        <>
          <Fields label={`Numbers · levels ${range.from}-${range.to}`} fields={rangeNumbersOf(range)} />
          <StatBlock label={`Range · levels ${range.from}-${range.to} · game text`} stats={range.stats} />
          {range.additionalStatSets?.map((set) => (
            <StatBlock
              key={set.label}
              label={`${set.label} · levels ${range.from}-${range.to} · attackDamage ${ends(set.attackDamage)} · game text`}
              stats={set.stats}
            />
          ))}
        </>
      )}
      {gem.description !== null && <p className="gem-description">{gem.description}</p>}
      {gem.flavourText !== null && <p className="gem-flavour">{gem.flavourText}</p>}
    </article>
  );
}
