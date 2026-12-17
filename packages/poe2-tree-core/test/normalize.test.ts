import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import { buildScene, computeCentreLayout, project } from '../src/index.js';

const DEG = Math.PI / 180;

/** A miniature GGG export with real-world values: the Ranger start node sits where the live 0_5 data puts it (1308.1, -3294.7), so the derived ring rotation must come out to the verified 21.7°. */
function fixture(): GggTreeJson {
  return {
    groups: {
      '1': { x: 1308.1, y: -3294.7, orbits: [0], nodes: [50459] }, // Ranger start
      '3': { x: 0, y: 0, orbits: [0, 1], nodes: [200, 240, 777, 16] },
    },
    nodes: {
      '50459': {
        skill: 50459,
        group: 1,
        orbit: 0,
        orbitIndex: 0,
        x: 1308.1,
        y: -3294.7,
        out: [200],
        name: 'RANGER',
        icon: 'Art/start.png',
        stats: [],
        classStartIndex: [0],
      },
      '200': {
        skill: 200,
        group: 3,
        orbit: 1,
        orbitIndex: 0,
        x: 0,
        y: -162,
        in: [50459],
        name: 'Some Notable',
        icon: 'Art/notable.png',
        stats: ['+10 to something', '10% increased [Critical|Critical Hit Chance]'],
        isNotable: true,
      },
      '777': {
        skill: 777,
        group: 3,
        orbit: 1,
        orbitIndex: 9,
        x: 162,
        y: 0,
        name: 'Attribute',
        icon: 'Art/attr.png',
        stats: ['+5 to any Attribute'],
        isGenericAttribute: true,
      },
      '240': {
        skill: 240,
        group: 3,
        orbit: 0,
        orbitIndex: 0,
        x: 0,
        y: 0,
        name: 'Lightning Mastery',
        icon: 'Art/mastery.png',
        stats: [],
        isMastery: true,
        activeEffectImage: 'Art/MasteryLightningPattern',
      },
      '16': {
        skill: 16,
        group: 3,
        orbit: 1,
        orbitIndex: 6,
        x: 15451.7,
        y: 1623.2,
        name: 'Pathfinder',
        icon: 'Art/ascend.png',
        stats: [],
        ascendancyId: 'Ranger3',
        isAscendancyStart: true,
      },
    },
    classes: [
      {
        name: 'Ranger',
        base_str: 7,
        base_dex: 15,
        base_int: 7,
        image: 'Art/2DArt/BaseClassIllustrations/RangerBaseIllustration.png',
        ascendancies: [
          { id: 'Ranger1', name: 'Deadeye' }, // no nodes in this fixture -> dropped
          { id: 'Ranger3', name: 'Pathfinder', offsetX: 100, offsetY: 200 },
        ],
      },
      {
        name: 'Sorceress',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        image: 'Art/2DArt/BaseClassIllustrations/SorceressBaseIllustration.png',
        ascendancies: [],
      },
    ],
    skillOverrides: {
      '26297': { id: 'generic_attribute_strength', skill: 26297, name: 'Strength', icon: 'Art/plusstrength.png', stats: ['+5 to [Strength]'] },
      '14927': { id: 'generic_attribute_dexterity', skill: 14927, name: 'Dexterity', icon: 'Art/plusdexterity.png', stats: ['+5 to [Dexterity]'] },
      '57022': { id: 'generic_attribute_intelligence', skill: 57022, name: 'Intelligence', icon: 'Art/plusintelligence.png', stats: ['+5 to [Intelligence]'] },
    },
    jewelSlots: [200],
    min_x: -100,
    min_y: -200,
    max_x: 300,
    max_y: 400,
  };
}

