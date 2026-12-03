import type { ReactNode } from 'react';

/** Split a line into text and **bold** runs. */
function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

/**
 * Renders the explanation text format produced by the agents / LLM:
 * paragraphs separated by blank lines, `**bold**`, and `- ` bullet lines.
 *
 * Security: the text is parsed into React elements — never injected as HTML — so
 * model output cannot introduce markup, links or scripts.
 */
export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <div className={`rich ${className}`}>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const lead = lines.filter((l) => !l.startsWith('- '));
        const bullets = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
        return (
          <div key={bi} className="rich__block">
            {lead.length > 0 && <p>{renderInline(lead.join(' '))}</p>}
            {bullets.length > 0 && (
              <ul>
                {bullets.map((b, li) => (
                  <li key={li}>{renderInline(b)}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
