import { parseLink, siteOnly, type Link } from '../core/link.ts';
import { printable } from '../core/hidden.ts';
import type { Letter } from '../core/letters.ts';
import { observe, type Observation, type Report } from '../core/observe.ts';
import type { Found, ReadResult } from '../core/read.ts';
import { SCANNERS, scannerAddress, type Scanner } from '../core/scanners.ts';
import type { MessageKey } from '../i18n/index.ts';
import { el, icon, value, type Translator } from './dom.ts';

export interface ReportOptions {
  t: Translator;
  /** Called when the person picks the link found inside this one. */
  onCheck: (href: string) => void;
  /** Way back to the list, when the message had several links. */
  all?: { count: number; show: () => void };
  /** Android only: the address that makes the app open the link, because it may be standing in front of the browser. */
  openWith?: (href: string) => string;
}

const ALWAYS_VISIBLE = 4;

export function errorText(result: Exclude<ReadResult, { kind: 'links' }>, t: Translator): string {
  if (result.kind === 'email') return t.text('error.email', { address: result.address });
  if (result.kind === 'unreadable') return t.text('error.unreadable', { text: printable(result.text) });
  if (result.kind === 'other-scheme') return t.text('error.other-scheme', { scheme: result.scheme });
  return t.text(`error.${result.kind}`);
}

export function renderReport(found: Found, options: ReportOptions): HTMLElement {
  const { t, all } = options;
  const link = parseLink(found.href)!;
  const report = observe(link, found);
  return el(
    'article',
    { class: 'report', tabindex: '-1', 'aria-labelledby': 'address-title' },
    all && el('button', { type: 'button', class: 'button to-list', onclick: all.show }, t.text('choice.back', { count: String(all.count) })),
    found.doubt && el('p', { class: 'cut' }, t.text(`choice.doubt.${found.doubt}`)),
    address(link, report, options),
    facts(report, options),
    report.isPrivate ? el('section', { class: 'scan' }, el('p', { class: 'quiet' }, t.text('scan.unavailable'))) : scanners(link, report, options),
    reading(report, options),
    options.openWith && openAnyway(options.openWith(link.href), options),
  );
}

/** Facts about what comes after the site's name: the full link is unfolded so they can be checked. */
const ABOUT_THE_REST = /^(?:inner-link|download|disguised-text|before-at|login-in-link)$/;

function address(link: Link, report: Report, { t }: ReportOptions): HTMLElement {
  const marks = markable(report);
  const imitated = report.observations.find((item) => item.id === 'reads-like')?.params.brand;
  const siteLength = link.shownSite ? [...link.shownSite].length : report.letters.length;
  const start = report.letters.length - siteLength;
  const draw = (letters: Letter[]) => letters.map((letter) => (marks.has(letter.char) ? el('mark', {}, letter.char) : letter.char));
  const drawBreaking = (letters: Letter[]) => draw(letters).flatMap((part) => (part === '.' ? [part, el('wbr')] : [part]));
  const url = new URL(link.href);
  const path = (url.pathname + url.search + url.hash).replace(/^\/$/, '');
  const unfold = report.observations.some((item) => ABOUT_THE_REST.test(item.id));
  const look = report.observations.some((item) => item.level === 'look');

  const line = el('p', { class: `address${link.shownHost.length > 34 ? ' address-long' : ''}`, dir: 'ltr' });
  if (start > 0) line.append(el('span', { class: 'front' }, ...drawBreaking(report.letters.slice(0, start))));
  line.append(el('strong', { class: 'site' }, ...draw(report.letters.slice(start))));

  return el(
    'section',
    { class: look ? 'plate plate-look' : 'plate' },
    el('h1', { id: 'address-title', class: imitated ? 'plate-warning' : 'plate-title' }, imitated ? t.rich('address.not', { brand: imitated }) : t.text('address.title')),
    line,
    link.host !== link.shownHost && el('p', { class: 'computer' }, t.text('address.computer'), ' ', value(link.host)),
    ((start > 0 && link.subdomain !== 'www') || link.beforeAt) && el('p', { class: 'quiet owner' }, t.text('address.owner')),
    (path || link.beforeAt || link.port) &&
      el('details', { open: unfold || null }, el('summary', {}, t.text('address.full')), el('p', { class: 'full', dir: 'ltr' }, link.href)),
  );
}

function markable(report: Report): Set<string> {
  const misleading = report.observations.find((item) => item.level === 'look' && item.letters);
  return new Set(misleading?.letters?.map((letter) => letter.char));
}

function facts(report: Report, options: ReportOptions): HTMLElement {
  const { t } = options;
  const list = report.observations.length
    ? report.observations.map((item) => fact(item, options))
    : [el('li', { class: 'fact fact-note' }, icon('note'), el('div', {}, el('h3', {}, t.text('facts.none.title')), el('p', {}, t.text('facts.none.text'))))];
  return el('section', { class: 'facts', 'aria-labelledby': 'facts-title' }, el('h2', { id: 'facts-title' }, t.text('facts.title')), el('ul', {}, ...list));
}