describe('normalizeGggTree', () => {
  const data = normalizeGggTree(fixture(), '0_5');

  it('carries the supplied version and bounds', () => {
    expect(data.version).toBe('0_5');
    expect(data.bounds).toEqual({ minX: -100, minY: -200, maxX: 300, maxY: 400 });
  });

  it('carries the point budget when the export has both fields, and leaves it out otherwise', () => {
    expect(data.points).toBeUndefined();
    expect(normalizeGggTree({ ...fixture(), maxBasicPoints: 123, maxWeaponSetPoints: 24 }, '0_5').points).toEqual({ basic: 123, weaponSet: 24 });
    expect(normalizeGggTree({ ...fixture(), maxBasicPoints: 123 }, '0_5').points).toBeUndefined();
  });

  it('keys groups by their id directly (no 1-based offset)', () => {
    expect(Object.keys(data.groups).sort()).toEqual(['1', '3']);
    expect(data.groups[1]).toEqual({ x: 1308.1, y: -3294.7, orbits: [0], nodes: [50459] });
  });

  it('reads baked node positions', () => {
    expect({ x: data.nodes[50459]!.x, y: data.nodes[50459]!.y }).toEqual({ x: 1308.1, y: -3294.7 });
    expect({ x: data.nodes[200]!.x, y: data.nodes[200]!.y }).toEqual({ x: 0, y: -162 });
  });

  it('merges in + out into a single connection list', () => {
    expect(data.nodes[50459]?.connections).toEqual([{ id: 200 }]);
    expect(data.nodes[200]?.connections).toEqual([{ id: 50459 }]);
  });

  it('keeps isMastery and the effect image; absent flags stay absent', () => {
    expect(data.nodes[240]?.isMastery).toBe(true);
    expect(data.nodes[240]?.activeEffectImage).toBe('Art/MasteryLightningPattern');
    expect(data.nodes[200]?.isMastery).toBeUndefined();
    expect(data.nodes[200]?.isNotable).toBe(true);
  });

  it('fills generic-attribute nodes with the three global choices', () => {
    expect(data.nodes[777]?.isAttribute).toBe(true);
    expect(data.nodes[777]?.options).toEqual([
      { id: 26297, name: 'Strength', stats: ['+5 to Strength'], statsMarkup: ['+5 to [Strength]'], icon: 'Art/plusstrength.png' },
      { id: 14927, name: 'Dexterity', stats: ['+5 to Dexterity'], statsMarkup: ['+5 to [Dexterity]'], icon: 'Art/plusdexterity.png' },
      { id: 57022, name: 'Intelligence', stats: ['+5 to Intelligence'], statsMarkup: ['+5 to [Intelligence]'], icon: 'Art/plusintelligence.png' },
    ]);
    expect(data.nodes[200]?.options).toBeUndefined();
  });

  it('strips GGG reference tags from stat lines, keeping the display text', () => {
    // `[ref|display]` -> display (the correct singular/plural label).
    expect(data.nodes[200]?.stats).toEqual(['+10 to something', '10% increased Critical Hit Chance']);
    // `[ref]` with no display falls back to the ref itself.
    expect(data.nodes[777]?.options?.[0]?.stats).toEqual(['+5 to Strength']);
  });

  it('marks Sinister sockets noRadius from the flag, or from the raw name of older exports', () => {
    const raw = fixture();
    raw.nodes['200'] = { ...raw.nodes['200'], isJewelSocket: true, noRadius: true, name: 'Sinister Jewel Socket' };
    raw.nodes['777'] = { ...raw.nodes['777'], isJewelSocket: true, name: '[SinisterJewelSockets|Sinister] [Jewel] Socket' };
    const sockets = normalizeGggTree(raw, '0_5');

    expect(sockets.nodes[200]?.noRadius).toBe(true);
    expect(sockets.nodes[777]?.noRadius).toBe(true);
    expect(sockets.nodes[16]?.noRadius).toBeUndefined();
  });

  it('reads a name with keyword links as the shown text and keeps the links in nameMarkup', () => {
    const raw = fixture();
    raw.nodes['777'] = { ...raw.nodes['777'], isJewelSocket: true, name: '[SinisterJewelSockets|Sinister] [Jewel] Socket' };
    const sockets = normalizeGggTree(raw, '1_0');

    expect(sockets.nodes[777]).toMatchObject({ name: 'Sinister Jewel Socket', nameMarkup: '[SinisterJewelSockets|Sinister] [Jewel] Socket' });
    expect(sockets.nodes[200]).not.toHaveProperty('nameMarkup');
  });

  it('takes the marked-up name and stats tree-extractor gives apart', () => {
    const raw = fixture();
    raw.nodes['777'] = { ...raw.nodes['777'], name: 'Jewel Socket', nameMarkup: '[Jewel] Socket', stats: ['Hits'], statsMarkup: ['[Hit|Hits]'] };
    const node = normalizeGggTree(raw, '1_0').nodes[777]!;

    expect(node).toMatchObject({ name: 'Jewel Socket', nameMarkup: '[Jewel] Socket', stats: ['Hits'], statsMarkup: ['[Hit|Hits]'] });
  });

  it('translates ascendancyId to its display name', () => {
    expect(data.nodes[16]?.ascendancyName).toBe('Pathfinder');
  });

  it('supplies the centre inner radius and drops orbit constants', () => {
    expect(data.constants.centreInnerRadius).toBe(130);
    expect((data.constants as { orbitRadii?: unknown }).orbitRadii).toBeUndefined();
  });

  it('resolves each class start node, id-by-index and central art layers', () => {
    const ranger = data.classes.find((c) => c.name === 'Ranger');
    expect(ranger?.id).toBe(0);
    expect(ranger?.startNode).toBe(50459);
    expect(ranger?.centre.art).toEqual({ width: 1500, height: 1500 });
    expect(ranger?.centre.active).toEqual({ width: 2000, height: 2000 });
  });

  it('drops ascendancies with no nodes and anchors the rest at startNode + offset', () => {
    const ascendancies = data.classes[0]?.ascendancies;
    // Deadeye (Ranger1) has no nodes in this fixture -> dropped; Pathfinder kept.
    expect(ascendancies?.map((a) => a.id)).toEqual(['Pathfinder']);
    const pathfinder = ascendancies?.[0];
    expect(pathfinder?.internalId).toBe('Ranger3');
    // worldAnchor = start node (15451.7, 1623.2) + offset (100, 200)
    expect(pathfinder?.worldAnchor.x).toBeCloseTo(15551.7, 5);
    expect(pathfinder?.worldAnchor.y).toBeCloseTo(1823.2, 5);
    expect(pathfinder?.size).toEqual({ width: 1500, height: 1500 });
  });
});

