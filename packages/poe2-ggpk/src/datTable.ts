/**
 * Reads a `.datc64` game table into rows. The file is a row count, the rows at a fixed width, then a variable section
 * the rows point into for strings and arrays. The layout and the reading follow `pathofexile-dat`'s reader (MIT, SnosMe),
 * ported here because its `dat.js` entry did not load under Node before version 16.
 */

import type { TableRow } from './source.js';

/** A column as the table schema describes it: the part of a `dat-schema` column the reader needs. */
export interface DatColumn {
  name: string | null;
  type: string;
  array: boolean;
  interval: boolean;
  /** Other names the column is read by too: a name the toolkit gave it before the schema named it otherwise. */
  aliases?: readonly string[];
}

type Read = (view: DataView, offset: number, variable: Buffer) => unknown;

interface Scalar {
  size: number;
  read: Read;
}

const ROW_COUNT_BYTES = 4;

/** Eight `0xbb` bytes open the variable section. */
const VARIABLE_MARKER = Buffer.alloc(8, 0xbb);
const MIN_FILE_SIZE = ROW_COUNT_BYTES + VARIABLE_MARKER.length;

/** A string ends at four zero bytes: a UTF-16 terminator, padded. */
const STRING_END = Buffer.alloc(4);
const UTF16 = new TextDecoder('utf-16le');

/** A key that points at no row. */
const NULL_KEY = 0xfefefefe;

/** Pointers are 64-bit in a `.datc64`; a table never needs more than the low half. */
const POINTER = 8;

/** An array cell is a length and an offset into the variable section. */
const ARRAY_WIDTH = 2 * POINTER;

function readKey(view: DataView, offset: number): number | null {
  const row = view.getUint32(offset, true);

  return row === NULL_KEY ? null : row;
}

function readString(view: DataView, offset: number, variable: Buffer): string {
  const start = view.getUint32(offset, true);
  let end = variable.indexOf(STRING_END, start);

  // UTF-16 code units are two bytes: zeros found at an odd distance are the tail of one unit and the head of the next.
  while (end !== -1 && (end - start) % 2 !== 0) {
    end = variable.indexOf(STRING_END, end + 1);
  }

  if (end === -1) {
    throw new Error(`a string at ${start} has no end`);
  }

  return UTF16.decode(variable.subarray(start, end));
}

const SCALARS: Record<string, Scalar> = {
  bool: { size: 1, read: (view, offset) => view.getUint8(offset) !== 0 },
  string: { size: POINTER, read: readString },
  i16: { size: 2, read: (view, offset) => view.getInt16(offset, true) },
  u16: { size: 2, read: (view, offset) => view.getUint16(offset, true) },
  i32: { size: 4, read: (view, offset) => view.getInt32(offset, true) },
  u32: { size: 4, read: (view, offset) => view.getUint32(offset, true) },
  f32: { size: 4, read: (view, offset) => view.getFloat32(offset, true) },
  enumrow: { size: 4, read: (view, offset) => view.getInt32(offset, true) },
  row: { size: POINTER, read: readKey },
  // A row index and a second, unused pointer.
  foreignrow: { size: 2 * POINTER, read: readKey },
};

function scalarOf(column: DatColumn): Scalar {
  const scalar = SCALARS[column.type];

  if (!scalar) {
    throw new Error(`unsupported column type "${column.type}"`);
  }

  return scalar;
}

/**
 * A column's width in a row, or null for a type this reader does not know the width of. An array cell is as wide
 * whatever it holds, so a column of arrays is measured even when its elements have no known type.
 */
function columnWidth(column: DatColumn): number | null {
  if (column.array) {
    return ARRAY_WIDTH;
  }

  const scalar = SCALARS[column.type];

  if (!scalar) {
    return null;
  }

  return column.interval ? scalar.size * 2 : scalar.size;
}

interface DatFile {
  rowCount: number;
  rowLength: number;
  fixed: DataView;
  variable: Buffer;
  variableView: DataView;
}

/** The marker's offset, or -1. The rows may hold the same eight bytes by chance: only a hit on a row boundary counts. */
function findVariableSection(data: Buffer, rowCount: number): number {
  let index = data.indexOf(VARIABLE_MARKER);

  while (index !== -1 && rowCount > 0 && index % rowCount !== 0) {
    index = data.indexOf(VARIABLE_MARKER, index + 1);
  }

  return index;
}

function parseDat(bytes: Uint8Array): DatFile {
  if (bytes.byteLength < MIN_FILE_SIZE) {
    throw new Error('the file is too short for a table');
  }

  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rowCount = file.readUInt32LE(0);
  const data = file.subarray(ROW_COUNT_BYTES);
  const boundary = findVariableSection(data, rowCount);

  if (boundary === -1) {
    throw new Error('the file has no variable section');
  }

  // The count comes from the file: rows of no width would be as many empty rows as a corrupt count says.
  if (rowCount > 0 && boundary === 0) {
    throw new Error(`the file counts ${rowCount} rows and holds none`);
  }

  const fixed = data.subarray(0, boundary);
  const variable = data.subarray(boundary);

  return {
    rowCount,
    rowLength: rowCount > 0 ? boundary / rowCount : 0,
    fixed: new DataView(fixed.buffer, fixed.byteOffset, fixed.byteLength),
    variable,
    variableView: new DataView(variable.buffer, variable.byteOffset, variable.byteLength),
  };
}

