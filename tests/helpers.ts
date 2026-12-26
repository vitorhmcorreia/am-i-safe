import assert from 'node:assert/strict';
import { parseLink, type Link } from '../src/core/link.ts';
import { readInput, type Found } from '../src/core/read.ts';

/** Every link found, in order. */
export function links(input: string): Found[] {
  const result = readInput(input);
  assert.equal(result.kind, 'links', `${input.slice(0, 80)} → ${result.kind}`);
  return (result as { links: Found[] }).links;
}

/** The only link in the input. */
export function link(input: string): Link {
  const found = links(input);
  assert.equal(found.length, 1, `${input.slice(0, 80)} → ${found.map((item) => item.href).join(' ')}`);
  return parseLink(found[0]!.href)!;
}
