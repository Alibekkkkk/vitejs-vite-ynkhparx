// Writing and question prompts can contain a data table typed as lines such as "Mode | 2015 | 2025".
export type PromptBlock = { kind: 'text'; text: string } | { kind: 'table'; header: string[]; rows: string[][] };

const cellsOf = (line: string) => line.includes(' | ') ? line.split('|').map(cell => cell.trim()) : null;

export function splitPromptTables(text: string): PromptBlock[] {
  const lines = String(text || '').split(/\r?\n/);
  const blocks: PromptBlock[] = [];
  let plain: string[] = [];
  const flush = () => {
    const joined = plain.join('\n').replace(/^\n+|\n+$/g, '');
    if (joined) blocks.push({ kind: 'text', text: joined });
    plain = [];
  };
  for (let index = 0; index < lines.length;) {
    const first = cellsOf(lines[index]);
    const rows: string[][] = [];
    while (first && index + rows.length < lines.length) {
      const cells = cellsOf(lines[index + rows.length]);
      if (!cells || cells.length !== first.length) break;
      rows.push(cells);
    }
    // A header and at least one row make a table; anything else stays ordinary text.
    if (rows.length >= 2) {
      flush();
      blocks.push({ kind: 'table', header: rows[0], rows: rows.slice(1) });
      index += rows.length;
    } else {
      plain.push(lines[index]);
      index += 1;
    }
  }
  flush();
  return blocks;
}
