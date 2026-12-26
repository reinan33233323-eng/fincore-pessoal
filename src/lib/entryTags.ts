type Tagged = { tags?: string[] };

function cleanTag(text: string) {
  return text.trim().replace(/^#+\s*/, '').replace(/\s+/g, ' ');
}

export function tagKey(text: string) {
  return cleanTag(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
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
