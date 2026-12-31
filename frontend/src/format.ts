import type { ServiceStatus } from '@/vehicles';

export const formatNumber = (value: number) => value.toLocaleString('en-IN');

export const formatKm = (value: number) => `${formatNumber(value)} km`;

/** Dates travel as "2026-10-10". Parse as local time, so the day never shifts. */
export function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toDateString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const formatDate = (value: string) =>
  parseDate(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const formatDateTime = (value: Date) =>
  value.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Reads a whole number typed by the user, or null if it isn't one. */
export function parseWholeNumber(text: string): number | null {
  const digits = text.replace(/[\s,]/g, '');
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
}

const formatDays = (days: number) => `${formatNumber(days)} ${days === 1 ? 'day' : 'days'}`;

export function describeService({ km_left, days_left }: ServiceStatus): string {
  const overdue = [
    km_left < 0 && formatKm(-km_left),
    days_left < 0 && formatDays(-days_left),
  ].filter(Boolean);
  if (overdue.length > 0) return `Service overdue by ${overdue.join(' and ')}`;
  if (km_left === 0 || days_left === 0) return 'Service due today';
  return `Service due in ${formatKm(km_left)} or ${formatDays(days_left)}`;
}
