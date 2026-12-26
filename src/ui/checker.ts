import { readInput } from '../core/link.ts';
import { pickLanguage, type Language } from '../i18n/index.ts';
import { el, Translator } from './dom.ts';
import { errorText, renderReport } from './report.ts';

export interface CheckerOptions {
  openWith?: (href: string) => string;
  /** Android only: the app reads the clipboard itself, because web views refuse to. */
  pasteWith?: string;
  /** Remembered between visits. Kept out of the way when storage is blocked. */
  language?: Language;
}

/** Kept in the browser's own history for this tab, so Back, Forward and reload work. It is never stored elsewhere. */
interface Step {
  text: string;
  linkText?: string;
}

/**
 * The form and the report, shared by the website, the extension and the Android app.
 *
 * What to check travels in the address after `#link=`. Browsers never send that part to a server, and it lets the
 * extension and the app hand over a link without any other channel. It is removed as soon as it has been read.
 */
export class Checker {
  readonly t: Translator;
  readonly #form: HTMLFormElement;
  readonly #input: HTMLTextAreaElement;
  readonly #error: HTMLElement;
  readonly #output: HTMLElement;
  readonly #options: CheckerOptions;
  #linkText: { link: string; text: string } | undefined;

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
    root.replaceChildren(this.#form, again, this.#output);

    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.check(this.#input.value);
    });
    this.#input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        this.check(this.#input.value);
      }
    });
    this.#input.addEventListener('paste', (event) => this.#onPaste(event));
    addEventListener('hashchange', () => this.#readAddress());
    addEventListener('popstate', (event) => this.#restore(event.state as Step | null));
    if (!this.#readAddress() && history.state) this.#restore(history.state as Step);
  }

  /** Checks what the person entered, and adds a step so that Back returns to where they were. */
  check(text: string, linkText = this.#linkText?.link === text ? this.#linkText.text : undefined): void {
    if (this.#show({ text, linkText })) history.pushState({ text, linkText } satisfies Step, '');
  }

  #show({ text, linkText }: Step): boolean {
    this.#input.value = text;
    const result = readInput(text);
    this.#output.replaceChildren();
    document.body.classList.toggle('has-report', result.kind === 'link');
    this.#error.textContent = result.kind === 'link' ? '' : errorText(result, this.t);
    if (result.kind !== 'link') {
      this.#input.setAttribute('aria-invalid', 'true');
      this.#input.focus();
      return false;
    }
    this.#input.removeAttribute('aria-invalid');
    const report = renderReport(result.link, result.others, linkText, { t: this.t, openWith: this.#options.openWith, onCheck: (link) => this.check(link) });
    this.#output.append(report);
    scrollTo(0, 0);
    report.focus({ preventScroll: true });
    return true;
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
    this.#output.replaceChildren();
    document.body.classList.remove('has-report');
    scrollTo(0, 0);
  }

  /** Copying from a web page or an email keeps the real destination in the HTML, even when the visible text says otherwise. */
  #onPaste(event: ClipboardEvent): void {
    const html = event.clipboardData?.getData('text/html');
    const text = event.clipboardData?.getData('text/plain') ?? '';
    const target = html ? linkInHtml(html) : null;
    const whole = this.#input.selectionStart === 0 && this.#input.selectionEnd === this.#input.value.length;
    if (whole) event.preventDefault();
    else return;
    if (target) {
      this.#linkText = { link: target, text };
      this.check(target);
    } else if (readInput(text).kind === 'link') this.check(text);
    else this.#input.value = text;
  }

  #pasteButton(): HTMLElement | null {
    if (this.#options.pasteWith) return el('a', { class: 'button', href: this.#options.pasteWith }, this.t.text('input.paste'));
    if (!navigator.clipboard?.readText) return null;
    return el('button', {
      type: 'button', class: 'button',
      onclick: async () => {
        try {
          this.check(await navigator.clipboard.readText());
        } catch {
          this.#error.textContent = this.t.text('error.paste');
          this.#input.focus();
        }
      },
    }, this.t.text('input.paste'));
  }

  #restore(step: Step | null): void {
    if (location.hash.startsWith('#link=')) return; // a new link is arriving; hashchange follows
    if (step) this.#show(step);
    else this.#showForm();
  }

  #readAddress(): boolean {
    const params = new URLSearchParams(location.hash.slice(1));
    const link = params.get('link');
    if (link === null) return false;
    const step: Step = { text: link, linkText: params.get('text') ?? undefined };
    history.replaceState(step, '', location.pathname + location.search);
    this.#show(step);
    return true;
  }
}

/** Only when the copied piece is essentially one link; a whole newsletter is handled as text. */
export function linkInHtml(html: string): string | null {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const anchors = [...page.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((node) => /^https?:/i.test(node.getAttribute('href')!));
  const only = anchors[0];
  if (!only || anchors.length !== 1) return null;
  return only.textContent!.trim() === page.body.textContent!.trim() ? only.getAttribute('href') : null;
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
