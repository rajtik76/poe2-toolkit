/** The lines between nodes: one picture per state holds them all, a straight one and a quarter of a circle for each orbit. */

import type { AtlasSprite } from './atlas.js';
import type { GraphicsSource } from './sprites.js';

/** A row of `PassiveSkillTreeConnectionArt`: the picture of each state, and where a lit line shines. */
interface ConnectionArtRow {
  Normal: string;
  Active: string;
  Mask: string;
}

/**
 * The row of the picture each line has its middle on, at its right edge, where the arcs run level: measured on the
 * Atlas' pictures, which the character's are laid out as. The keys are those of GGG's own tree export.
 */
const MIDDLE_ROWS: Readonly<Record<string, number>> = {
  LineConnector: 44,
  Orbit1: 1354,
  Orbit2: 1272,
  Orbit3: 1101,
  Orbit4: 946,
  Orbit5: 777,
  Orbit6: 597,
  Orbit7: 1184,
  Orbit8: 357,
  Orbit9: 116,
};

/** Rows on either side of the middle: the glow of a lit line ends within them. */
const REACH = 24;
const HEIGHT = 2 * REACH + 1;
/** A line is the same all along, so a few columns are the whole of it. The picture's last one is empty. */
const WIDTH = 4;
const RIGHT_MARGIN = 1;

/**
 * What the shine adds to a lit line where the mask's green is full: red, green and blue in linear light, 0 to 1. In the game it runs along the
 * line (`PShad_Shine` of `shaders/passiveskillscreeneffects.hlsl`); this is its mean, measured on 13 lines of five
 * pictures of the Atlas, which makes the orange art the pale pink of the game's screen.
 */
const SHINE = [0.36, 0.19, 0.31] as const;

type Picture = NonNullable<Awaited<ReturnType<GraphicsSource['dds']>>>;

/**
 * A cut across every line of the tree `row` of `PassiveSkillTreeConnectionArt`, unlit (`Orbit3Normal`) and lit
 * (`LineConnectorActive`, its shine in it): the outer side of an arc on top, a unit to a pixel.
 *
 * @throws when a picture is missing or its lines are not where they were measured.
 */
export async function connectionSprites(source: GraphicsSource, row: number): Promise<AtlasSprite[]> {
  const art = ((await source.table('PassiveSkillTreeConnectionArt')) as unknown as ConnectionArtRow[])[row];

  if (!art) {
    throw new Error(`PassiveSkillTreeConnectionArt has no row ${row}`);
  }

  const picture = async (path: string): Promise<Picture> => {
    const found = await source.dds(path);

    if (!found) {
      throw new Error(`the art of the lines is missing: ${path}`);
    }

    return found;
  };
  const [normal, active, mask] = await Promise.all([picture(art.Normal), picture(art.Active), picture(art.Mask)]);

  return Object.entries(MIDDLE_ROWS).flatMap(([line, middle]) => {
    const unlit = cut(normal, middle);
    const lit = cut(active, middle);

    for (const [path, rgba] of [[art.Normal, unlit], [art.Active, lit]] as const) {
      if (rgba[REACH * WIDTH * 4 + 3] !== 255) {
        throw new Error(`${path} has no line on row ${middle} (${line})`);
      }
    }

    return [
      { key: `${line}Normal`, width: WIDTH, height: HEIGHT, rgba: unlit },
      { key: `${line}Active`, width: WIDTH, height: HEIGHT, rgba: shining(lit, cut(mask, middle)) },
    ];
  });
}

/** The pixels around the row `middle` at the picture's right edge. */
function cut({ width, rgba }: Picture, middle: number): Uint8Array {
  const left = width - RIGHT_MARGIN - WIDTH;
  const out = new Uint8Array(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y++) {
    const from = ((middle - REACH + y) * width + left) * 4;
    out.set(rgba.subarray(from, from + WIDTH * 4), y * WIDTH * 4);
  }

  return out;
}

const toLinear = (value: number): number => (value <= 0.04045 * 255 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
const toSrgb = (light: number): number => Math.round(255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * Math.min(1, light) ** (1 / 2.4) - 0.055));

/** `rgba` with the shine added by the green of `mask`; what is transparent stays so. */
function shining(rgba: Uint8Array, mask: Uint8Array): Uint8Array {
  return rgba.map((value, at) => {
    const channel = at % 4;

    return channel === 3 ? value : toSrgb(toLinear(value) + (SHINE[channel]! * mask[at - channel + 1]!) / 255);
  });
}
