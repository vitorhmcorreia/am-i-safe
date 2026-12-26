import { MESSAGES, pickLanguage } from '../i18n/index.ts';
import type { Incoming } from '../ui/html.ts';
import type { Request } from './handover.ts';

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;
/** Links on their way to a report page. Each is removed as soon as the page has asked for it. */
const waiting = new Map<string, Incoming>();

api.runtime.onInstalled.addListener(() => {
  const messages = MESSAGES[pickLanguage([api.i18n.getUILanguage()])];
  api.contextMenus.removeAll(() => {
    api.contextMenus.create({ id: 'link', contexts: ['link'], title: messages['ext.menu.link'] });
    api.contextMenus.create({ id: 'selection', contexts: ['selection'], title: messages['ext.menu.selection'] });
  });
});

api.contextMenus.onClicked.addListener((info, tab) => {
  const isLink = info.menuItemId === 'link';
  const text = isLink ? info.linkUrl : info.selectionText;
  // Only Firefox reports the visible text of the link; there it can be compared with the destination.
  const seen = isLink ? (info as { linkText?: string }).linkText : undefined;
  if (text) void open({ text, seen }, tab);
});

api.runtime.onMessage.addListener((request: Request, _sender, reply) => {
  if ('take' in request) {
    reply(waiting.get(request.take));
    waiting.delete(request.take);
    return;
  }
  void open(request.open).then(() => reply());
  return true; // the reply comes later
});

async function open(incoming: Incoming, from?: chrome.tabs.Tab): Promise<void> {
  const id = crypto.randomUUID();
  waiting.set(id, incoming);
  const url = api.runtime.getURL(`check.html#${id}`);
  await api.tabs.create(from?.id ? { url, index: from.index + 1, openerTabId: from.id } : { url });
}
