/** Characters that show as nothing, or that change the direction of the text around them. */
const HIDDEN_CLASS = '\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\u3164\\uFE00-\\uFE0F\\uFEFF\\uFFA0';
const HIDDEN = new RegExp(`[${HIDDEN_CLASS}]`, 'g');
const AT_EDGES = new RegExp(`^[${HIDDEN_CLASS}]+|[${HIDDEN_CLASS}]+$`, 'g');
/** Emoji are built with two of these characters, which is no trick. */
const IN_EMOJI = /(\p{Extended_Pictographic}\p{Emoji_Modifier}?)[\uFE0F\u200D]+/gu;
const HIDDEN_OR_CONTROL = new RegExp(`[${HIDDEN_CLASS}\\u0000-\\u001F\\u007F-\\u009F]`, 'g');

export function stripHidden(text: string): string {
  return text.replace(HIDDEN, '');
}

/** How many hidden characters sit inside a link. Those around it come from chat apps and mean nothing. */
export function countHidden(link: string): number {
  return link.replace(AT_EDGES, '').replace(IN_EMOJI, '$1').match(HIDDEN)?.length ?? 0;
}

export function countDisguised(decoded: string): number {
  return decoded.replace(IN_EMOJI, '$1').match(HIDDEN_OR_CONTROL)?.length ?? 0;
}

/** Text from a link, safe to print: what can't be seen, or would reorder the line, becomes a box. */
export function printable(decoded: string): string {
  return decoded.replace(HIDDEN_OR_CONTROL, '\u25A1');
}
