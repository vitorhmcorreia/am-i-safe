import type { Incoming } from '../ui/html.ts';

/**
 * How a link reaches the report page. It isn't put in that page's address, because browsers keep addresses in their
 * history. The page's address carries only a random number, which it trades for the link once.
 */
export type Request = { open: Incoming } | { take: string };

const api: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

export const openReport = (incoming: Incoming): Promise<void> => api.runtime.sendMessage({ open: incoming } satisfies Request);
export const takeIncoming = (id: string): Promise<Incoming | undefined> => api.runtime.sendMessage({ take: id } satisfies Request);
