// Manual texts arrive from the server with two inline marks: <b>bold</b> and <i>emphasis</i>.
export interface MarkupSegment {
  text: string;
  style: 'plain' | 'bold' | 'emphasis';
}

const MARK = /<(b|i)>(.*?)<\/\1>/g;

/** Splits a manual text into styled segments. Anything that is not one of the two marks stays plain text. */
export const parseHelpMarkup = (text: string): MarkupSegment[] => {
  const segments: MarkupSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(MARK)) {
    const start = match.index ?? 0;
    if (start > cursor) segments.push({ text: text.slice(cursor, start), style: 'plain' });
    segments.push({ text: match[2], style: match[1] === 'b' ? 'bold' : 'emphasis' });
    cursor = start + match[0].length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), style: 'plain' });
  return segments;
};
