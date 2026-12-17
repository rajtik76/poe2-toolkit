/** A table whose shape drifted must fail loud, naming the table and the column, before `undefined` spreads through the build. */

import { describe, expect, it } from 'vitest';

import { assertRequiredRows } from '../../src/assertRequiredRows';

interface Row { Name: string; Value: number }

describe('assertRequiredRows', () => {
  it('returns the rows untouched when every required field is there', () => {
    const rows = [{ Name: 'a', Value: 0 }, { Name: 'b', Value: 2 }];

    expect(assertRequiredRows<Row>(rows, 'Things', ['Name', 'Value'])).toBe(rows);
  });

  it('accepts a falsy value: only a missing field counts', () => {
    expect(() => assertRequiredRows<Row>([{ Name: '', Value: 0 }], 'Things', ['Name', 'Value'])).not.toThrow();
  });

  it('names the table and the field of a row that lacks one', () => {
    expect(() => assertRequiredRows<Row>([{ Name: 'a', Value: 1 }, { Name: 'b' }], 'Things', ['Name', 'Value'])).toThrow(
      'malformed "Things" row: missing required field "Value"',
    );
  });
});
