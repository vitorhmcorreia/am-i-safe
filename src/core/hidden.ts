/** Characters that show as nothing, or that change the direction of the text around them. */
const HIDDEN_CLASS = '\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\u3164\\uFE00-\\uFE0F\\uFEFF\\uFFA0';
const HIDDEN = new RegExp(`[${HIDDEN_CLASS}]`, 'g');
const ONE_HIDDEN = new RegExp(`[${HIDDEN_CLASS}]`);
/** Emoji are built with two of these characters, which is no trick. */
const IN_EMOJI = /(\p{Extended_Pictographic}\p{Emoji_Modifier}?)[\uFE0F\u200D]+/gu;
const HIDDEN_OR_CONTROL = new RegExp(`[${HIDDEN_CLASS}\\u0000-\\u001F\\u007F-\\u009F]`, 'g');

/** Takes certain characters off the end, and off the start unless told not to. A pattern such as /-+$/ would start again at every one of a long run, and take hours. */
export function trimRun(text: string, char: RegExp, atStart = true): string {
  let start = 0;
  let end = text.length;
  while (atStart && start < end && char.test(text[start]!)) start++;
  while (end > start && char.test(text[end - 1]!)) end--;
  return text.slice(start, end);
}

export function stripHidden(text: string): string {
  return text.replace(HIDDEN, '');
}

/** The text a person sees, and a way back to the same piece of the original with its hidden characters. */
export function withoutHidden(text: string): { text: string; original: (from: number, to: number) => string } {
  const clean = stripHidden(text);
  if (clean.length === text.length) return { text, original: (from, to) => text.slice(from, to) };
  const places = new Uint32Array(clean.length);
  let index = 0;
  let last = 0;
  const keep = (to: number) => {
    for (; last < to; last++) places[index++] = last;
  };
  HIDDEN.lastIndex = 0;
  for (let match = HIDDEN.exec(text); match; match = HIDDEN.exec(text)) {
    keep(match.index);
    last = match.index + 1;
  }
  keep(text.length);
  return { text: clean, original: (from, to) => (to > from ? text.slice(places[from], places[to - 1]! + 1) : '') };
}

/** How many hidden characters sit inside a link. Those around it come from chat apps and mean nothing. */
export function countHidden(link: string): number {
  return trimRun(link, ONE_HIDDEN).replace(IN_EMOJI, '$1').match(HIDDEN)?.length ?? 0;
}

export function countDisguised(decoded: string): number {
  return decoded.replace(IN_EMOJI, '$1').match(HIDDEN_OR_CONTROL)?.length ?? 0;
}

/** Text from a link, safe to print: what can't be seen, or would reorder the line, becomes a box. */
export function printable(decoded: string): string {
  return decoded.replace(HIDDEN_OR_CONTROL, '\u25A1');
}
