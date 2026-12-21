import type { Client, Payment, PaymentAllocation, Project, WorkSession } from '../types/domain';

export function durationMinutes(startedAt: string | null, endedAt: string | null, fallback: number | null = null) { if (fallback !== null) return Math.max(0, Math.round(fallback)); if (!startedAt || !endedAt) return 0; return Math.max(0, Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60_000)); }
export function inheritedRate(sessionRate: number | null | undefined, project: Pick<Project, 'hourly_rate'> | null | undefined, client: Pick<Client, 'hourly_rate'> | null | undefined, globalRate: number) { return sessionRate ?? project?.hourly_rate ?? client?.hourly_rate ?? globalRate; }
export function sessionAmounts(minutes: number, rate: number, commissionRate = 0, category: WorkSession['time_category'] = 'billable', commissionCap: number | null = null, commissionAlreadyUsed = 0) { const gross = category === 'billable' ? Math.round((minutes / 60) * rate * 100) / 100 : 0; const calculatedCommission = Math.round(gross * (commissionRate / 100) * 100) / 100; const remainingCap = commissionCap === null ? null : Math.max(0, Number(commissionCap) - Number(commissionAlreadyUsed)); const commission = remainingCap === null ? calculatedCommission : Math.min(calculatedCommission, Math.round(remainingCap * 100) / 100); return { gross, commission, net: Math.round((gross - commission) * 100) / 100 }; }
export function globalCommissionUsed(sessions: WorkSession[], beforeDate: string, currentSession?: WorkSession) { return sessions.filter((item) => item.id !== currentSession?.id && !item.is_running && item.time_category === 'billable').filter((item) => item.session_date < beforeDate || (item.session_date === beforeDate && (!currentSession || item.created_at.localeCompare(currentSession.created_at) < 0 || (item.created_at === currentSession.created_at && item.id.localeCompare(currentSession.id) < 0)))).reduce((sum, item) => sum + Number(item.commission_amount), 0); }
export function allocationTotal(sessionId: string, allocations: PaymentAllocation[]) { return allocations.filter((item) => item.work_session_id === sessionId).reduce((sum, item) => sum + Number(item.allocated_amount), 0); }
export function remainingForSession(session: WorkSession, allocations: PaymentAllocation[]) { return Math.max(0, Number(session.net_amount) - allocationTotal(session.id, allocations)); }

function sessionCoverageSummary(sessions: WorkSession[], allocations: PaymentAllocation[]) {
  const relevant = sessions.filter(
    (item) => !item.is_running && item.time_category === 'billable',
  );
  return relevant.reduce(
    (summary, session) => {
      const value = Math.max(0, Number(session.net_amount));
      const allocated = Math.max(0, allocationTotal(session.id, allocations));
      const covered = Math.min(value, allocated);
      summary.valued += value;
      summary.received += covered;
      summary.allocated += allocated;
      summary.remaining += Math.max(0, value - covered);
      return summary;
    },
    { valued: 0, received: 0, allocated: 0, remaining: 0 },
  );
}

export function clientSummary(
  clientId: string,
  sessions: WorkSession[],
  allocations: PaymentAllocation[],
) {
  const relevant = sessions.filter((item) => item.client_id === clientId);
  const coverage = sessionCoverageSummary(relevant, allocations);
  const minutes = relevant
    .filter((item) => !item.is_running && item.time_category === 'billable')
    .reduce((sum, item) => sum + Number(item.duration_minutes || 0), 0);
  return {
    generated: coverage.valued,
    net: coverage.valued,
    received: coverage.received,
    covered: coverage.received,
    remaining: coverage.remaining,
    minutes,
    realHourlyRate: minutes ? coverage.valued / (minutes / 60) : 0,
  };
}

