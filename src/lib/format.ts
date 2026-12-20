export const todayKey = () => new Date().toISOString().slice(0, 10);
export const euro = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
export const dateLabel = (value: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(`${value}T12:00:00`));
export const dateTimeLabel = (value: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const minutesLabel = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, '0')}`;
export const numberOrNull = (value: string) => value === '' ? null : Number(value);
export const localDateTime = (value = new Date()) => { const offset = value.getTimezoneOffset(); return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 16); };

export function frenchWeekRange(start: string, end: string, currentYear: string) {
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);
  const acrossYears = startYear !== endYear;
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const from = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: sameMonth ? undefined : "short",
    year: acrossYears ? "numeric" : undefined,
  }).format(new Date(`${start}T12:00:00`));
  const to = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: acrossYears || endYear !== currentYear ? "numeric" : undefined,
  }).format(new Date(`${end}T12:00:00`));
  return `Du ${from} au ${to}`;
}
