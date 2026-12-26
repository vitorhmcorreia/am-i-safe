import { printable } from '../core/hidden.ts';
import type { Found, ReadResult } from '../core/read.ts';
import { pickLanguage, type Language } from '../i18n/index.ts';
import { renderChoice } from './choice.ts';
import { el, refill, Translator } from './dom.ts';
import { HAS_LINK, read, type Incoming } from './html.ts';
import { errorText, renderReport } from './report.ts';

export interface CheckerOptions {
  openWith?: (href: string) => string;
  /** Android only: the app reads the clipboard itself, because web views refuse to. */
  pasteWith?: string;
  /**
   * Android only: accept what to check in the page address, after `#link=`. Elsewhere that would leave the link in the
   * browser's permanent history, which keeps an address even after the page has replaced it.
   */
  fromAddress?: boolean;
  /** Remembered between visits. Kept out of the way when storage is blocked. */
  language?: Language;
}

/** What is on screen. The browser holds it with the open tab, so Back, Forward and reload work; it isn't in the history list. */
interface Step {
  links: Found[];
  leftOut: number;
  /** Part of the message was too long to read. */
  cut?: boolean;
  /** Pieces that look like a link and couldn't be read. */
  unread?: string[];
  unreadMore?: number;
  /** Which link the report is about; null while the person is choosing. */
  at: number | null;
}

/** The form, the list of links and the report, shared by the website, the extension and the Android app. */
export class Checker {
  readonly t: Translator;
  readonly #form: HTMLFormElement;
  readonly #input: HTMLTextAreaElement;
  readonly #error: HTMLElement;
  readonly #output: HTMLElement;
  readonly #options: CheckerOptions;

