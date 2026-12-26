import { pickLanguage } from '../i18n/index.ts';
import { savedLanguage } from '../ui/checker.ts';
import { Translator } from '../ui/dom.ts';
import { languageButtons } from './languages.ts';

const t = new Translator(savedLanguage() ?? pickLanguage(navigator.languages));
t.page();
languageButtons(t);
document.title = `${t.text('get.title')} · Am I Safe?`;