function readCell(file: DatFile, column: DatColumn, offset: number): unknown {
  const { size, read } = scalarOf(column);

  if (column.array) {
    const length = file.fixed.getUint32(offset, true);
    const start = file.fixed.getUint32(offset + POINTER, true);

    // The length comes from the file too: check it against what is there before making an array of it.
    if (start + length * size > file.variable.byteLength) {
      throw new Error(`an array of ${length} at ${start} runs past the end of the file`);
    }

    return Array.from({ length }, (_, index) => read(file.variableView, start + index * size, file.variable));
  }

  if (column.interval) {
    return [read(file.fixed, offset, file.variable), read(file.fixed, offset + size, file.variable)];
  }

  return read(file.fixed, offset, file.variable);
}

interface PlacedColumn {
  name: string;
  column: DatColumn;
  offset: number;
  width: number;
}

interface Layout {
  /** The named columns whose offset in a row is known. */
  placed: PlacedColumn[];
  /** The named columns from the first one of unknown width on, by name, with that column's type: where they lie is not known. */
  unplaced: Map<string, string>;
  /** The width of all the columns, or null with one of unknown width among them. */
  width: number | null;
}

/**
 * The named columns with their offset in a row. An unnamed column still takes its width, so every one is measured, up to
 * a column of a type this reader does not know the width of: from there on no offset is known.
 */
function placeColumns(columns: readonly DatColumn[]): Layout {
  const placed: PlacedColumn[] = [];
  const unplaced = new Map<string, string>();
  let offset: number | null = 0;
  let blocker = '';

  for (const column of columns) {
    const width = offset === null ? null : columnWidth(column);

    if (offset === null || width === null) {
      blocker ||= column.type;
      offset = null;

      if (column.name) {
        unplaced.set(column.name, blocker);
      }

      continue;
    }

    if (column.name) {
      placed.push({ name: column.name, column, offset, width });

      for (const alias of column.aliases ?? []) {
        placed.push({ name: alias, column, offset, width });
      }
    }

    offset += width;
  }

  return { placed, unplaced, width: offset };
}

/** The placed columns a table read whole gives: those of a type this reader reads. */
function readable(named: Layout['placed']): Layout['placed'] {
  return named.filter((placed) => placed.column.type in SCALARS);
}

/** The named columns whose place in a row is known: the ones {@link readDatRows} can give when asked for by name. */
export function placedColumnNames(columns: readonly DatColumn[]): string[] {
  return placeColumns(columns).placed.map((placed) => placed.name);
}

/** The columns {@link readDatRows} gives for a table read whole, with no `only`. */
export function wholeTableColumns(columns: readonly DatColumn[]): string[] {
  return readable(placeColumns(columns).placed).map((placed) => placed.name);
}

/**
 * The table's rows, each with its `_index` and the named columns of `columns`, in schema order. `only` keeps the listed
 * columns and leaves out the rest, so a column nobody asked for never fails the read. Without it, a column of a type
 * this reader does not know is left out, and so is every column after one whose width it does not know.
 *
 * Columns asked for by name must be read from where they are, so the schema must then be as wide as the row: a patch that
 * inserted or dropped a column moves the ones after it, and they would be read as wrong values.
 *
 * @throws If the file is not a table, a column of `only` is not in `columns`, is of a type this reader does not know or
 * lies after a column of unknown width, a column lies outside the row, or `only` is given and the schema is not as wide as
 * the row: the schema is then for another version of the table.
 */
export function readDatRows(bytes: Uint8Array, columns: readonly DatColumn[], only?: readonly string[]): TableRow[] {
  const file = parseDat(bytes);
  const { placed: named, unplaced, width } = placeColumns(columns);
  const hidden = only?.find((name) => unplaced.has(name));

  if (hidden !== undefined) {
    throw new Error(`column "${hidden}" is at or after a column of type "${unplaced.get(hidden)}", whose width this reader does not know`);
  }

  const missing = only?.find((name) => !named.some((placed) => placed.name === name));

  if (missing !== undefined) {
    throw new Error(`no column "${missing}"`);
  }

  const wanted = only ? named.filter((placed) => only.includes(placed.name)) : readable(named);
  const overflowing = file.rowCount > 0 ? wanted.find((placed) => placed.offset + placed.width > file.rowLength) : undefined;

  if (overflowing) {
    throw new Error(`column "${overflowing.name}" lies outside the ${file.rowLength}-byte row: the schema does not match the table`);
  }

  if (only && file.rowCount > 0 && width !== null && width !== file.rowLength) {
    throw new Error(`the schema's columns take ${width} bytes and a row has ${file.rowLength}: the schema does not match the table`);
  }

  return Array.from({ length: file.rowCount }, (_, index) => {
    const row: TableRow = { _index: index };

    for (const { name, column, offset } of wanted) {
      row[name] = readCell(file, column, index * file.rowLength + offset);
    }

    return row;
  });
}