describe('edge arcs', () => {
  it('keeps the centre and the orbit of an edge GGG bows, and leaves the rest straight', () => {
    const raw = { ...fixture(), edges: [{ from: 50459, to: 200, orbit: 4, orbitX: 10, orbitY: 20 }] };
    const data = normalizeGggTree(raw, '0_5');

    expect(data.nodes[50459]?.connections.find((conn) => conn.id === 200)).toEqual({ id: 200, arcCentre: { x: 10, y: 20 }, arcOrbit: 4 });
    expect(data.nodes[200]?.connections.find((conn) => conn.id === 50459)).toEqual({ id: 50459, arcCentre: { x: 10, y: 20 }, arcOrbit: 4 });
    expect(data.nodes[200]?.connections.filter((conn) => conn.id !== 50459).every((conn) => conn.arcCentre === undefined)).toBe(true);
  });

  it('takes orbit 0 for an arc the table gives no orbit', () => {
    const raw = { ...fixture(), edges: [{ from: 50459, to: 200, orbitX: 10, orbitY: 20 }] };

    expect(normalizeGggTree(raw, '0_5').nodes[50459]?.connections.find((conn) => conn.id === 200)?.arcOrbit).toBe(0);
  });
});

describe('computeCentreLayout', () => {
  const data = normalizeGggTree(fixture(), '0_5');
  const layout = computeCentreLayout(data);

  it('places the hub at the origin with the inner radius and ring sizes', () => {
    expect(layout.centre).toEqual({ x: 0, y: 0 });
    expect(layout.innerRadius).toBe(130);
    // world radius = native layer width (each layer drawn at 2*width centred)
    expect(layout.ring.frameRadius).toBe(2000);
    expect(layout.ring.activeRadius).toBe(2000);
    expect(layout.ring.artRadius).toBe(1500);
  });

  it('gives the visible frame inside the ring sprites, the portrait edge within its band', () => {
    const { rim, ring } = layout;

    expect(rim.inner).toBeLessThan(ring.artRadius);
    expect(rim.outer).toBeGreaterThan(ring.artRadius);
    expect(rim.socketReach).toBeGreaterThan(rim.outer);
    expect(rim.socketReach).toBeLessThan(ring.frameRadius);
    expect(rim.socketHalfAngle).toBeGreaterThan(0);
  });

  it('derives the Ranger ring rotation as the verified 21.7°', () => {
    const ranger = layout.classes.find((c) => c.name === 'Ranger');
    expect(ranger).toBeDefined();
    expect((ranger!.ringRotation / DEG) % 360).toBeCloseTo(21.7, 1);
  });

  it('skips classes without a start node', () => {
    expect(layout.classes.map((c) => c.name)).toEqual(['Ranger']);
  });

  it('exposes ascendancy discs as relocatable blocks', () => {
    expect(layout.ascendancies.map((a) => a.id)).toContain('Pathfinder');
  });
});

