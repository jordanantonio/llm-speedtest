import { describe, expect, it } from 'vitest';
import { escapeXml, renderBadge } from '../src/badge/badge.ts';
import { sampleResult } from './fixtures.ts';

describe('renderBadge', () => {
  it('renders a single-result card with headline metrics and sparkline', () => {
    const svg = renderBadge([sampleResult()]);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('demo:fast');
    expect(svg).toContain('>140<'); // decode tok/s, no decimals above 100
    expect(svg).toContain('182 ms');
    expect(svg).toContain('<polyline');
    expect(svg).toContain('3 runs avg');
    expect(svg).toContain('free');
  });

  it('escapes untrusted model names', () => {
    const svg = renderBadge([sampleResult({ model: '<script>alert("x")</script>' })]);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
  });

  it('renders a leaderboard sorted by throughput for several results', () => {
    const svg = renderBadge([
      sampleResult({ model: 'slow', metrics: { ...sampleResult().metrics, throughputTps: 10 } }),
      sampleResult({ model: 'fast', metrics: { ...sampleResult().metrics, throughputTps: 120 } }),
    ]);
    expect(svg).toContain('RACE');
    expect(svg.indexOf('demo:fast')).toBeLessThan(svg.indexOf('demo:slow'));
  });

  it('produces well-formed XML', () => {
    const svg = renderBadge([sampleResult({ model: 'a&b' })]);
    expect(svg).toContain('a&amp;b');
    expect(svg).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });

  it('rejects empty input', () => {
    expect(() => renderBadge([])).toThrow();
    expect(escapeXml(`<'&">`)).toBe('&lt;&apos;&amp;&quot;&gt;');
  });
});
