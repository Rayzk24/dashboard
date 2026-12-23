// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { HomePage } from './HomePage';

const { fixture } = vi.hoisted(() => ({ fixture: {
  settings: { day_rollover_hour: 5 }, sessions: [] as Array<Record<string, unknown>>,
  clients: [{ id: 'example', name: 'EvoBlock' }], projects: [], habits: [], habitEntries: [], allocations: [],
} }));
vi.mock('../../app/AppDataProvider', () => ({ useAppData: () => fixture }));
vi.mock('../../components/ui/Forms', () => ({
  SessionForm: () => <input aria-label="Client de test" />,
  stopRunningSession: vi.fn(),
}));
vi.mock('../../components/ui/Modal', () => ({
  Empty: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  Modal: ({ children, title }: { children: React.ReactNode; title: string }) => <section role="dialog" aria-label={title}>{children}</section>,
}));
vi.mock('./Stopwatch', () => ({ Stopwatch: () => null }));
vi.mock('../freelance/SessionDetailsModal', () => ({
  SessionDetailsModal: ({ session }: { session: { title: string } }) => <section role="dialog">{session.title}</section>,
}));

it('montre sept jours, exclut le chrono en cours et conserve les interactions d’accueil', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 15, 15));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const base = { client_id: 'example', project_id: null, net_amount: 15, time_category: 'billable', is_running: false, created_at: '2026-12-15T12:00:00Z' };
  fixture.sessions = [
    { ...base, id: 'today', title: 'Session fictive', session_date: '2026-12-15', duration_minutes: 25 },
    { ...base, id: 'old', title: 'Archives', session_date: '2026-12-08', duration_minutes: 90 },
  ];
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<MemoryRouter><HomePage /></MemoryRouter>));
    expect(host.querySelector('.ledger-main strong')?.className).toBe('blue');
    expect(host.querySelectorAll('.week-bars time')).toHaveLength(7);
    expect(host.querySelector('.week-total strong')?.textContent).toBe('0 h 25');
    const days = host.querySelectorAll<HTMLButtonElement>('.week-bars button');
    expect(days).toHaveLength(7);
    expect(days[6].getAttribute('aria-pressed')).toBe('true');
    expect(days[6].getAttribute('aria-current')).toBe('date');
    expect(host.querySelector('.day-summary')?.textContent).toBe('Aujourd’hui0 h 25');
    await act(async () => days[0].click());
    expect(days[0].getAttribute('aria-pressed')).toBe('true');
    expect(days[6].getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('.day-summary')?.textContent).toContain('0 h 00');
    expect(host.querySelector('.week-total strong')?.textContent).toBe('0 h 25');
    const row = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.includes('Session fictive'));
    expect(row).toBeDefined();
    await act(async () => row?.click());
    expect(host.querySelector('[role=dialog]')?.textContent).toBe('Session fictive');
    const add = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.includes('Ajouter une session'));
    expect(add).toBeDefined();
    await act(async () => add?.click());
    expect(host.querySelector('[aria-label="Client de test"]')).not.toBeNull();
    fixture.sessions = [];
    await act(async () => root.render(<MemoryRouter><HomePage /></MemoryRouter>));
    expect(host.querySelector('.ledger-main strong')?.className).toBe('');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
