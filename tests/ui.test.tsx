import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/ui/App.tsx';
import { HistoryView } from '../src/ui/components/HistoryView.tsx';
import { MetricsStrip } from '../src/ui/components/MetricsStrip.tsx';
import { RaceView } from '../src/ui/components/RaceView.tsx';
import { SpeedGauge } from '../src/ui/components/SpeedGauge.tsx';
import { ThroughputChart } from '../src/ui/components/ThroughputChart.tsx';
import { DEFAULT_SETTINGS } from '../src/ui/lib/settings.ts';
import { sampleResult } from './fixtures.ts';

const noop = () => {};

describe('ui components render', () => {
  it('gauge shows GO when idle and the live value while running', () => {
    expect(renderToStaticMarkup(<SpeedGauge value={0} max={100} state="idle" onGo={noop} onCancel={noop} />)).toContain('>GO<');
    const running = renderToStaticMarkup(<SpeedGauge value={142.4} max={200} state="running" caption="run 1 of 3" onGo={noop} onCancel={noop} />);
    expect(running).toContain('>142<');
    expect(running).toContain('run 1 of 3');
    expect(running).toContain('Stop');
  });

  it('metrics strip renders final metrics', () => {
    const html = renderToStaticMarkup(<MetricsStrip metrics={sampleResult().metrics} />);
    for (const s of ['TTFT', '182 ms', '140', 'Jitter', 'free']) expect(html).toContain(s);
  });

  it('chart draws a line for a timeline and a placeholder without one', () => {
    expect(renderToStaticMarkup(<ThroughputChart timeline={sampleResult().timeline} />)).toContain('<polyline');
    expect(renderToStaticMarkup(<ThroughputChart timeline={[]} />)).toContain('Waiting for tokens');
  });

  it('race view lists racers and history view lists runs with a share card', () => {
    const race = renderToStaticMarkup(<RaceView settings={DEFAULT_SETTINGS} onSettings={noop} onComplete={noop} />);
    expect(race).toContain('START RACE');
    expect(race.match(/aria-label="Racer \d model"/g)).toHaveLength(3);
    const hist = renderToStaticMarkup(<HistoryView history={[{ ...sampleResult(), id: 'a' }]} onChange={noop} />);
    expect(hist).toMatch(/demo(<!-- -->)?:(<!-- -->)?fast/);
    expect(hist).toContain('<svg');
  });

  it('app shell renders without browser storage', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('SPEEDTEST');
    expect(html).toContain('>GO<');
  });
});

describe('shared result', () => {
  it('renders a permalinked result with its share card', async () => {
    const { SharedResult } = await import('../src/ui/components/SharedResult.tsx');
    const html = renderToStaticMarkup(<SharedResult result={sampleResult()} onClose={noop} />);
    expect(html).toContain('Shared result');
    expect(html).toContain('Copy link');
    expect(html).toContain('<polyline');
  });
});
