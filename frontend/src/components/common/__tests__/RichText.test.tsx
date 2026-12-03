import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RichText } from '../RichText';

describe('RichText', () => {
  it('renders bold text, paragraphs and bullet lists', () => {
    const html = renderToStaticMarkup(
      <RichText text={'**Refer for review.** Two issues.\n\n**Why:**\n- Missing proof of address.\n- ID expired.'} />,
    );
    expect(html).toContain('<strong>Refer for review.</strong> Two issues.');
    expect(html).toContain('<p><strong>Why:</strong></p><ul><li>Missing proof of address.</li><li>ID expired.</li></ul>');
  });

  it('never injects model-supplied HTML', () => {
    const html = renderToStaticMarkup(<RichText text={'**Note** <img src=x onerror=alert(1)> <script>bad()</script>'} />);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
  });
});
