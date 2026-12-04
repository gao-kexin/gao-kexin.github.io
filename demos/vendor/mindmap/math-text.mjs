// Keep source offsets and delimiters intact: only the viewing layer interprets math.
export function splitMath(text) {
  const parts = [];
  let start = 0, index = 0;
  const escaped = position => {
    let slashes = 0;
    while (position > 0 && text[--position] === '\\') slashes++;
    return slashes % 2 === 1;
  };
  while (index < text.length) {
    const opening = text.startsWith('$$', index) ? '$$'
      : text.startsWith('\\[', index) ? '\\['
        : text.startsWith('\\(', index) ? '\\('
          : text[index] === '$' ? '$' : '';
    if (!opening || escaped(index)) { index++; continue; }
    const closing = opening === '\\[' ? '\\]' : opening === '\\(' ? '\\)' : opening;
    const contentStart = index + opening.length;
    let end = contentStart, braces = 0;
    for (; end < text.length; end++) {
      if (escaped(end)) continue;
      if (braces === 0 && text.startsWith(closing, end)) break;
      if (text[end] === '{') braces++;
      if (text[end] === '}') braces = Math.max(0, braces - 1);
      if (opening === '$' && text[end] === '\n') break;
    }
    const tex = text.slice(contentStart, end);
    const valid = text.startsWith(closing, end) && tex.trim()
      && (opening !== '$' || (!/^\s|\s$/.test(tex) && !/\d/.test(text[end + 1] ?? '')));
    if (!valid) { index += opening.length; continue; }
    if (index > start) parts.push({ kind: 'text', source: text.slice(start, index) });
    start = end + closing.length;
    parts.push({ kind: 'math', source: text.slice(index, start), tex, display: opening === '$$' || opening === '\\[' });
    index = start;
  }
  if (start < text.length) parts.push({ kind: 'text', source: text.slice(start) });
  return parts;
}