function fact(item: Observation, { t, onCheck }: ReportOptions): HTMLElement {
  const key = (part: string) => `fact.${item.id}.${part}` as MessageKey;
  return el(
    'li',
    { class: `fact fact-${item.level}`, 'data-fact': item.id },
    icon(item.level),
    el(
      'div',
      {},
      el('h3', {}, el('span', { class: 'visually-hidden' }, `${t.text(`facts.${item.level}`)}: `), t.rich(key('title'), item.params)),
      el('p', {}, t.rich(key('text'), item.params)),
      item.letters?.length ? el('ul', { class: 'letters' }, ...item.letters.slice(0, 6).map((letter) => el('li', {}, describe(letter, t)))) : null,
      item.inner ? el('button', { type: 'button', class: 'button button-small', onclick: () => onCheck(item.inner!) }, el('span', {}, t.rich('fact.inner-link.action', item.params))) : null,
    ),
  );
}

function describe(letter: Letter, t: Translator): DocumentFragment {
  const script = t.text(`script.${letter.script}`);
  const misleading = letter.looksLike && letter.script !== 'Latin';
  return misleading
    ? t.rich('letter.looks', { char: letter.char, script, plain: letter.looksLike! })
    : t.rich('letter.other', { char: letter.char, script });
}

function scanners(link: Link, report: Report, { t }: ReportOptions): HTMLElement {
  // An answer about google.com says nothing about a form somebody made there, so only scanners that take the whole link remain.
  const [main, ...rest] = SCANNERS.filter((scanner) => scanner.receives === 'link' || !report.siteAloneMisleads) as [Scanner, ...Scanner[]];
  const anchors: { node: HTMLAnchorElement; scanner: Scanner }[] = [];
  const anchor = (scanner: Scanner, className: string, title: string) => {
    const node = el(
      'a',
      { class: className, target: '_blank', rel: 'noopener noreferrer', 'data-scanner': scanner.id },
      el('span', { class: 'scanner-name' }, title, icon('out')),
      el('span', { class: 'scanner-about' }, t.text(`scan.about.${scanner.id}` as MessageKey)),
      el('span', { class: 'visually-hidden' }, ` (${t.text('scan.opens')})`),
    );
    anchors.push({ node, scanner });
    return node;
  };
  const point = (onlySite: boolean) => {
    for (const { node, scanner } of anchors) node.href = scannerAddress(scanner, link, onlySite);
  };

  const section = el(
    'section',
    { class: 'scan', 'aria-labelledby': 'scan-title' },
    el('h2', { id: 'scan-title' }, t.text('scan.title')),
    report.siteAloneMisleads && el('p', { class: 'scan-note' }, t.rich('scan.whole', { site: link.shownSite ?? link.shownHost })),
    report.personal.length > 0 && personal(link, report, t, point),
    anchor(main, 'button button-main', t.text('scan.main', { scanner: main.name })),
    el('div', { class: 'scanner-row' }, ...rest.slice(0, ALWAYS_VISIBLE - 1).map((scanner) => anchor(scanner, 'button scanner', scanner.name))),
    rest.length >= ALWAYS_VISIBLE && el('details', { class: 'more' }, el('summary', {}, t.text('scan.more')), el('div', { class: 'scanner-row' }, ...rest.slice(ALWAYS_VISIBLE - 1).map((scanner) => anchor(scanner, 'button scanner', scanner.name)))),
    el('p', { class: 'quiet' }, t.text('scan.privacy')),
  );
  point(startWithSite(report));
  return section;
}

/**
 * Links with personal data start with the private choice; sending everything is the deliberate one. Not when the site
 * alone would get an answer about the wrong thing: there the person is told, and chooses.
 */
function startWithSite(report: Report): boolean {
  return report.personal.length > 0 && !report.siteAloneMisleads;
}

function personal(link: Link, report: Report, t: Translator, point: (onlySite: boolean) => void): HTMLElement {
  const box = el('input', { type: 'checkbox', id: 'only-site', checked: startWithSite(report) || null, onchange: () => point(box.checked) });
  return el(
    'div',
    { class: 'personal' },
    ...report.personal.map((kind) => el('p', {}, t.text(`scan.personal.${kind}`))),
    el('label', { for: 'only-site' }, box, el('span', {}, t.rich('scan.personal.option', { site: siteOnly(link) }), el('span', { class: 'quiet' }, t.text(report.siteAloneMisleads ? 'scan.personal.useless' : 'scan.personal.why', { site: link.shownSite ?? link.shownHost })))),
  );
}

function reading(report: Report, { t }: ReportOptions): HTMLElement {
  const lookalike = report.observations.some((item) => /^(reads-like|lookalike-letters)$/.test(item.id));
  return el(
    'section',
    { class: 'reading', 'aria-labelledby': 'read-title' },
    el('h2', { id: 'read-title' }, t.text('read.title')),
    el('ul', {}, el('li', {}, t.text('read.bad')), el('li', {}, t.text(lookalike ? 'read.lookalike' : 'read.clean')), el('li', {}, t.text('read.doubt'))),
    el('p', { class: 'decide' }, t.text('read.decide')),
  );
}

function openAnyway(href: string, { t }: ReportOptions): HTMLElement {
  return el('section', { class: 'open' }, el('a', { class: 'button', href, 'data-open': true }, t.text('open.anyway')), el('p', { class: 'quiet' }, t.text('open.hint')));
}
