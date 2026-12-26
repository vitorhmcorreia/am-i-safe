import { pickLanguage } from '../i18n/index.ts';
import { savedLanguage } from '../ui/checker.ts';
import { Translator } from '../ui/dom.ts';
import { HAS_LINK, read, type Incoming } from '../ui/html.ts';
import { errorText } from '../ui/report.ts';
import { openReport } from './handover.ts';

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;
const t = new Translator(savedLanguage() ?? pickLanguage(navigator.languages));
t.page();

const input = document.querySelector<HTMLTextAreaElement>('#link')!;
const error = document.getElementById('error')!;
const pageButton = document.getElementById('page')!;

async function open(incoming: Incoming): Promise<void> {
  await openReport(incoming);
  close();
}

function submit(incoming: Incoming): void {
  const result = read(incoming);
  if (result.kind === 'links') void open(incoming);
  else {
    error.textContent = errorText(result, t);
    input.focus();
  }
}

document.getElementById('form')!.addEventListener('submit', (event) => {
  event.preventDefault();
  submit({ text: input.value });
});
input.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  submit({ text: input.value });
});
// The formatting of a copied message shows where its links really go, and a text box would drop it.
input.addEventListener('paste', (event) => {
  const incoming = { text: event.clipboardData?.getData('text/plain') ?? '', html: event.clipboardData?.getData('text/html') || undefined };
  const holdsLink = HAS_LINK.test(incoming.html ?? '');
  if (!incoming.html || (input.value && !holdsLink)) return;
  const { kind } = read(incoming);
  if (kind !== 'links' && kind !== 'too-long' && kind !== 'unreadable') return;
  event.preventDefault();
  submit(incoming);
});
input.focus();

// "activeTab" reveals the address of the current page only because the person just clicked the extension's button.
void api.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (!tab?.url || !/^https?:/.test(tab.url)) return;
  pageButton.hidden = false;
  pageButton.addEventListener('click', () => void open({ text: tab.url! }));
});
