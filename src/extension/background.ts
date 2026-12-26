import { MESSAGES, pickLanguage } from '../i18n/index.ts';

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

api.runtime.onInstalled.addListener(() => {
  const messages = MESSAGES[pickLanguage([api.i18n.getUILanguage()])];
  api.contextMenus.removeAll(() => {
    api.contextMenus.create({ id: 'link', contexts: ['link'], title: messages['ext.menu.link'] });
    api.contextMenus.create({ id: 'selection', contexts: ['selection'], title: messages['ext.menu.selection'] });
  });
});

api.contextMenus.onClicked.addListener((info, tab) => {
  const link = info.menuItemId === 'link' ? info.linkUrl : info.selectionText;
  if (!link) return;
  const params = new URLSearchParams({ link });
  // Only Firefox reports the visible text of the link; there it can be compared with the destination.
  const text = (info as { linkText?: string }).linkText;
  if (text && info.menuItemId === 'link') params.set('text', text);
  void api.tabs.create({ url: api.runtime.getURL(`check.html#${params}`), index: tab ? tab.index + 1 : undefined, openerTabId: tab?.id });
});
