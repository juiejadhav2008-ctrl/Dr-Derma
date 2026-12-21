export interface Piece {
  text: string;
  bold: boolean;
  italic: boolean;
}
export interface Line {
  kind: 'text' | 'bullet' | 'heading';
  /** 1 for a bullet that belongs to the bullet above it. */
  depth: 0 | 1;
  pieces: Piece[];
}

// **bold**, which may hold italic words
const BOLD = /(\*\*(?!\s).+?\*\*(?!\*))/g;
// *italic* or _italic_, with no space just inside the marks, so "2 * 3" and snake_case stay as they are
const ITALIC = /(\*[^*\s](?:[^*]*[^*\s])?\*|(?<!\w)_[^_\s](?:[^_]*[^_\s])?_(?!\w))/g;

function piecesOf(text: string): Piece[] {
  const pieces: Piece[] = [];
  const add = (part: string, bold: boolean, italic: boolean) => {
    if (!part) return;
    const last = pieces.at(-1);
    if (last && last.bold === bold && last.italic === italic) last.text += part;
    else pieces.push({ text: part, bold, italic });
  };
  for (const part of text.split(BOLD)) {
    const bold = part.length > 4 && part.startsWith('**') && part.endsWith('**');
    for (const bit of (bold ? part.slice(2, -2) : part).split(ITALIC)) {
      const italic = bit.length > 2 && /^([*_]).+\1$/s.test(bit);
      add(italic ? bit.slice(1, -1) : bit, bold, italic);
    }
  }
  return pieces;
}

/** Understands the simple Markdown the assistant writes: headings, bullets, bold and italic. The rest stays plain text. */
export function parseReply(reply: string): Line[] {
  const lines: Line[] = [];
  for (const raw of reply.split('\n')) {
    const line = raw.trim();
    const depth = /^(\s{2,}|\t)/.test(raw) ? 1 : 0;
    if (!line || /^([-*_])\1{2,}$/.test(line)) continue;
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^[-*\u2022]\s+(.*)$/.exec(line);
    if (heading) lines.push({ kind: 'heading', depth: 0, pieces: piecesOf(heading[1]!) });
    else if (bullet) lines.push({ kind: 'bullet', depth, pieces: piecesOf(bullet[1]!) });
    else lines.push({ kind: 'text', depth: 0, pieces: piecesOf(line) });
  }
  return lines;
}
