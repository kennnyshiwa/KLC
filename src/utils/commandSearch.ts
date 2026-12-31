export interface SearchableCommand {
  label: string;
  group: string;
  subtitle?: string;
  keywords: string;
  template?: { name: string; keywords?: string[] };
}

const wordsOf = (text: string): string[] =>
  text.toLowerCase().match(/[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*[+?]?/gu) ?? [];

const singular = (word: string): string =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

const sameWord = (a: string, b: string): boolean => a === b || singular(a) === singular(b);

function isSubsequence(query: string, text: string): boolean {
  let i = 0;
  for (const ch of text) {
    if (ch === query[i]) i++;
    if (i === query.length) return true;
  }
  return i === query.length;
}

function coreName(item: SearchableCommand): string {
  if (item.template) return item.template.name;
  return item.label.replace(/^(Load Preset: |Mini-Tour: )/, '');
}

function aliasesOf(item: SearchableCommand): string[] {
  if (item.template) return (item.template.keywords ?? []).flatMap(wordsOf);
  return wordsOf(item.keywords);
}

function tokenScore(item: SearchableCommand, tok: string): number {
  const label = item.label.toLowerCase();
  const core = coreName(item).toLowerCase();
  const paren = core.indexOf('(');
  const main = paren >= 0 ? core.slice(0, paren) : core;
  const mainWords = wordsOf(main);
  const labelWords = wordsOf(label);
  const aliases = aliasesOf(item);

  let score = 0;
  if (mainWords.some((w) => sameWord(w, tok))) {
    score = 980;
  } else if (labelWords.some((w) => sameWord(w, tok))) {
    score = 900;
  }

  const aliasIndex = aliases.findIndex((w) => sameWord(w, tok));
  if (aliasIndex === 0) {
    score += score ? 60 : 950;
  } else if (aliasIndex > 0) {
    score += score ? 10 : 850;
  } else if (score === 0) {
    if (labelWords.some((w) => w.startsWith(tok))) score = 800;
    else if (aliases.some((w) => w.startsWith(tok))) score = 750;
    else if (label.includes(tok)) score = 600;
    else if (item.keywords.toLowerCase().includes(tok)) score = 550;
    else if (`${item.subtitle ?? ''} ${item.group}`.toLowerCase().includes(tok)) score = 500;
    else if (tok.length > 1 && isSubsequence(tok, label)) score = 100;
  }
  return score;
}

export function rankCommands<T extends SearchableCommand>(items: T[], query: string): T[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return items;
  const tokens = q.split(' ');
  if (tokens.length === 0) return items;

  return items
    .map((item, index) => {
      let score = 0;
      for (const tok of tokens) {
        const s = tokenScore(item, tok);
        if (s === 0) return { item, index, score: 0 };
        score += s;
      }
      score /= tokens.length;

      const label = item.label.toLowerCase();
      const core = coreName(item).toLowerCase();
      if (label === q || core === q) score += 1000;
      else if (tokens.length > 1 && (core.startsWith(q) || label.startsWith(q))) score += 100;
      else if (core.split('(')[0]!.trim().startsWith(q + ' ')) score += 30;

      if (item.group === 'Tours') score -= 40;
      else if (item.group === 'Presets') score -= 15;
      else if (item.group === 'Change Shape') score -= 5;

      return { item, index, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}
