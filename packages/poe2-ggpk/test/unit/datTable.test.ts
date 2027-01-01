/** Offline unit test for the `.datc64` reader, on tables built by hand. */

import { describe, expect, it } from 'vitest';

import { readDatRows } from '../../src/datTable';
import type { DatColumn } from '../../src/datTable';

const MARKER = Buffer.alloc(8, 0xbb);
const NULL_KEY = 0xfefefefe;

/** The variable section starts at its marker, so the first byte after it is at offset 8. */
const VARIABLE_START = MARKER.length;

function column(name: string | null, type: string, flags: { array?: boolean; interval?: boolean } = {}): DatColumn {
  return { name, type, array: flags.array ?? false, interval: flags.interval ?? false };
}

function dat(rowCount: number, fixed: Buffer, variable: Buffer = Buffer.alloc(0)): Uint8Array {
  const count = Buffer.alloc(4);
  count.writeUInt32LE(rowCount);

  return Buffer.concat([count, fixed, MARKER, variable]);
}

function u32(...values: number[]): Buffer {
  const buffer = Buffer.alloc(values.length * 4);
  values.forEach((value, index) => buffer.writeUInt32LE(value, index * 4));

  return buffer;
}

function i32(...values: number[]): Buffer {
  const buffer = Buffer.alloc(values.length * 4);
  values.forEach((value, index) => buffer.writeInt32LE(value, index * 4));

  return buffer;
}

/** A 64-bit pointer or length: the low half and four zero bytes. */
function pointer(value: number): Buffer {
  return u32(value, 0);
}

function utf16(text: string): Buffer {
  return Buffer.concat([Buffer.from(text, 'utf16le'), Buffer.alloc(4)]);
}