  constructor(root: HTMLElement, options: CheckerOptions = {}) {
    this.#options = options;
    this.t = new Translator(options.language ?? savedLanguage() ?? pickLanguage(navigator.languages));
    const { t } = this;

    this.#input = el('textarea', { id: 'link', rows: '2', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: t.text('input.placeholder'), 'aria-describedby': 'link-error' });
    this.#error = el('p', { id: 'link-error', class: 'error', role: 'alert' });
    this.#form = el(
      'form',
      { class: 'checker', novalidate: true },
      el('label', { for: 'link' }, t.text('input.label')),
      this.#input,
      this.#error,
      el('div', { class: 'checker-actions' }, el('button', { type: 'submit', class: 'button button-main' }, t.text('input.check')), this.#pasteButton()),
    );
    this.#output = el('div', { class: 'output' });
    const again = el('button', { type: 'button', class: 'again', onclick: () => this.#restart() }, t.text('action.new'));
    refill(root, this.#form, again, this.#output);

    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.check({ text: this.#input.value });
    });
    this.#input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        this.check({ text: this.#input.value });
      }
    });
    this.#input.addEventListener('paste', (event) => this.#onPaste(event));
    if (options.fromAddress) addEventListener('hashchange', () => this.#readAddress());
    addEventListener('popstate', (event) => this.#restore(event.state as Step | null));
    if (!(options.fromAddress && this.#readAddress()) && history.state) this.#restore(history.state as Step);
  }

  /** Checks what the person entered, and adds a step so that Back returns to where they were. */
  check(incoming: Incoming): void {
    this.#start(incoming, (step) => history.pushState(step, ''));
  }

  /** Checks what this page was opened for, so Back shouldn't lead to an empty form first. */
  open(incoming: Incoming): void {
    this.#start(incoming, (step) => history.replaceState(step, '', location.pathname + location.search));
  }

  #start(incoming: Incoming, remember: (step: Step | null) => void): void {
    const result = read(incoming);
    if (result.kind !== 'links') {
      remember(null);
      return this.#explain(incoming.text, result);
    }
    const step: Step = { links: result.links, leftOut: result.leftOut, cut: result.cut, unread: result.unread, unreadMore: result.unreadMore, at: result.links.length > 1 ? null : 0 };
    remember(step);
    this.#show(step);
  }

  #go(step: Step): void {
    history.pushState(step, '');
    this.#show(step);
  }

  #show(step: Step): void {
    const { t } = this;
    this.#error.textContent = '';
    this.#input.removeAttribute('aria-invalid');
    const found = step.at === null ? undefined : step.links[step.at];
    const view = found
      ? renderReport(found, {
          t,
          openWith: this.#options.openWith,
          onCheck: (href) => this.#go({ links: [{ href, explicit: true }], leftOut: 0, at: 0 }),
          all: step.links.length > 1 ? { count: step.links.length + step.leftOut, show: () => this.#go({ ...step, at: null }) } : undefined,
        })
      : renderChoice(step.links, step.leftOut, t, (at) => this.#go({ ...step, at }));
    refill(this.#output, view);
    if (step.unreadMore) this.#output.prepend(el('p', { class: 'cut' }, t.text('choice.unread-more', { count: String(step.unreadMore) })));
    for (const text of [...(step.unread ?? [])].reverse()) this.#output.prepend(el('p', { class: 'cut' }, t.rich('choice.unread', { text: printable(text) })));
    if (step.cut) this.#output.prepend(el('p', { class: 'cut' }, t.text('choice.cut')));
    document.body.classList.add('has-report');
    scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }

  #explain(text: string, result: Exclude<ReadResult, { kind: 'links' }>): void {
    this.#showForm();
    this.#input.value = text;
    this.#error.textContent = errorText(result, this.t);
    this.#input.setAttribute('aria-invalid', 'true');
    this.#input.focus();
  }

  #restart(): void {
    history.pushState(null, '');
    this.#showForm();
    this.#input.focus();
  }

  #showForm(): void {
    this.#input.value = '';
    this.#error.textContent = '';
    this.#input.removeAttribute('aria-invalid');
    refill(this.#output);
    document.body.classList.remove('has-report');
    scrollTo(0, 0);
  }

  #onPaste(event: ClipboardEvent): void {
    const incoming = { text: event.clipboardData?.getData('text/plain') ?? '', html: event.clipboardData?.getData('text/html') || undefined };
    const whole = this.#input.selectionStart === 0 && this.#input.selectionEnd === this.#input.value.length;
    // A formatted link is always read as such; in a text box its real destination would be lost.
    const formatted = Boolean(incoming.html && HAS_LINK.test(incoming.html));
    if (!whole && !formatted) return;
    event.preventDefault();
    const { kind } = read(incoming);
    if (kind === 'links' || kind === 'too-long' || kind === 'unreadable') this.check(incoming);
    else this.#input.setRangeText(incoming.text, this.#input.selectionStart, this.#input.selectionEnd, 'end');
  }

  #pasteButton(): HTMLElement | null {
    const label = this.t.text('input.paste');
    if (this.#options.pasteWith) return el('a', { class: 'button', href: this.#options.pasteWith }, label);
    if (!navigator.clipboard?.readText) return null;
    const paste = async () => {
      try {
        this.check(await readClipboard());
      } catch {
        this.#error.textContent = this.t.text('error.paste');
        this.#input.focus();
      }
    };
    return el('button', { type: 'button', class: 'button', onclick: () => void paste() }, label);
  }

  #restore(step: Step | null): void {
    if (this.#options.fromAddress && location.hash.startsWith('#link=')) return; // a new link is arriving; hashchange follows
    if (step) this.#show(step);
    else this.#showForm();
  }

  #readAddress(): boolean {
    const params = new URLSearchParams(location.hash.slice(1));
    const text = params.get('link');
    if (text === null) return false;
    this.open({ text, html: params.get('html') ?? undefined, cut: params.get('cut') === '1' });
    return true;
  }
}

/** With the formatting when the browser allows it, because that is where a disguised link shows its real destination. */
async function readClipboard(): Promise<Incoming> {
  if (!navigator.clipboard.read) return { text: await navigator.clipboard.readText() };
  const incoming: Incoming = { text: '' };
  for (const item of await navigator.clipboard.read()) {
    if (item.types.includes('text/plain')) incoming.text = await (await item.getType('text/plain')).text();
    if (item.types.includes('text/html')) incoming.html = await (await item.getType('text/html')).text();
  }
  return incoming;
}

export function savedLanguage(): Language | undefined {
  try {
    const saved = localStorage.getItem('language');
    return saved === 'en' || saved === 'pt' ? saved : undefined;
  } catch {
    return undefined;
  }
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem('language', language);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}
