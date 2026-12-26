import { parseLink } from '../core/link.ts';
import { observe, type Observation } from '../core/observe.ts';
import type { Found } from '../core/read.ts';
import type { MessageKey } from '../i18n/index.ts';
import { el, icon, type Translator } from './dom.ts';

/**
 * A message often mixes a real address with the dangerous one, so no link is picked for the person. Each is listed
 * with where it goes and the first thing that stands out; those with something to look at come first.
 */
export function renderChoice(links: Found[], leftOut: number, t: Translator, choose: (index: number) => void): HTMLElement {
  const rows = links
    .map((found, index) => ({ found, index, link: parseLink(found.href)! }))
    .filter((row) => row.link)
    .map((row) => ({ ...row, first: observe(row.link, row.found).observations.find((item) => item.level === 'look') }));
  const ordered = [...rows.filter((row) => row.first), ...rows.filter((row) => !row.first)];
  return el(
    'section',
    { class: 'report choice', tabindex: '-1', 'aria-labelledby': 'choice-title' },
    el('div', {}, el('h1', { id: 'choice-title' }, t.text('choice.title', { count: String(links.length + leftOut) })), el('p', {}, t.text('choice.text'))),
    el('ul', {}, ...ordered.map(({ found, index, link, first }) =>
      el('li', {}, el('button', { type: 'button', class: `choice-link${first ? ' choice-look' : ''}`, onclick: () => choose(index) },
        el('bdi', { class: 'choice-site' }, link.shownHost),
        found.text && found.text !== link.shownHost && !found.text.startsWith('http') && el('span', { class: 'quiet' }, t.rich('choice.seen', { text: short(found.text) })),
        found.doubtful && el('span', { class: 'quiet' }, t.text('choice.doubtful')),
        el('span', { class: 'choice-fact' }, first ? icon('look') : null, el('span', {}, summary(first, t))),
      )),
    )),
    leftOut > 0 && el('p', { class: 'quiet' }, t.text('choice.left-out', { count: String(leftOut) })),
  );
}

function summary(first: Observation | undefined, t: Translator): Node {
  return first ? t.rich(`fact.${first.id}.title` as MessageKey, first.params) : t.rich('facts.none.title');
}

function short(text: string): string {
  return text.length > 60 ? `${text.slice(0, 58)}…` : text;
}