describe('readDatRows', () => {
  it('reads every scalar type and skips an unnamed column by its width', () => {
    const i16 = Buffer.alloc(2);
    i16.writeInt16LE(-2);
    const u16 = Buffer.alloc(2);
    u16.writeUInt16LE(65535);
    const f32 = Buffer.alloc(4);
    f32.writeFloatLE(1.5);

    const fixed = Buffer.concat([
      Buffer.from([1]),
      i16,
      u16,
      i32(-3),
      u32(4_000_000_000),
      f32,
      i32(7),
      u32(99),
      pointer(5),
      pointer(NULL_KEY),
      pointer(9),
      pointer(0),
      pointer(NULL_KEY),
      pointer(0),
    ]);
    const columns = [
      column('Flag', 'bool'),
      column('Short', 'i16'),
      column('Word', 'u16'),
      column('Int', 'i32'),
      column('Big', 'u32'),
      column('Float', 'f32'),
      column('Kind', 'enumrow'),
      column(null, 'u32'),
      column('Self', 'row'),
      column('NoSelf', 'row'),
      column('Other', 'foreignrow'),
      column('NoOther', 'foreignrow'),
    ];

    expect(readDatRows(dat(1, fixed), columns)).toEqual([
      { _index: 0, Flag: true, Short: -2, Word: 65535, Int: -3, Big: 4_000_000_000, Float: 1.5, Kind: 7, Self: 5, NoSelf: null, Other: 9, NoOther: null },
    ]);
  });

  it('numbers the rows and reads each at its own offset', () => {
    const rows = readDatRows(dat(3, i32(10, 20, 30)), [column('Value', 'i32')]);

    expect(rows).toEqual([
      { _index: 0, Value: 10 },
      { _index: 1, Value: 20 },
      { _index: 2, Value: 30 },
    ]);
  });

  it('reads a column by an alias of its too, asked for by it or read whole', () => {
    const columns = [{ ...column('Value', 'i32'), aliases: ['Old'] }];

    expect(readDatRows(dat(1, i32(7)), columns, ['Old'])).toEqual([{ _index: 0, Old: 7 }]);
    expect(readDatRows(dat(1, i32(7)), columns)).toEqual([{ _index: 0, Value: 7, Old: 7 }]);
  });

  it('reads a string, also one whose last code unit ends in a zero byte', () => {
    // "A" is 41 00: with the terminator behind it, the first four zero bytes start one byte early.
    const first = utf16('A');
    const variable = Buffer.concat([first, utf16('Hi Ā')]);
    const fixed = Buffer.concat([pointer(VARIABLE_START), pointer(VARIABLE_START + first.length)]);

    expect(readDatRows(dat(1, fixed, variable), [column('One', 'string'), column('Two', 'string')])).toEqual([{ _index: 0, One: 'A', Two: 'Hi Ā' }]);
  });

  it('rejects a string with no terminator', () => {
    const columns = [column('Text', 'string')];

    expect(() => readDatRows(dat(1, pointer(VARIABLE_START), Buffer.from('A', 'utf16le')), columns)).toThrow('a string at 8 has no end');
    // The only four zero bytes sit at an odd distance, and nothing follows them.
    expect(() => readDatRows(dat(1, pointer(VARIABLE_START), Buffer.from([0x41, 0, 0, 0, 0])), columns)).toThrow('a string at 8 has no end');
  });

  it('reads arrays of numbers, keys and strings, and an empty one', () => {
    const numbers = i32(1, -2, 3);
    const keys = Buffer.concat([pointer(4), pointer(0), pointer(NULL_KEY), pointer(0)]);
    const textAt = VARIABLE_START + numbers.length + keys.length + 16;
    const strings = Buffer.concat([pointer(textAt), pointer(textAt + utf16('ab').length)]);
    const variable = Buffer.concat([numbers, keys, strings, utf16('ab'), utf16('c')]);
    const fixed = Buffer.concat([
      pointer(3),
      pointer(VARIABLE_START),
      pointer(2),
      pointer(VARIABLE_START + numbers.length),
      pointer(2),
      pointer(VARIABLE_START + numbers.length + keys.length),
      pointer(0),
      pointer(0),
    ]);
    const columns = [
      column('Numbers', 'i32', { array: true }),
      column('Keys', 'foreignrow', { array: true }),
      column('Names', 'string', { array: true }),
      column('None', 'u16', { array: true }),
    ];

    expect(readDatRows(dat(1, fixed, variable), columns)).toEqual([{ _index: 0, Numbers: [1, -2, 3], Keys: [4, null], Names: ['ab', 'c'], None: [] }]);
  });

  it('reads an interval as its two ends', () => {
    expect(readDatRows(dat(1, i32(-5, 12)), [column('Range', 'i32', { interval: true })])).toEqual([{ _index: 0, Range: [-5, 12] }]);
  });

  it('returns no rows for an empty table', () => {
    expect(readDatRows(dat(0, Buffer.alloc(0)), [column('Value', 'i32')])).toEqual([]);
  });

  it('takes the marker on a row boundary, not the same bytes inside a row', () => {
    // Three 4-byte rows; the first holds eight 0xbb bytes from offset 1, which is no multiple of the row count.
    const fixed = Buffer.concat([Buffer.from([0]), Buffer.alloc(8, 0xbb), Buffer.alloc(3)]);
    const rows = readDatRows(dat(3, fixed), [column('Value', 'u32')]);

    expect(rows.map((row) => row._index)).toEqual([0, 1, 2]);
    expect(rows[2]).toEqual({ _index: 2, Value: 0xbb });
  });

  it('rejects a file that is no table', () => {
    expect(() => readDatRows(new Uint8Array(11), [])).toThrow('the file is too short for a table');
    expect(() => readDatRows(Buffer.concat([u32(1), Buffer.alloc(16)]), [])).toThrow('the file has no variable section');
    // The marker is there, but one byte in: with two rows that is no row boundary.
    expect(() => readDatRows(Buffer.concat([u32(2), Buffer.from([0]), MARKER]), [])).toThrow('the file has no variable section');
  });

  it('keeps only the listed columns, in schema order', () => {
    const columns = [column('A', 'i32'), column('B', 'i32'), column('C', 'i32')];

    expect(readDatRows(dat(1, i32(1, 2, 3)), columns, ['C', 'A'])).toEqual([{ _index: 0, A: 1, C: 3 }]);
  });

  it('rejects a listed column the schema does not name', () => {
    expect(() => readDatRows(dat(1, i32(1)), [column('A', 'i32'), column(null, 'i32')], ['A', 'B'])).toThrow('no column "B"');
  });

  it('leaves out an array of an unknown element type, unless it is asked for', () => {
    const fixed = Buffer.concat([pointer(1), pointer(VARIABLE_START), i32(6)]);
    const columns = [column('Mystery', 'array', { array: true }), column('Value', 'i32')];

    expect(readDatRows(dat(1, fixed), columns)).toEqual([{ _index: 0, Value: 6 }]);
    expect(() => readDatRows(dat(1, fixed), columns, ['Mystery'])).toThrow('unsupported column type "array"');
  });

  it('rejects an array that runs past the end of the file', () => {
    const fixed = Buffer.concat([pointer(4_000_000_000), pointer(VARIABLE_START)]);

    expect(() => readDatRows(dat(1, fixed, i32(1, 2)), [column('Numbers', 'i32', { array: true })])).toThrow(
      'an array of 4000000000 at 8 runs past the end of the file',
    );
  });

  it('rejects a row count with no rows behind it', () => {
    expect(() => readDatRows(dat(4_000_000_000, Buffer.alloc(0)), [])).toThrow('the file counts 4000000000 rows and holds none');
  });

  it('reads the columns before one of a type it does not know, and leaves that one and the rest out', () => {
    // The u64's width is not known, so where C lies is not known either.
    const columns = [column('A', 'i32'), column('Huge', 'u64'), column('C', 'i32')];
    const bytes = dat(1, Buffer.concat([i32(7), Buffer.alloc(8), i32(9)]));

    expect(readDatRows(bytes, columns)).toEqual([{ _index: 0, A: 7 }]);
    expect(readDatRows(bytes, columns, ['A'])).toEqual([{ _index: 0, A: 7 }]);
  });

  it('rejects a listed column at or after one of a type it does not know', () => {
    const columns = [column('A', 'i32'), column(null, 'u64'), column('C', 'i32'), column('D', 'i32')];
    const bytes = dat(1, Buffer.concat([i32(7), Buffer.alloc(8), i32(9, 10)]));

    expect(() => readDatRows(bytes, columns, ['C'])).toThrow('column "C" is at or after a column of type "u64", whose width this reader does not know');
    expect(() => readDatRows(bytes, columns, ['D'])).toThrow('column "D" is at or after a column of type "u64"');
    expect(() => readDatRows(dat(1, Buffer.alloc(8)), [column('Huge', 'u64')], ['Huge'])).toThrow('column "Huge" is at or after a column of type "u64"');
  });

  it('rejects a schema that is wider than the row', () => {
    const columns = [column('A', 'i32'), column('B', 'i32')];

    expect(() => readDatRows(dat(1, i32(1)), columns)).toThrow('column "B" lies outside the 4-byte row: the schema does not match the table');
  });

  it('rejects columns asked for by name under a schema that is not as wide as the row: they may lie elsewhere', () => {
    const columns = [column('A', 'i32'), column('B', 'i32')];

    expect(() => readDatRows(dat(1, i32(1)), columns, ['A'])).toThrow("the schema's columns take 8 bytes and a row has 4: the schema does not match the table");
    expect(() => readDatRows(dat(1, i32(1, 2, 3)), columns, ['A'])).toThrow("the schema's columns take 8 bytes and a row has 12");
    // Read whole, a table the schema names only the beginning of gives what is named; one without rows has no width.
    expect(readDatRows(dat(1, i32(1, 2, 3)), columns)).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(readDatRows(dat(0, i32()), columns, ['A'])).toEqual([]);
  });
});
