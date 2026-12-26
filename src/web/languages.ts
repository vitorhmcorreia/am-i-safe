import { LANGUAGES, type Language } from '../i18n/index.ts';
import { saveLanguage } from '../ui/checker.ts';
import { el, type Translator } from '../ui/dom.ts';

export function languageButtons(t: Translator): void {
  document.getElementById('languages')!.replaceChildren(
    ...Object.entries(LANGUAGES).map(([code, name]) =>
      el('button', { type: 'button', lang: code, 'aria-pressed': String(code === t.language), 'aria-label': name, onclick: () => choose(code as Language) }, code.toUpperCase()),
    ),
  );
}

function choose(language: Language): void {
  saveLanguage(language);
  location.reload();
}