export function financialSummary(
  sessions: WorkSession[],
  allocations: PaymentAllocation[],
) {
  return sessionCoverageSummary(sessions, allocations);
}
export function paymentStatus(expected: number, received: number, status: Payment['status']) { if (status === 'cancelled' || status === 'overdue' || status === 'requested' || status === 'planned') return status; if (received >= expected && expected > 0) return 'paid'; return received > 0 ? 'partial' : 'planned'; }
export function sessionPaymentState(session: WorkSession, allocations: PaymentAllocation[]) { const covered = allocationTotal(session.id, allocations); if (covered >= Number(session.net_amount) && Number(session.net_amount) > 0) return 'paid'; return covered > 0 ? 'partial' : 'unpaid'; }
export function lastProjectForClient(clientId: string, sessions: WorkSession[]) { return sessions.filter((session) => session.client_id === clientId && session.project_id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.project_id ?? null; }
export function projectsForClient(clientId: string, projects: Project[]) { return projects.filter((project) => project.client_id === clientId && project.status !== 'archived'); }
export function visibleFreelanceClients(clients: Client[]) { return clients.filter((client) => client.status !== 'archived'); }
export function allocationPlan(sessions: WorkSession[], allocations: PaymentAllocation[], amount: number) {
  let available = Math.max(0, amount);
  return sessions.slice().sort((a, b) => a.session_date.localeCompare(b.session_date)).flatMap((session) => {
    const allocated = Math.min(available, remainingForSession(session, allocations));
    available -= allocated;
    return allocated > 0 ? [{ workSessionId: session.id, amount: allocated }] : [];
  });
}

export function paymentBreakdown(payment: Payment, allocations: PaymentAllocation[]) { const allocated = allocations.filter((item) => item.payment_id === payment.id).reduce((sum, item) => sum + Number(item.allocated_amount), 0); return { allocated, unallocated: Math.max(0, Number(payment.amount_received) - allocated) }; }
export function canSetSessionAmount(nextNetAmount: number, alreadyAllocated: number) { return Number(nextNetAmount) >= Number(alreadyAllocated); }
export function deterministicAllocationPlan(sessions: WorkSession[], payments: Payment[]) { const planned: Array<{ paymentId: string; workSessionId: string; amount: number }> = []; const occupied = new Map<string, number>(); for (const payment of payments.filter((item) => item.status !== 'cancelled').slice().sort((a, b) => a.payment_date.localeCompare(b.payment_date) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))) { let available = Number(payment.amount_received); for (const session of sessions.filter((item) => !item.is_running && item.time_category === 'billable').slice().sort((a, b) => a.session_date.localeCompare(b.session_date) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))) { const amount = Math.min(available, Math.max(0, Number(session.net_amount) - Number(occupied.get(session.id) ?? 0))); if (amount > 0) { planned.push({ paymentId: payment.id, workSessionId: session.id, amount }); occupied.set(session.id, Number(occupied.get(session.id) ?? 0) + amount); available -= amount; } if (available <= 0) break; } } return planned; }

export type FinancialPeriod = 'week' | 'month' | 'year' | 'all';

export function financialPeriodPreference(value: string | null): FinancialPeriod {
  return value === 'week' || value === 'month' || value === 'year' || value === 'all'
    ? value
    : 'month';
}

export function compareSessionsNewestFirst(a: WorkSession, b: WorkSession) {
  const dateOrder = b.session_date.localeCompare(a.session_date);
  if (dateOrder) return dateOrder;

  const aTimestamp = a.started_at ?? a.ended_at ?? a.created_at ?? `${a.session_date}T00:00:00`;
  const bTimestamp = b.started_at ?? b.ended_at ?? b.created_at ?? `${b.session_date}T00:00:00`;
  return bTimestamp.localeCompare(aTimestamp) || b.id.localeCompare(a.id);
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function financialPeriodBounds(
  period: Exclude<FinancialPeriod, 'all'>,
  now = new Date(),
) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);

  if (period === 'week') {
    const weekday = start.getDay() || 7;
    start.setDate(start.getDate() - weekday + 1);
    end.setTime(start.getTime());
    end.setDate(end.getDate() + 6);
  } else if (period === 'month') {
    start.setDate(1);
    end.setFullYear(start.getFullYear(), start.getMonth() + 1, 0);
  } else {
    start.setMonth(0, 1);
    end.setFullYear(start.getFullYear(), 11, 31);
  }

  return { start: localDateKey(start), end: localDateKey(end) };
}

export function financialDataForPeriod(
  sessions: WorkSession[],
  payments: Payment[],
  period: FinancialPeriod,
  now = new Date(),
) {
  if (period === 'all') return { sessions, payments };
  const bounds = financialPeriodBounds(period, now);
  const includes = (date: string) => date >= bounds.start && date <= bounds.end;
  return {
    sessions: sessions.filter((item) => includes(item.session_date)),
    payments: payments.filter((item) => includes(item.payment_date)),
  };
}

/** Keep the same financial color semantics across dashboard surfaces. */
const financeMetricTones = {
  valued: 'blue',
  received: 'green',
  remaining: 'amber',
} as const;

export function financeMetricTone(metric: keyof typeof financeMetricTones, amount: number) {
  return amount > 0 ? financeMetricTones[metric] : '';
}

/** Restore an explicitly chosen client, otherwise start at the latest work in view. */
export function preferredFreelanceClient(
  clients: Client[],
  sessions: WorkSession[],
  rememberedClientId: string,
) {
  const remembered = clients.find((client) => client.id === rememberedClientId);
  if (remembered) return remembered;
  const byId = new Map(clients.map((client) => [client.id, client]));
  const recent = sessions.filter((session) => byId.has(session.client_id))
    .sort(compareSessionsNewestFirst)[0];
  return (recent ? byId.get(recent.client_id) : undefined) ?? clients[0];
}
