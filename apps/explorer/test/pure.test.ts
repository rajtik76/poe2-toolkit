import { describe, expect, it } from 'vitest';
import { JSON_GRAMMAR, tokenize, TS_GRAMMAR } from '../src/inspector/tokens';
import type { Token } from '../src/inspector/tokens';
import { codeSample } from '../src/tree/codeSample';
import { readSelectedNode, withSelectedNode } from '../src/tree/urlState';
import { clampWidth, DETAIL_WIDTH } from '../src/ui/panelWidth';
import { rowOffsets, visibleRange, visibleRows } from '../src/ui/virtualRange';

describe('tokenize', () => {
  const kinds = (tokens: Token[], kind: Token['kind']) => tokens.filter((token) => token.kind === kind).map((token) => token.text);

  it('colours JSON keys, strings, numbers and literals, and loses no text', () => {
    const json = JSON.stringify({ name: 'a "b"', x: -1.5e3, ok: true, none: null, list: [1] }, null, 2);
    const tokens = tokenize(json, JSON_GRAMMAR);

    expect(tokens.map((token) => token.text).join('')).toBe(json);
    expect(kinds(tokens, 'key')).toEqual(['"name"', '"x"', '"ok"', '"none"', '"list"']);
    expect(kinds(tokens, 'string')).toEqual(['"a \\"b\\""']);
    expect(kinds(tokens, 'number')).toEqual(['-1500', '1']);
    expect(kinds(tokens, 'literal')).toEqual(['true', 'null']);
  });

  it('colours TypeScript keywords, strings, calls, numbers and comments', () => {
    const code = "import { a } from 'pkg';\n// note\nconst n = f(52, \"s\", true); // tail";
    const tokens = tokenize(code, TS_GRAMMAR);

    expect(tokens.map((token) => token.text).join('')).toBe(code);
    expect(kinds(tokens, 'keyword')).toEqual(['import', 'from', 'const']);
    expect(kinds(tokens, 'string')).toEqual(["'pkg'", '"s"']);
    expect(kinds(tokens, 'comment')).toEqual(['// note', '// tail']);
    expect(kinds(tokens, 'call')).toEqual(['f']);
    expect(kinds(tokens, 'number')).toEqual(['52']);
    expect(kinds(tokens, 'literal')).toEqual(['true']);
  });

  it('handles text with no tokens and a token at the very end', () => {
    expect(tokenize('[]', JSON_GRAMMAR)).toEqual([{ kind: 'plain', text: '[]' }]);
    expect(tokenize('42', JSON_GRAMMAR)).toEqual([{ kind: 'number', text: '42' }]);
  });
});

describe('clampWidth', () => {
  it('keeps a width inside the panel range and rounds it', () => {
    expect(clampWidth(100, DETAIL_WIDTH)).toBe(DETAIL_WIDTH.min);
    expect(clampWidth(5000, DETAIL_WIDTH)).toBe(DETAIL_WIDTH.max);
    expect(clampWidth(500.4, DETAIL_WIDTH)).toBe(500);
  });
});

describe('visibleRows', () => {
  it('finds the rows in view among rows of their own heights, with the overscan', () => {
    const offsets = rowOffsets([20, 40, 20, 60, 20]);

    expect(offsets).toEqual([0, 20, 60, 80, 140, 160]);
    expect(visibleRows({ scrollTop: 0, height: 50, offsets, overscan: 0 })).toEqual({ start: 0, end: 2 });
    expect(visibleRows({ scrollTop: 70, height: 20, offsets, overscan: 1 })).toEqual({ start: 1, end: 5 });
    expect(visibleRows({ scrollTop: 150, height: 100, offsets, overscan: 0 })).toEqual({ start: 4, end: 5 });
    expect(visibleRows({ scrollTop: 0, height: 100, offsets: rowOffsets([]), overscan: 2 })).toEqual({ start: 0, end: 0 });
  });
});

describe('visibleRange', () => {
  it('covers the rows in view plus the overscan, clamped to the list', () => {
    expect(visibleRange({ scrollTop: 0, height: 100, rowHeight: 20, count: 50, overscan: 2 })).toEqual({ start: 0, end: 7 });
    expect(visibleRange({ scrollTop: 200, height: 100, rowHeight: 20, count: 50, overscan: 2 })).toEqual({ start: 8, end: 17 });
    expect(visibleRange({ scrollTop: 950, height: 100, rowHeight: 20, count: 50, overscan: 2 })).toEqual({ start: 45, end: 50 });
  });
});

describe('url state', () => {
  it('reads a numeric node id and ignores anything else', () => {
    expect(readSelectedNode('?node=52847')).toBe(52847);
    expect(readSelectedNode('?node=abc')).toBeNull();
    expect(readSelectedNode('')).toBeNull();
  });

  it('sets and drops the node, keeping other parameters', () => {
    expect(withSelectedNode('https://x.test/?a=1', 12)).toBe('https://x.test/?a=1&node=12');
    expect(withSelectedNode('https://x.test/?a=1&node=12', null)).toBe('https://x.test/?a=1');
  });
});

describe('codeSample', () => {
  it('names the node, the patch and the allocation', () => {
    const code = codeSample(300, '1.0.0.2', { classId: 0, allocated: [] });

    expect(code).toContain("const patch = '1.0.0.2';");
    // The tables first, decoded once per patch, then the source over them.
    expect(code).toContain('await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });');
    expect(code).toContain("import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';");
    expect(code).toContain('normalizeGggTree(raw, patch)');
    expect(code).toContain('raw.nodes[300]');
    expect(code).toContain('passiveNode(data, 300, allocation)');
    expect(code).toContain('{"classId":0,"allocated":[]}');
    expect(code).not.toContain('masteryEffects');
    expect(codeSample(300, '1.0.0.2', { classId: 0, allocated: [] }, true)).toContain(
      'scene.masteryEffects.find((e) => e.skill === 300)',
    );
  });
});
