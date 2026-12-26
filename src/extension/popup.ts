import { readInput } from '../core/link.ts';
import { pickLanguage } from '../i18n/index.ts';
import { savedLanguage } from '../ui/checker.ts';
import { Translator } from '../ui/dom.ts';
import { errorText } from '../ui/report.ts';

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;
const t = new Translator(savedLanguage() ?? pickLanguage(navigator.languages));
t.page();

const input = document.querySelector<HTMLTextAreaElement>('#link')!;
const error = document.getElementById('error')!;
const pageButton = document.getElementById('page')!;

async function open(link: string): Promise<void> {
  await api.tabs.create({ url: api.runtime.getURL(`check.html#${new URLSearchParams({ link })}`) });
  close();
}

function submit(): void {
  const result = readInput(input.value);
  if (result.kind === 'link') void open(input.value);
  else {
    error.textContent = errorText(result, t);
    input.focus();
  }
}

document.getElementById('form')!.addEventListener('submit', (event) => {
  event.preventDefault();
  submit();
});
input.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  submit();
});
input.focus();

// "activeTab" reveals the address of the current page only because the person just clicked the extension's button.
void api.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (!tab?.url || !/^https?:/.test(tab.url)) return;
  pageButton.hidden = false;
  pageButton.addEventListener('click', () => void open(tab.url!));
});
