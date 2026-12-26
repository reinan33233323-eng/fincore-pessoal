import { entryValue } from './finance.ts';
import type { FinancialEntry } from './finance.ts';

type Tagged = { tags?: string[] };

/** Who the expense or debt belongs to. Always offered, even before the first use. */
export const FIXED_TAGS = ['Gisele', 'Reinan', 'Reinan e Gisele'];

function cleanTag(text: string) {
  return text.trim().replace(/^#+\s*/, '').replace(/\s+/g, ' ');
}

export function tagKey(text: string) {
  return cleanTag(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}

const FIXED_COLORS: Record<string, { background: string; text: string }> = {
  'reinan': { background: '#2563eb', text: '#ffffff' },
  'gisele': { background: '#db2777', text: '#ffffff' },
  'reinan e gisele': { background: '#fbbf24', text: '#422006' },
};
const OTHER_COLORS = ['#7c3aed', '#c2410c', '#0f766e', '#b91c1c', '#4d7c0f', '#0e7490', '#854d0e', '#475569'];

/** Fixed color for the owners. Other tags always get the same color from their name. */
export function tagColor(tag: string) {
  const key = tagKey(tag);
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return FIXED_COLORS[key] ?? { background: OTHER_COLORS[hash % OTHER_COLORS.length], text: '#ffffff' };
}

/** Keep the spelling of the first occurrence, including accents. */
export function tagOptions(entries: Tagged[]) {
  const names = new Map<string, string>();
  for (const entry of entries) {
    for (const tag of entry.tags ?? []) {
      const key = tagKey(tag);
      if (key && !names.has(key)) names.set(key, cleanTag(tag));
    }
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Include unfinished input on submit, even if the user did not press Enter. */
export function addTags(current: string[], text: string, options: string[]) {
  const tags = [...current];
  const used = new Set(current.map(tagKey));
  for (const part of text.split(/[,\n]/)) {
    const key = tagKey(part);
    if (key && !used.has(key)) {
      tags.push(options.find(name => tagKey(name) === key) ?? cleanTag(part));
      used.add(key);
    }
  }
  return tags;
}

// Empty selection means all entries. An empty string is the "Sem tags" option.
export function matchesTags(entry: Tagged, selected: string[]) {
  if (!selected.length) return true;
  if (!entry.tags?.length) return selected.includes('');
  return entry.tags.some(tag => selected.some(name => tagKey(name) === tagKey(tag)));
}

export function searchTags(entry: Tagged, query: string) {
  const key = tagKey(query);
  return entry.tags?.some(tag => tagKey(tag).includes(key)) ?? false;
}

export type TagTotal = { count: number; expense: number; paid: number; open: number; income: number };

/** Values of the listed entries. An entry with more than one tag counts only once here. */
export function tagTotal(entries: FinancialEntry[]): TagTotal {
  let paid = 0, open = 0, income = 0;
  for (const entry of entries) {
    const cents = Math.round(entryValue(entry) * 100);
    if (entry.kind === 'receita') income += cents;
    else if (entry.status === 'realizado') paid += cents;
    else open += cents;
  }
  return { count: entries.length, expense: (paid + open) / 100, paid: paid / 100, open: open / 100, income: income / 100 };
}
