import { useId, useRef, useState } from 'react';
import { Plus, Tag, X } from 'lucide-react';
import { addTags, matchesTags, tagColor, tagKey, tagTotal } from '../lib/entryTags';
import { fmt } from './shared';
import { Popover, PopoverTrigger, PopoverContent } from './components/ui/popover';

const chipStyle = (tag: string) => ({ backgroundColor: tagColor(tag).background, color: tagColor(tag).text });
const Dot = ({ tag }: { tag: string }) => <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: tagColor(tag).background }}/>;
const chip = 'inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold leading-tight shadow-sm';

export function TagChips({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return <span className="inline-flex max-w-full flex-wrap gap-1">
    {tags.map(tag => <span key={tag} className={chip} style={chipStyle(tag)}><span className="break-all">{tag}</span></span>)}
  </span>;
}

/** Colored edge that makes tagged rows easy to scan. The parent row must be positioned. */
export function TagStripe({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return <span aria-hidden="true" className="absolute inset-y-1.5 left-0 flex w-1 flex-col overflow-hidden rounded-full">
    {tags.map(tag => <span key={tag} className="flex-1" style={{ backgroundColor: tagColor(tag).background }}/>)}
  </span>;
}

export function useEntryTags(options: string[], initial: string[] = []) {
  const [selected, setSelected] = useState(initial);
  const [draft, setDraft] = useState('');
  return {
    values: addTags(selected, draft, options),
    reset: () => { setSelected([]); setDraft(''); },
    picker: { selected, setSelected, draft, setDraft, options },
  };
}

export function TagPicker({ selected, setSelected, draft, setDraft, options }: ReturnType<typeof useEntryTags>['picker']) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(false);
  const suggestions = options.filter(name =>
    tagKey(name).includes(tagKey(draft)) && !selected.some(tag => tagKey(tag) === tagKey(name))
  ).slice(0, 6);
  const add = (text: string) => {
    setSelected(addTags(selected, text, options));
    setDraft('');
    input.current?.focus();
  };
  const change = (text: string) => {
    const last = text.lastIndexOf(',');
    if (last >= 0) setSelected(addTags(selected, text.slice(0, last), options));
    setDraft(text.slice(last + 1));
  };
  return <div onFocus={() => setActive(true)} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setActive(false);
  }}>
    <label htmlFor={id} className="block text-xs font-bold">Tags <span className="font-normal text-zinc-500">(opcional)</span></label>
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-xl border bg-zinc-50 p-2 focus-within:ring-1 focus-within:ring-zinc-600">
      {selected.map(tag => <button key={tag} type="button" aria-label={`Remover tag ${tag}`}
        className={`${chip} min-h-7 hover:brightness-95`} style={chipStyle(tag)} onClick={() => setSelected(selected.filter(name => name !== tag))}>
        <span className="break-all">{tag}</span><X size={13} className="shrink-0"/>
      </button>)}
      <input id={id} ref={input} value={draft} autoComplete="off" enterKeyHint="done" placeholder="Digite ou escolha uma tag"
        className="min-w-0 flex-1 basis-40 bg-transparent px-1 py-1 text-base font-normal outline-none sm:text-sm"
        onChange={event => change(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            add(draft);
          }
        }}/>
      <button type="button" aria-label="Adicionar tag" title="Adicionar tag" disabled={!tagKey(draft)}
        onClick={() => add(draft)} className="ml-auto rounded-lg bg-zinc-900 p-2 text-white disabled:bg-zinc-200 disabled:text-zinc-500">
        <Plus size={16}/>
      </button>
    </div>
    {active && <p className="mt-1.5 text-xs text-zinc-500">Use o botão + ou Enter para adicionar mais de uma tag.</p>}
    {active && suggestions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">
      {suggestions.map(tag => <button type="button" key={tag} onMouseDown={event => event.preventDefault()}
        onClick={() => add(tag)} className="inline-flex max-w-full items-center gap-1.5 break-all rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
        <Dot tag={tag}/>{tag}
      </button>)}
    </div>}
  </div>;
}

