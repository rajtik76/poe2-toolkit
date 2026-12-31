import type { Gem } from '@poe2-toolkit/gem-extractor';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { byText, change, click, flush, render, unmountAll } from './dom';
import { gemFiles } from './gemFixture';
import { tooltipsJson } from './tooltipFixture';

function fetchers(served: Record<string, unknown>): Fetchers {
  return {
    json: async (url) => {
      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => ({}) as CanvasImageSource,
  };
}

async function open(search = '', served = gemFiles()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=gems${search}`);
  const host = render(<App base="/d" fetchers={fetchers(served)} />);
  await flush();

  return host;
}

const rows = (host: HTMLElement) => [...host.querySelectorAll('.gem-row .name')].map((row) => row.textContent);
const heading = (host: HTMLElement) => host.querySelector('.detail h2')?.textContent;
const tab = (host: HTMLElement, label: string) => byText(host, '[role=tab]', label);
const caption = (host: HTMLElement) => host.querySelector('.detail .caption')?.textContent;
const pre = (host: HTMLElement) => host.querySelector('.detail pre')?.textContent;
const level = (host: HTMLElement) => host.querySelector<HTMLSelectElement>('.top-bar select');
/** The card's CSS-variable art: absolute against the page, so the stylesheet reading it does not re-base it. */
const cssUrl = (path: string) => `url("${new URL(path, document.baseURI).href}")`;
const chip = (host: HTMLElement, text: string) => [...host.querySelectorAll('.ui-chip')].find((c) => c.textContent === text);

afterEach(() => window.history.replaceState(null, '', '/'));

describe('GemsSheet', () => {
  it('loads only the gems, marks the sheet and shows the patch', async () => {
    window.history.replaceState(null, '', '/?sheet=gems');
    const host = render(<App base="/d" fetchers={fetchers(gemFiles())} />);

    expect(host.textContent).toContain('Loading the gems');
    await flush();
    expect(host.querySelector('.sheet-tab[aria-current=page]')?.textContent).toBe('03 Gems');
    expect(host.querySelector('.patch .value')?.textContent).toBe('1.0.0.2');
    expect(host.querySelector('.top-bar h1')?.textContent).toBe('Gems and skills');
  });

  it('says how to generate the data when it does not load, and ignores what settles after it unmounts', async () => {
    const host = await open('', {});

    expect(host.textContent).toContain('The gems data did not load: Error: missing /d/gems/meta.json');
    expect(host.textContent).toContain('npm run data');
    unmountAll();

    window.history.replaceState(null, '', '/?sheet=gems');
    render(<App base="/d" fetchers={fetchers(gemFiles())} />);
    unmountAll();
    await flush();
  });
});

describe('GemsScreen', () => {
  it('opens on the bundle: every gem by icon, the tour, the icon report and the code behind it', async () => {
    const host = await open();

    expect(rows(host)).toEqual(['Bare', 'Fire Attunement', 'Ice Nova', 'Spectre']);
    expect(host.querySelector('.stats .ui-label')?.textContent).toBe('4 gems');
    expect(host.querySelector('.panel-bar .ui-label')?.textContent).toBe('Gems · 4');
    expect(heading(host)).toBe('Gem bundle');
    expect(host.querySelector('.bundle-row')?.getAttribute('aria-current')).toBe('true');
    expect(level(host)).toBeNull();
    expect([...host.querySelectorAll('.toolkit-intro li strong')].map((li) => li.textContent)).toEqual([
      '01 Gem',
      '02 Requirements',
      '03 Scaling',
      '04 Tooltip',
      '05 Code',
      '06 Docs',
    ]);
    expect(pre(host)).toContain('"hoverFallback": "UI/HoverEmpty"');
    expect([...host.querySelectorAll('.detail .art-strip span')].map((span) => span.textContent)).toEqual([
      'Title.png',
      'TitleLineage.png',
      'HoverEmpty.png',
      'LineBg.png',
      'Separator.png',
      'IconFrame.png',
    ]);
    expect(host.querySelectorAll('.detail pre')[1]?.textContent).toContain('"packed": 2');
    expect(host.querySelectorAll('.detail pre')[2]?.textContent).toContain('extractGems(source)');
    expect(host.querySelectorAll('.gem-grid li')).toHaveLength(4);
    expect(host.querySelector('.gem-grid .gem-icon')?.tagName).toBe('SPAN');
    expect(host.querySelector('.gem-grid [aria-label="Ice Nova"] img')?.getAttribute('src')).toBe(
      '/d/gems/icons/Art/2DArt/SkillIcons/IceNova.png',
    );
  });

  it('picks a gem by its icon, and goes back to the bundle from the list or the card', async () => {
    const host = await open();

    click(host.querySelector('.gem-grid [aria-label="Ice Nova"]'));
    expect(heading(host)).toBe('Ice Nova');
    expect(window.location.search).toBe('?sheet=gems&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');
    click(host.querySelector('.bundle-row'));
    expect(heading(host)).toBe('Gem bundle');
    expect(window.location.search).toBe('?sheet=gems');

    // Closing the card keeps the search and the filters, as the bundle row does.
    click(chip(host, 'active'));
    click(host.querySelector('.gem-grid [aria-label="Ice Nova"]'));
    click(host.querySelector('[aria-label="Close the gem, back to all gems"]'));
    expect(heading(host)).toBe('Gem bundle');
    expect(window.location.search).toBe('?sheet=gems');
    expect([...host.querySelectorAll('.gem-grid button')].map((button) => button.getAttribute('aria-label'))).toEqual(['Bare', 'Ice Nova']);
  });

  it('names the level of a gem of one fixed level as fixed', async () => {
    const files = gemFiles();
    const gems = files['/d/gems/gems.json'] as Record<string, Gem>;

    gems['Metadata/Items/Gems/SkillGemIceNova'] = { ...gems['Metadata/Items/Gems/SkillGemIceNova']!, minLevel: 20, maxLevel: 20 };
    window.history.replaceState(null, '', '/?sheet=gems&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');
    const host = render(<App base="/d" fetchers={fetchers(files)} />);

    await flush();
    expect(host.querySelector('.badges')?.textContent).toContain('fixed level 20');
  });

  it('gives the card art in CSS variables an absolute URL, so a relative base is not re-based on the stylesheet', async () => {
    window.history.replaceState(null, '', '/explorer/?sheet=gems&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');
    const host = render(<App base="./data" fetchers={fetchers(gemFiles('./data/gems'))} />);
    await flush();

    const card = host.querySelector<HTMLElement>('.gem-card')!;

    expect(card.style.getPropertyValue('--gem-title')).toBe(`url("${window.location.origin}/explorer/data/gems/icons/UI/Title.png")`);
    expect(card.style.getPropertyValue('--gem-line-bg')).toBe(`url("${window.location.origin}/explorer/data/gems/icons/UI/LineBg.png")`);
  });

  it('shows a gem on its card and at each tab, at the level picked, and keeps both in the URL', async () => {
    const host = await open();

    click(byText(host, '.gem-row', 'Ice Nova'));
    const card = () => host.querySelector('.gem-card')!;

    expect(card().querySelector('h2')?.textContent).toBe('Ice Nova');
    expect(card().querySelector('.gem-hover')?.getAttribute('src')).toBe(
      '/d/gems/icons/Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova.png',
    );
    expect(card().querySelector('.gem-tags')?.textContent).toBe('Spell, Cold');
    expect((card() as HTMLElement).style.getPropertyValue('--gem-title')).toBe(cssUrl('/d/gems/icons/UI/Title.png'));
    expect((card() as HTMLElement).style.getPropertyValue('--gem-line-bg')).toBe(cssUrl('/d/gems/icons/UI/LineBg.png'));
    expect(card().querySelector('.gem-icon-frame')?.getAttribute('src')).toBe('/d/gems/icons/UI/IconFrame.png');
    expect(card().querySelector('.gem-separator')?.getAttribute('src')).toBe('/d/gems/icons/UI/Separator.png');
    expect(card().textContent).toContain('Deals 6 to 8 Cold Damage');
    expect(card().textContent).toContain('20% more Damage');
    expect(card().querySelector(':scope > .gem-description')?.textContent).toBe('Conjure a wave of ice.');
    // The skills in the game's order: the granted Frost Burst first, the main skill, then the granted support, unnamed.
    expect([...card().querySelectorAll('.gem-granted')].map((block) => block.firstElementChild?.textContent)).toEqual([
      'Frost Burst · granted skill · IceNovaFrostBurst',
      'Support · granted skill · SupportIceNovaEcho',
    ]);
    expect(card().querySelector('.gem-granted .gem-weapon')?.textContent).toBe('Requires: Unarmed');
    expect(card().querySelector('.gem-granted .gem-description')?.textContent).toBe('A burst of frost.');
    expect(card().textContent).toContain('Echoes once');
    expect(card().textContent).toContain('max level 20');
    expect(card().textContent).toContain('tier 1');
    expect(card().querySelector('.gem-flavour')).toBeNull();
    expect(card().textContent).toContain('Range · levels 1-20 · game text');
    expect(card().textContent).toContain('Deals (6-131) to (8-196) Cold Damage');
    expect(card().textContent).toContain('Cold-Infused · levels 1-20 · attackDamage null-130 · game text');
    // The range's numbers: one value where both ends agree.
    const rangeFields = Object.fromEntries([...[...card().querySelectorAll(':scope > .gem-fields')].at(-1)!.querySelectorAll('dl > div')]
      .map((field) => [field.querySelector('dt')?.textContent, field.querySelector('dd')?.textContent]));

    expect(rangeFields).toMatchObject({ costs: '(7-74) Mana', storedUses: 'null-2', spellCritChance: '12', attackDamage: 'null-150' });
    expect(host.querySelector('.detail .gem-key')?.textContent).toBe('Metadata/Items/Gems/SkillGemIceNova');
    // The colour shows in its own colour, on the card and in the panel alike.
    expect([...host.querySelectorAll('.ui-badge.gem-color-b')].map((badge) => badge.textContent)).toEqual(['color b', 'color b']);
    expect([...host.querySelectorAll('.detail-head .ui-badge')].map((badge) => badge.textContent)).toEqual(['active', 'color b']);
    expect(caption(host)).toContain('gems.json');
    expect([...host.querySelectorAll('.art-strip span')].map((span) => span.textContent)).toEqual([
      'SkillIcons/IceNova.png',
      'GemHoverImageIceNova.png',
      'Gems/IceNova.png',
    ]);

    change(level(host), '20');
    expect(window.location.search).toBe('?sheet=gems&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20');
    expect(card().textContent).toContain('Deals 131 to 196 Cold Damage');
    expect(card().textContent).toContain('Cold-Infused · attackDamage 130 · game text');
    // The requirement, Frost Burst's numbers (listed first), then the main skill's; the support has no level 20.
    // ...and the range's numbers, last.
    // Each skill's types sit before its numbers: the main skill's, Frost Burst's, and the rule of the support it grants.
    expect([...card().querySelectorAll('.gem-fields')].map((fields) => fields.className)).toEqual(
      ['gem-fields compact', 'gem-fields types', 'gem-fields types', 'gem-fields', 'gem-fields', 'gem-fields types', 'gem-fields'],
    );
    expect(card().querySelector('.gem-granted .gem-fields.types')?.textContent).toBe('Skill typestypesAttack HitminionTypesnullcannotBeSupportedfalse');
    expect([...card().querySelectorAll(':scope > .gem-fields:not(.types)')].slice(0, 2).flatMap((fields) => [...fields.querySelectorAll('dd')]).map((dd) => dd.textContent)).toEqual(
      ['90', '0', '0', '157', '74', '74 Mana', 'null', 'null', '1', 'null', '2', 'null', 'null', 'null', 'null', '150', '12', '0'],
    );
    expect(card().textContent).toContain('Bursts for 50 Cold Damage');
    // The granted skill's own quality bonus at this level.
    expect(card().querySelector('.gem-granted')?.textContent).toContain('Bursts (0-1) more time');
    expect(card().textContent).toContain('Shards · game text');
    expect(card().textContent).not.toContain('Echoes once');
    expect(card().textContent).toContain('(0-20)% more Damage with Hits against Enemies that are Chilled');

    click(tab(host, 'Requirements'));
    expect(caption(host)).toContain('GemRequirement');
    expect(pre(host)).toContain('"requiredLevel": 90');
    click(tab(host, 'Scaling'));
    expect(caption(host)).toContain('at level 20');
    expect(pre(host)).toContain('Cold-Infused');
    expect(host.querySelectorAll('.detail pre')[1]?.textContent).toContain('Chilled');
    expect(host.querySelectorAll('.detail pre')[2]?.textContent).toContain('(0-20)% more Damage');
    expect(host.querySelectorAll('.detail pre')[3]?.textContent).toContain('Deals (6-131) to (8-196) Cold Damage');
    expect(host.querySelectorAll('.detail pre')[4]?.textContent).toContain('IceNovaFrostBurst');
    expect(host.querySelectorAll('.detail pre')[5]?.textContent?.replace(/\s/g, '')).toBe('[1,0,2]');
    click(tab(host, 'Code'));
    expect(pre(host)).toContain('requirement?.levels[20]');
    expect(pre(host)).toContain('scaling?.grantedSkills');
    click(tab(host, 'Docs'));
    expect(host.querySelectorAll('.how-it-works').length).toBeGreaterThan(5);
    expect(host.querySelector('.how-it-works a')?.getAttribute('href')).toContain('packages/poe2-gem-extractor#');
  });

  it('keeps the asked level and shows the nearest one a gem has', async () => {
    const host = await open('&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20');

    click(byText(host, '.gem-row', 'Fire Attunement'));
    // Its requirement curve reaches level 2, its scaling only level 1: the asked 20 shows as 2.
    expect(level(host)?.value).toBe('2');
    expect(host.querySelector('.gem-card')?.textContent).toContain('Requires · level 2');
    expect(host.querySelector('.gem-card')?.textContent).not.toContain('Numbers');
    expect(host.querySelector('.gem-card')?.textContent).not.toContain('Quality · 0-20');
    // No skill icon: the card shows its item art.
    expect(host.querySelector('.gem-card .gem-icon')?.getAttribute('src')).toBe('/d/gems/icons/Art/2DItems/Gems/Support/Fire.png');
    // No hover art of its own: the tooltip's fallback, and the lineage title bar.
    expect(host.querySelector('.gem-card .gem-hover')?.getAttribute('src')).toBe('/d/gems/icons/UI/HoverEmpty.png');
    expect(host.querySelector<HTMLElement>('.gem-card')?.style.getPropertyValue('--gem-title')).toBe(cssUrl('/d/gems/icons/UI/TitleLineage.png'));
    expect(host.querySelector('.gem-card .gem-description')).toBeNull();
    expect(host.querySelector('.gem-card .gem-families')?.textContent).toBe('Category: Fire Damage, Ignite');
    // A gem no table reaches: the game no longer gives it.
    expect(host.querySelector('.gem-card .gem-origins')?.textContent).toBe('origins: none (no longer given)');
    expect(host.querySelector('.gem-card .gem-flavour')?.textContent).toBe('Fire remembers.\nAnd so do I.');
    expect(host.querySelector('.gem-card')?.textContent).toContain('Support requirements · per socketed supportstr5dex0int0');
    expect(host.querySelector('.gem-card')?.textContent).not.toContain('tier');
    expect([...host.querySelectorAll('.art-strip span')].map((span) => span.textContent)).toEqual(['Fire.png', 'FireBacking.png', 'FireItem.png']);
    expect(host.querySelector('.gem-card .badges')?.textContent).not.toContain('supports');
    click(tab(host, 'Code'));
    expect(pre(host)).toContain('icons.icons[iconFile(gem.socketArt!.backing)]');
    expect(pre(host)).toContain('gemStatRequirement(at');
    click(byText(host, '.gem-row', 'Bare'));
    // A gem with no levels at all: no formula to show.
    expect(pre(host)).not.toContain('gemStatRequirement(at');
    click(tab(host, 'Gem'));
    expect(host.querySelector('.art-strip')).toBeNull();
    click(byText(host, '.gem-row', 'Ice Nova'));
    expect(level(host)?.value).toBe('20');
  });

  it('shows a gem with no scaling from its requirement curve, and one with no levels at all', async () => {
    const host = await open('&gem=Metadata%2FItems%2FGems%2FSkillGemSummonSpectre');

    expect([...level(host)!.options].map((option) => option.value)).toEqual(['1', '2']);
    // One file under icon and itemArt shows once.
    expect([...host.querySelectorAll('.art-strip span')].map((span) => span.textContent)).toEqual(['Spectre.png']);
    expect(host.querySelector('.gem-card')?.textContent).not.toContain('Numbers');
    // Gem data from before origins: no line, rather than a card that fails.
    expect(host.querySelector('.gem-card .gem-origins')).toBeNull();
    click(tab(host, 'Scaling'));
    expect(pre(host)).toBe('undefined');

    click(byText(host, '.gem-row', 'Bare'));
    expect(level(host)).toBeNull();
    expect(host.querySelector('.gem-card .gem-fields:not(.types)')).toBeNull();
    expect(host.querySelector('.gem-card .gem-fields.types')?.textContent).toBe('Skill typestypesAttackminionTypesnullcannotBeSupportedtrue');
    // A default attack: its origin and the weapon pairs that tell it from its same-named variants.
    expect([...host.querySelectorAll('.gem-card .gem-origins')].map((line) => line.textContent)).toEqual([
      'origins: weapon',
      'weapons: One Hand Mace + Any, Unarmed + One Hand Mace',
    ]);
    // A skill gem has no list of skills it supports.
    expect(host.querySelector('.gem-card .gem-supportable')).toBeNull();
    expect(host.querySelector('.gem-card .gem-weapon')?.textContent).toBe('Requires: One Hand Mace, Two Hand Mace');
    expect(host.querySelector('.gem-card .gem-tags')).toBeNull();
    // The ascendancy whose passive grants a skill.
    click(byText(host, '.gem-row', 'Ice Nova'));
    expect([...host.querySelectorAll('.gem-card .gem-origins')].map((line) => line.textContent)).toEqual(['origins: uncut', 'ascendancy: Blood Mage']);
  });

  it("shows a support's multiplier, and no costs for a level that costs nothing", async () => {
    const host = await open('&gem=SupportGemFire');
    const fields = Object.fromEntries(
      [...host.querySelectorAll('.gem-card .gem-fields dl > div')].map((field) => [field.querySelector('dt')?.textContent, field.querySelector('dd')?.textContent]),
    );

    expect(fields).toMatchObject({ costs: 'null', costMultiplier: '120' });
  });

  it("shows a support's rule and the skill gems it can support, one only through a skill it grants", async () => {
    const host = await open('&gem=SupportGemFire');

    expect(host.querySelector('.gem-card .gem-fields.types')?.textContent).toBe(
      'Support rulerequiresAttackexcludesTriggered Vaal ANDaddsFireaddsMinionnullgemsOnlyfalseignoreMinionTypesfalse',
    );
    // Ice Nova through its Frost Burst, Spectre through its minions; Bare cannot be supported.
    expect(host.querySelector('.gem-supportable .ui-label')?.textContent).toBe('Supportable skill gems · 2 · canSupport');
    expect([...host.querySelectorAll('.gem-supportable li')].map((item) => item.textContent)).toEqual(['Ice Nova · through Frost Burst', 'Spectre']);
  });

  it('shows no types for a gem with neither, as in gem data from before them', async () => {
    const served = gemFiles();
    const gems = served['/d/gems/gems.json'] as Record<string, Gem>;

    gems.SkillGemBare = { ...gems.SkillGemBare!, skillTypes: null };

    const host = await open('&gem=SkillGemBare', served);

    expect(host.querySelector('.gem-card .gem-fields.types')).toBeNull();
  });

  it('says so for a key the extract does not have', async () => {
    const host = await open('&gem=Nope');

    expect(heading(host)).toBe('No gem Nope');
    expect(host.querySelector('.gem-grid')).not.toBeNull();
  });

  it('searches and filters by kind and colour, a chip toggling off again', async () => {
    const host = await open();

    change(host.querySelector('input[type=search]'), 'fire');
    expect(rows(host)).toEqual(['Fire Attunement']);
    change(host.querySelector('input[type=search]'), '');
    click(chip(host, 'active'));
    expect(rows(host)).toEqual(['Bare', 'Ice Nova']);
    click(chip(host, 'g'));
    expect(rows(host)).toEqual(['Bare']);
    expect(chip(host, 'g')?.className).toBe('ui-chip gem-color gem-color-g');
    expect(chip(host, 'active')?.className).toBe('ui-chip');
    expect(host.querySelectorAll('.gem-grid li')).toHaveLength(1);
    click(chip(host, 'active'));
    click(chip(host, 'g'));
    expect(rows(host)).toHaveLength(4);
  });

  it('hides and shows the gem list', async () => {
    const host = await open();

    click(host.querySelector('[aria-label="Hide the gem list"]'));
    expect(host.querySelector('.gem-row')).toBeNull();
    click(host.querySelector('[aria-label="Show the gem list"]'));
    expect(host.querySelector('.gem-row')).not.toBeNull();
  });

  it("draws the gem's tooltip at the level shown and over its levels, once the tooltip data loads", async () => {
    const served = { ...gemFiles(), '/d/tooltips/meta.json': { patch: '1.0.0.2' }, '/d/tooltips/tooltips.json': tooltipsJson() };
    const host = await open('&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20', served);

    click(tab(host, 'Tooltip'));
    expect(caption(host)).toBe("Tooltip · buildTooltip({ kind: 'gem', gem, scaling, requirement, level: 20 }, tooltipData)");
    expect(pre(host)).toContain('"frame": "gem"');

    const views = [...host.querySelectorAll<HTMLElement>('.gem-tooltips .poe2-tooltip')];

    expect(views).toHaveLength(2);
    expect(views.map((view) => view.querySelector('.poe2-tooltip__title')?.textContent)).toEqual(['Ice Nova', 'Ice Nova']);
    // The hover image is gem-extractor's, the title bar tooltip-extractor's.
    expect(views[0]!.style.backgroundImage).toContain('/d/gems/icons/Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova.png');
    expect(views[0]!.querySelector<HTMLElement>('.poe2-tooltip__header')!.style.backgroundImage).toContain('/d/tooltips/icons/Art/GemTitle.png');
  });

  it("says why the gem's tooltip did not build, as with tooltip data from before gem tooltips", async () => {
    const served = { ...gemFiles(), '/d/tooltips/meta.json': { patch: '1.0.0.2' }, '/d/tooltips/tooltips.json': { ...tooltipsJson(), strings: {} } };
    const host = await open('&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova&level=20', served);

    click(tab(host, 'Tooltip'));
    expect(caption(host)).toContain('Tooltip · buildTooltip failed: TooltipInputError: no client string');
    expect(host.querySelector('.gem-tooltips')).toBeNull();
  });

  it("says the gem's tooltip waits for the tooltip data", async () => {
    const host = await open('&gem=Metadata%2FItems%2FGems%2FSkillGemIceNova');

    click(tab(host, 'Tooltip'));
    expect(caption(host)).toBe("Tooltip · waiting for tooltip-extractor's tooltips.json");
    expect(host.querySelector('.gem-tooltips')).toBeNull();
  });
});
