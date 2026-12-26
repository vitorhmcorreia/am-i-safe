import { Checker } from '../ui/checker.ts';
import { el } from '../ui/dom.ts';
import { languageButtons } from './languages.ts';

/** The first one starts with a Cyrillic letter. */
const QUIZ = ['\u0430mazon.com', 'amazon.com'];

const checker = new Checker(document.getElementById('checker')!);
checker.t.page();
languageButtons(checker.t);
document.getElementById('quiz-options')!.replaceChildren(
  ...QUIZ.map((name) => el('button', { type: 'button', class: 'button', onclick: () => checker.check({ text: `https://${name}` }) }, el('span', { class: 'visually-hidden' }, `${checker.t.text('web.quiz.check')} `), name)),
);