/** Values of the filtered tags. Only appears while a tag is selected. */
export function TagTotals({ entries, selected, period }: { entries: any[]; selected: string[]; period: string }) {
  if (!selected.length) return null;
  const total = tagTotal(entries);
  const onlyIncome = total.expense === 0 && total.income > 0;
  return <div role="status" aria-label="Total das tags filtradas" className="fc-menu mt-3 rounded-2xl bg-zinc-50 px-4 py-3 ring-1 ring-zinc-200/70">
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          {selected.map(tag => tag ? <span key={tag} className={chip} style={chipStyle(tag)}>{tag}</span> : <span key="" className={`${chip} bg-zinc-200 text-zinc-700`}>Sem tags</span>)}
          <span>{period} · {total.count} {total.count === 1 ? 'item' : 'itens'}</span>
        </p>
        <p className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums">{fmt(onlyIncome ? total.income : total.expense)}</p>
      </div>
      {!onlyIncome && <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-500">
        <div><dt>Pago</dt><dd className="text-sm font-semibold tabular-nums text-emerald-600">{fmt(total.paid)}</dd></div>
        <div><dt>Falta pagar</dt><dd className="text-sm font-semibold tabular-nums text-red-600">{fmt(total.open)}</dd></div>
        {total.income > 0 && <div><dt>Receitas</dt><dd className="text-sm font-semibold tabular-nums text-zinc-900">{fmt(total.income)}</dd></div>}
      </dl>}
    </div>
    {selected.length > 1 && <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-zinc-200/70 pt-2.5 text-xs">
      {selected.map(tag => {
        const own = tagTotal(entries.filter(entry => matchesTags(entry, [tag])));
        return <li key={tag} className="flex items-center gap-1.5">{tag && <Dot tag={tag}/>}<span className="text-zinc-600">{tag || 'Sem tags'}</span><b className="tabular-nums">{fmt(own.expense || own.income)}</b></li>;
      })}
    </ul>}
  </div>;
}

type FilterProps = { options: string[]; selected: string[]; onChange: (tags: string[]) => void };

export function TagFilter({ options, selected, onChange }: FilterProps) {
  const [search, setSearch] = useState('');
  const names = [...options];
  for (const tag of selected) {
    if (tag && !names.some(name => tagKey(name) === tagKey(tag))) names.push(tag);
  }
  const query = tagKey(search);
  const matches = names.filter(tag => tagKey(tag).includes(query));
  return <Popover onOpenChange={() => setSearch('')}>
    <PopoverTrigger asChild>
      <button type="button" aria-label="Filtrar por tags"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${selected.length ? 'bg-teal-800 text-white' : 'text-zinc-600 hover:bg-white'}`}>
        <Tag size={14}/>
        <span className="max-w-28 truncate">
          {selected.length === 1 ? (selected[0] || 'Sem tags') : selected.length ? `Tags (${selected.length})` : 'Tags'}
        </span>
      </button>
    </PopoverTrigger>
    <PopoverContent aria-label="Filtro de tags" collisionPadding={12} className="max-h-[var(--radix-popover-content-available-height)] max-w-[90vw] overflow-y-auto rounded-2xl border-zinc-200 bg-white p-3 text-sm text-zinc-900 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <strong>Qualquer uma das tags</strong>
        <button type="button" onClick={() => onChange([])} className="p-1 text-xs font-medium text-teal-800">Limpar tags</button>
      </div>
      {names.length > 5 && <input type="search" aria-label="Buscar tag" placeholder="Buscar tag" value={search}
        onChange={event => setSearch(event.target.value)} className="mt-2 w-full rounded-lg border border-zinc-200 p-2"/>}
      <div className="mt-1 max-h-56 overflow-y-auto">
        {(query ? matches : ['', ...matches]).map(tag => {
          const checked = selected.some(name => tagKey(name) === tagKey(tag));
          return <label key={tag} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-zinc-50">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-teal-700" checked={checked}
              onChange={() => onChange(checked ? selected.filter(name => tagKey(name) !== tagKey(tag)) : [...selected, tag])}/>
            {tag && <Dot tag={tag}/>}<span className="break-all">{tag || 'Sem tags'}</span>
          </label>;
        })}
      </div>
      {!names.length && <p className="p-2 text-xs text-zinc-500">Adicione tags ao criar ou editar um lançamento.</p>}
      {query && !matches.length && <p className="p-2 text-xs text-zinc-500">Nenhuma tag encontrada.</p>}
    </PopoverContent>
  </Popover>;
}