describe('ascendancy nodes', () => {
  const data = normalizeGggTree(fixture(), '0_5');

  it('tags ascendancy nodes and keeps them off the main screen projection', () => {
    const scene = buildScene(data);
    expect(scene.nodes.find((n) => n.skill === 16)?.ascendancy).toBe('Pathfinder');

    // A huge viewport would otherwise include everything; ascendancy nodes are
    // still excluded (the renderer relocates them into the hub).
    const screen = project(scene, { tx: 0, ty: 0, scale: 1 }, { width: 1e6, height: 1e6 });
    expect(screen.nodes.some((n) => n.skill === 16)).toBe(false);
  });
});

/** An export with only the required fields, so every optional one falls back to its default. */
function bare(over: Partial<GggTreeJson> = {}): GggTreeJson {
  return { groups: {}, nodes: {}, classes: [], min_x: 0, min_y: 0, max_x: 0, max_y: 0, ...over };
}

describe('normalizeGggTree: tolerance for sparse exports', () => {
  it('keys a node by its table key when it has no skill, and fills the missing fields', () => {
    const data = normalizeGggTree(bare({ groups: { '2': { x: 10, y: 20 } }, nodes: { '5': {} } }), '0_5');

    expect(data.groups[2]).toEqual({ x: 10, y: 20, orbits: [], nodes: [] });
    expect(data.nodes[5]).toEqual({ skill: 5, group: -1, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats: [] });
    expect(data.jewelSlots).toEqual([]);
  });

  it('gives a class with no start node and no ascendancies the plain defaults', () => {
    const raw = bare({ classes: [{ name: 'Witch', base_str: 7, base_dex: 7, base_int: 15 }] });
    const witch = normalizeGggTree(raw, '0_5').classes[0]!;

    expect(witch.startNode).toBe(-1);
    expect(witch.ascendancies).toEqual([]);
    expect(witch).not.toHaveProperty('overridePairs');
  });

  it('draws an edge straight when the table gives no centre for it', () => {
    const raw = bare({
      nodes: { '1': { skill: 1, out: [2] }, '2': { skill: 2 } },
      edges: [{ from: 1, to: 2 }, { from: 1, to: 2, orbitX: 5 }],
    });

    expect(normalizeGggTree(raw, '0_5').nodes[1]?.connections).toEqual([{ id: 2 }]);
  });
});

describe('normalizeGggTree: node details', () => {
  const raw = bare({
    nodes: {
      '1': { skill: 1, isKeystone: true, flavourText: ['First line', 'Second line'], recipe: ['Ire', 'Guilt'] },
      '2': { skill: 2, flavourText: 'One line' },
      '3': { skill: 3, unlockConstraint: { ascendancy: 'Lich', nodes: [10, 11] } },
      '4': { skill: 4, unlockConstraint: {} },
      '5': { skill: 5, unlockConstraint: { nodes: [] } },
    },
  });
  const nodes = normalizeGggTree(raw, '1_0').nodes;

  it('keeps the keystone flag, the recipe and the flavour text, joining lines with a newline', () => {
    expect(nodes[1]).toMatchObject({ isKeystone: true, flavourText: 'First line\nSecond line', recipe: ['Ire', 'Guilt'] });
    expect(nodes[2]?.flavourText).toBe('One line');
    expect(nodes[2]).not.toHaveProperty('recipe');
    expect(nodes[2]).not.toHaveProperty('isKeystone');
  });

  it('turns an unlock constraint into the conditional flag with its ascendancy and nodes', () => {
    expect(nodes[3]).toMatchObject({ conditional: true, unlockAscendancy: 'Lich', unlockNodes: [10, 11] });
  });

  it('leaves out the parts of an unlock constraint the export does not give', () => {
    for (const skill of [4, 5]) {
      expect(nodes[skill]).toHaveProperty('conditional', true);
      expect(nodes[skill]).not.toHaveProperty('unlockAscendancy');
      expect(nodes[skill]).not.toHaveProperty('unlockNodes');
    }
  });
});

