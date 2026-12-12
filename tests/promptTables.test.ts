import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPromptTables } from '../src/promptTables.ts';

test('pipe-separated lines become one table between the surrounding text', () => {
  const blocks = splitPromptTables('Intro.\n\nMode | 2015 | 2025\nBus | 34% | 29%\nCar | 41% | 32%\n\nSummarise.');
  assert.deepEqual(blocks.map(block => block.kind), ['text', 'table', 'text']);
  assert.deepEqual(blocks[1], { kind: 'table', header: ['Mode', '2015', '2025'], rows: [['Bus', '34%', '29%'], ['Car', '41%', '32%']] });
});

test('a single line with a bar, or ordinary text, is not a table', () => {
  assert.deepEqual(splitPromptTables('Choose A | B today.'), [{ kind: 'text', text: 'Choose A | B today.' }]);
  assert.deepEqual(splitPromptTables('Line one.\nLine two.'), [{ kind: 'text', text: 'Line one.\nLine two.' }]);
});
