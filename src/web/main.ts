import { LANGUAGES, type Language } from '../i18n/index.ts';
import { Checker, saveLanguage } from '../ui/checker.ts';
import { el } from '../ui/dom.ts';

/** The first one starts with a Cyrillic letter. */
const QUIZ = ['\u0430mazon.com', 'amazon.com'];

const root = document.getElementById('checker')!;
const languages = document.getElementById('languages')!;

const checker = new Checker(root);
checker.t.page();
document.getElementById('quiz-options')!.replaceChildren(
  ...QUIZ.map((name) => el('button', { type: 'button', class: 'button', onclick: () => checker.check(`https://${name}`) }, el('span', { class: 'visually-hidden' }, `${checker.t.text('web.quiz.check')} `), name)),
);

languages.replaceChildren(
  ...Object.entries(LANGUAGES).map(([code, name]) =>
    el('button', { type: 'button', lang: code, 'aria-pressed': String(code === checker.t.language), 'aria-label': name, onclick: () => choose(code as Language) }, code.toUpperCase()),
  ),
);

function choose(language: Language): void {
  saveLanguage(language);
  location.reload();
}
