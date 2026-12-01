import type { MonthDay } from '../types/planner';

export const MONTHS_FR = [
  { index: 1, name: 'Janvier', short: 'Janv.', days: 31 },
  { index: 2, name: 'Février', short: 'Fév.', days: 28 },
  { index: 3, name: 'Mars', short: 'Mars', days: 31 },
  { index: 4, name: 'Avril', short: 'Avr.', days: 30 },
  { index: 5, name: 'Mai', short: 'Mai', days: 31 },
  { index: 6, name: 'Juin', short: 'Juin', days: 30 },
  { index: 7, name: 'Juillet', short: 'Juil.', days: 31 },
  { index: 8, name: 'Août', short: 'Août', days: 31 },
  { index: 9, name: 'Septembre', short: 'Sept.', days: 30 },
  { index: 10, name: 'Octobre', short: 'Oct.', days: 31 },
  { index: 11, name: 'Novembre', short: 'Nov.', days: 30 },
  { index: 12, name: 'Décembre', short: 'Déc.', days: 31 },
] as const;

export const TOTAL_DAYS = 365;

export function clampMonthDay(md: MonthDay): MonthDay {
  const month = Math.max(1, Math.min(12, Math.floor(md.month)));
  const maxDays = MONTHS_FR[month - 1].days;
  const day = Math.max(1, Math.min(maxDays, Math.floor(md.day)));
  return { month, day };
}

export function getTodayMonthDay(): MonthDay {
  const now = new Date();
  return clampMonthDay({
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

export function dayOfYear(md: MonthDay): number {
  const safe = clampMonthDay(md);
  let sum = 0;
  for (let i = 0; i < safe.month - 1; i++) {
    sum += MONTHS_FR[i].days;
  }
  return sum + (safe.day - 1); // 0..364
}

export function monthDayFromDayOfYear(doy: number): MonthDay {
  const normalized = ((Math.round(doy) % TOTAL_DAYS) + TOTAL_DAYS) % TOTAL_DAYS;
  let remaining = normalized;
  for (const m of MONTHS_FR) {
    if (remaining < m.days) {
      return { month: m.index, day: remaining + 1 };
    }
    remaining -= m.days;
  }
  return { month: 12, day: 31 };
}

export function dayOfYearToPercent(doy: number): number {
  return (doy / TOTAL_DAYS) * 100;
}

export function isDateInRange(current: MonthDay, start: MonthDay, end: MonthDay): boolean {
  const cur = dayOfYear(current);
  const s = dayOfYear(start);
  const e = dayOfYear(end);
  if (s <= e) {
    return cur >= s && cur <= e;
  }
  // Wrap around year boundary (e.g., Nov 15 -> Feb 15)
  return cur >= s || cur <= e;
}

export function daysUntilStart(current: MonthDay, start: MonthDay): number {
  const cur = dayOfYear(current);
  const s = dayOfYear(start);
  return (s - cur + TOTAL_DAYS) % TOTAL_DAYS;
}

export function daysRemainingInRange(current: MonthDay, end: MonthDay): number {
  const cur = dayOfYear(current);
  const e = dayOfYear(end);
  return (e - cur + TOTAL_DAYS) % TOTAL_DAYS;
}

export function getRangeDurationDays(start: MonthDay, end: MonthDay): number {
  const s = dayOfYear(start);
  const e = dayOfYear(end);
  if (s <= e) {
    return e - s + 1;
  }
  return TOTAL_DAYS - s + e + 1;
}

export interface TimelineSegment {
  startPct: number;
  widthPct: number;
}

export function getRangeSegments(start: MonthDay, end: MonthDay): TimelineSegment[] {
  const s = dayOfYear(start);
  const e = dayOfYear(end);

  if (s <= e) {
    const startPct = (s / TOTAL_DAYS) * 100;
    const widthPct = ((e - s + 1) / TOTAL_DAYS) * 100;
    return [{ startPct, widthPct }];
  }

  // Two segments when wrapping Dec -> Jan
  const seg1Start = (s / TOTAL_DAYS) * 100;
  const seg1Width = ((TOTAL_DAYS - s) / TOTAL_DAYS) * 100;
  const seg2Start = 0;
  const seg2Width = ((e + 1) / TOTAL_DAYS) * 100;
  return [
    { startPct: seg1Start, widthPct: seg1Width },
    { startPct: seg2Start, widthPct: seg2Width },
  ];
}

export function formatMonthDay(md: MonthDay, fullMonth = false): string {
  const safe = clampMonthDay(md);
  const monthInfo = MONTHS_FR[safe.month - 1];
  const dayLabel = safe.day === 1 ? '1er' : String(safe.day);
  const monthLabel = fullMonth ? monthInfo.name.toLowerCase() : monthInfo.short.toLowerCase();
  return `${dayLabel} ${monthLabel}`;
}

export function formatRangeLabel(start: MonthDay, end: MonthDay): string {
  return `${formatMonthDay(start)} – ${formatMonthDay(end)}`;
}

export interface SeasonInfo {
  id: 'winter' | 'spring' | 'summer' | 'autumn';
  name: string;
  start: MonthDay;
  end: MonthDay;
}

export const SEASONS_FR: SeasonInfo[] = [
  { id: 'winter', name: 'Hiver', start: { month: 12, day: 21 }, end: { month: 3, day: 20 } },
  { id: 'spring', name: 'Printemps', start: { month: 3, day: 21 }, end: { month: 6, day: 20 } },
  { id: 'summer', name: 'Été', start: { month: 6, day: 21 }, end: { month: 9, day: 22 } },
  { id: 'autumn', name: 'Automne', start: { month: 9, day: 23 }, end: { month: 12, day: 20 } },
];

export function getSeasonForDate(md: MonthDay): SeasonInfo {
  for (const season of SEASONS_FR) {
    if (isDateInRange(md, season.start, season.end)) {
      return season;
    }
  }
  return SEASONS_FR[0];
}