describe('normalizeGggTree: class starts and ascendancy names', () => {
  const raw = bare({
    nodes: {
      '10': { skill: 10, classStartIndex: [0, 7] },
      '20': { skill: 20, classStartIndex: [0] },
      '30': { skill: 30, ascendancyId: 'Ranger9' },
      '31': { skill: 31, ascendancyId: 'Ranger1' },
    },
    classes: [{ name: 'Ranger', base_str: 7, base_dex: 15, base_int: 7, ascendancies: [{ id: 'Ranger1' }] }],
  });
  const data = normalizeGggTree(raw, '0_5');

  it('names a start node after every class it serves, or by index when the class is unknown', () => {
    expect(data.nodes[10]?.classesStart).toEqual(['Ranger', '7']);
  });

  it('gives a class the first start node that claims it', () => {
    expect(data.classes[0]?.startNode).toBe(10);
  });

  it('shows the internal ascendancy id when it has no display name', () => {
    expect(data.nodes[30]?.ascendancyName).toBe('Ranger9');
    expect(data.nodes[31]?.ascendancyName).toBe('Ranger1');
  });
});

describe('normalizeGggTree: ascendancies', () => {
  const classes = [
    {
      name: 'Witch',
      base_str: 7,
      base_dex: 7,
      base_int: 15,
      ascendancies: [
        { id: 'Witch3', name: 'Lich' },
        // replaces an ascendancy the export names nowhere: the internal id stays
        { id: 'Witch3b', name: 'Abyssal Lich', replaces: 'Witch3' },
        { id: 'Witch4', name: 'Ghost', replaces: 'Witch9' },
        { id: 'Witch5', name: 'Not released' },
      ],
    },
  ];
  const nodes = {
    '1': { skill: 1, x: 100, y: 200, isAscendancyStart: true, ascendancyId: 'Witch3' },
    '2': { skill: 2, x: 300, y: 400, isAscendancyStart: true, ascendancyId: 'Witch9' },
  };
  const witch = normalizeGggTree(bare({ classes, nodes }), '0_5').classes[0]!;

  it('anchors a disc without offsets on its start node', () => {
    expect(witch.ascendancies.find((a) => a.id === 'Lich')?.worldAnchor).toEqual({ x: 100, y: 200 });
  });

  it('plays a replacing ascendancy on the disc of the one it replaces', () => {
    const abyssal = witch.ascendancies.find((a) => a.id === 'Abyssal Lich')!;

    expect(abyssal.replaces).toBe('Lich');
    expect(abyssal.worldAnchor).toEqual({ x: 100, y: 200 });
  });

  it('keeps the internal id of a replaced ascendancy that has no name', () => {
    expect(witch.ascendancies.find((a) => a.id === 'Ghost')).toMatchObject({ replaces: 'Witch9', worldAnchor: { x: 300, y: 400 } });
  });

  it('drops an ascendancy that has no start node', () => {
    expect(witch.ascendancies.map((a) => a.id)).toEqual(['Lich', 'Abyssal Lich', 'Ghost']);
  });
});

describe('normalizeGggTree: attribute and variant picks', () => {
  it('fills what a generic attribute override leaves out and sorts unknown names last', () => {
    const raw = bare({
      nodes: { '1': { skill: 1, isGenericAttribute: true } },
      skillOverrides: {
        '77': { id: 'generic_attribute_unnamed' },
        '78': { id: 'generic_attribute_strength', skill: 78, name: 'Strength', icon: 'Art/str.png' },
        '79': { skill: 79, name: 'Not an attribute' },
      },
    });

    expect(normalizeGggTree(raw, '0_5').nodes[1]?.options).toEqual([
      { id: 78, name: 'Strength', stats: [], icon: 'Art/str.png' },
      { id: 77, name: '', stats: [], icon: '' },
    ]);
  });

  it('builds the picks of a variant node from its effects, by table key when the node has no skill', () => {
    const raw = bare({
      nodes: {
        '9': {
          isMultipleChoiceVariant: true,
          variantEffects: [{ effect: '900', stats: ['+1 to level'] }, { effect: 901 }],
        },
        '8': { skill: 8, isMultipleChoiceVariant: true },
      },
    });
    const nodes = normalizeGggTree(raw, '1_0').nodes;

    expect(nodes[9]?.options).toEqual([
      { id: 900, name: '', stats: ['+1 to level'], icon: '' },
      { id: 901, name: '', stats: [], icon: '' },
    ]);
    expect(nodes[8]).not.toHaveProperty('options');
  });
});
