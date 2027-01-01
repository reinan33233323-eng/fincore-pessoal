const pad = (value: number) => String(value).padStart(2, '0');

/** Só aceita AAAA-MM de verdade. Ao digitar o ano, o navegador passa por 0002, 0020… */
export const isMonthKey = (value: string) => /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(value);

export function shiftMonthKey(month: string, by: number) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + by;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** Anos da lista: cinco para trás e cinco para a frente, sempre com o ano escolhido. */
export function yearOptions(month: string, thisYear: number) {
  const chosen = Number(month.slice(0, 4));
  const from = Math.min(thisYear - 5, chosen), to = Math.max(thisYear + 5, chosen);
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}
