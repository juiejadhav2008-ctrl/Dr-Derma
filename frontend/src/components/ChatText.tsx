import React from 'react';

/** Turns **bold** into bold text. Everything else stays plain text, so replies can never inject HTML. */
const withBold = (text: string) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : <React.Fragment key={i}>{part}</React.Fragment>
  );

/** Shows the simple Markdown that the chatbot writes: headings, bullets and bold. */
export const ChatText: React.FC<{ text: string }> = ({ text }) => (
  <div className="space-y-1.5 break-words">
    {text.split('\n').map((raw, i) => {
      const line = raw.trim();
      if (!line || /^([-*_])\1{2,}$/.test(line)) return null;
      const heading = line.match(/^#{1,6}\s+(.*)$/);
      if (heading) return <div key={i} className="font-bold">{withBold(heading[1])}</div>;
      const bullet = line.match(/^[-*\u2022]\s+(.*)$/);
      if (bullet) {
        return (
          <div key={i} className="flex gap-2 pl-1">
            <span aria-hidden="true">&bull;</span>
            <span>{withBold(bullet[1])}</span>
          </div>
        );
      }
      return <div key={i}>{withBold(line)}</div>;
    })}
  </div>
);
