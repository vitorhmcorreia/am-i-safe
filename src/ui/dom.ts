import { pieces, type Language, type MessageKey, MESSAGES, plain } from '../i18n/index.ts';

type Child = Node | string | null | false | undefined;

/** Builds an element. Text always goes in as text nodes; nothing in this project uses innerHTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string | true | null | undefined | EventListener> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value == null) continue;
    if (typeof value === 'function') node.addEventListener(name.replace(/^on/, ''), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

/** Same as replaceChildren(), which old Android web views don't have. */
export function refill(node: Element, ...children: Node[]): void {
  node.textContent = '';
  node.append(...children);
}

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  look: 'M12 3 2.5 20h19L12 3Zm0 6.5v5m0 2.6v.1',
  note: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5.5m0-8.6v-.1',
  out: 'M14 4h6v6m0-6-9 9M18 14v6H4V6h6',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

/** A piece of the link inside a sentence. Short ones stay on one line, so `xn--` addresses aren't cut at the hyphens. */
export function value(text: string): HTMLElement {
  return el('bdi', { class: text.length <= 26 ? 'value value-short' : 'value' }, text);
}

export class Translator {
  readonly language: Language;
  constructor(language: Language) {
    this.language = language;
  }
  text(key: MessageKey, params?: Record<string, string>): string {
    return plain(MESSAGES[this.language][key], params);
  }
  /** The message with each value isolated, so right-to-left text or odd characters can't rearrange the sentence. */
  rich(key: MessageKey, params: Record<string, string> = {}): DocumentFragment {
    const fragment = document.createDocumentFragment();
    for (const piece of pieces(MESSAGES[this.language][key], params)) {
      fragment.append(typeof piece === 'string' ? piece : value(piece.value));
    }
    return fragment;
  }
  /** Fills every element marked `data-t="key"` in a static page. */
  page(root: ParentNode = document): void {
    document.documentElement.lang = this.language === 'pt' ? 'pt-PT' : this.language;
    for (const node of root.querySelectorAll<HTMLElement>('[data-t]')) node.textContent = this.text(node.dataset.t as MessageKey);
    for (const node of root.querySelectorAll<HTMLElement>('[data-t-label]')) node.setAttribute('aria-label', this.text(node.dataset.tLabel as MessageKey));
    for (const node of root.querySelectorAll<HTMLElement>('[data-t-placeholder]')) node.setAttribute('placeholder', this.text(node.dataset.tPlaceholder as MessageKey));
  }
}
