/** Main script named by a page. It changes on every published version. */
export const pageVersion = (html: string) => html.match(/assets\/index-[\w-]+\.js/)?.[0] ?? '';

/** Never reload over an open window or something being typed. */
export function isBusy(page: Document) {
  if (page.querySelector('[role="dialog"], [role="alertdialog"], .fc-overlay')) return true;
  if (page.activeElement?.matches('input, select, textarea')) return true;
  return [...page.querySelectorAll<HTMLInputElement>('form input:not([type="date"]):not([type="checkbox"]):not([type="radio"]), form textarea')].some(field => field.value.trim() !== '');
}

const KEY = 'fincore-pessoal.versao-tentada';
/** Checks for a new version when the app opens or comes back to the screen. */
export function startAutoUpdate() {
  const running = pageVersion([...document.scripts].map(script => script.src).join(' '));
  if (!running) return;
  let checking = false;
  const check = async () => {
    if (checking || document.visibilityState === 'hidden') return;
    checking = true;
    try {
      // "reload" also replaces the copy the phone had stored.
      const response = await fetch(location.pathname, { cache: 'reload' });
      const latest = response.ok ? pageVersion(await response.text()) : '';
      // Each version is tried once, so a stubborn cache can never cause a loop.
      if (latest && latest !== running && sessionStorage.getItem(KEY) !== latest && !isBusy(document)) {
        sessionStorage.setItem(KEY, latest);
        location.reload();
      }
    } catch { /* sem internet: tenta na próxima abertura */ } finally { checking = false; }
  };
  void check();
  document.addEventListener('visibilitychange', () => void check());
  window.addEventListener('pageshow', event => { if (event.persisted) void check(); });
}
