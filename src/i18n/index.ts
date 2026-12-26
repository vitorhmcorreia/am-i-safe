import { en, type MessageKey, type Messages } from './en.ts';
import { pt } from './pt.ts';

export type { MessageKey };
export const LANGUAGES = { en: 'English', pt: 'Português' } as const;
export type Language = keyof typeof LANGUAGES;
export const MESSAGES: Record<Language, Messages> = { en, pt };

export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0]!;
    if (base in LANGUAGES && LANGUAGES.propertyIsEnumerable(base)) return base as Language;
  }
  return 'en';
}

export type Piece = string | { name: string; value: string };

/** Splits a message so that values are inserted as text nodes, never as HTML. */
export function pieces(template: string, params: Record<string, string> = {}): Piece[] {
  return template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      return name && params.propertyIsEnumerable(name) ? { name, value: params[name]! } : part;
    });
}

export function plain(template: string, params: Record<string, string> = {}): string {
  return pieces(template, params).map((piece) => (typeof piece === 'string' ? piece : piece.value)).join('');
}
