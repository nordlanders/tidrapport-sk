// Svenska helgdagar (röda dagar) — beräknas dynamiskt per år.
// Innehåller fasta datum samt påskberoende rörliga dagar.

import { addDays } from 'date-fns';

// Computus (Anonymous Gregorian algorithm) för påskdagen.
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const L = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * L) / 451);
  const month = Math.floor((h + L - 7 * m + 114) / 31); // 3=Mars, 4=April
  const day = ((h + L - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

// Midsommardagen: lördagen mellan 20–26 juni
function midsummerDay(year: number): Date {
  for (let day = 20; day <= 26; day++) {
    const d = new Date(year, 5, day); // juni = 5
    if (d.getDay() === 6) return d;
  }
  return new Date(year, 5, 20);
}

// Alla helgons dag: lördagen mellan 31 oktober och 6 november
function allSaintsDay(year: number): Date {
  for (let m = 9, day = 31; ; ) {
    const d = new Date(year, m, day);
    if (d.getDay() === 6) return d;
    day++;
    if (day > 31 && m === 9) { m = 10; day = 1; }
    if (m === 10 && day > 6) break;
  }
  return new Date(year, 10, 1);
}

const cache = new Map<number, Map<string, string>>();
const eveCache = new Map<number, Map<string, string>>();

// Riktiga röda dagar (svenska helgdagar). Aftnar räknas INTE som röda.
function buildYear(year: number): Map<string, string> {
  const easter = easterSunday(year);
  const items: Array<[Date, string]> = [
    [new Date(year, 0, 1), 'Nyårsdagen'],
    [new Date(year, 0, 6), 'Trettondedag jul'],
    [addDays(easter, -2), 'Långfredagen'],
    [easter, 'Påskdagen'],
    [addDays(easter, 1), 'Annandag påsk'],
    [new Date(year, 4, 1), 'Första maj'],
    [addDays(easter, 39), 'Kristi himmelsfärdsdag'],
    [addDays(easter, 49), 'Pingstdagen'],
    [new Date(year, 5, 6), 'Sveriges nationaldag'],
    [midsummerDay(year), 'Midsommardagen'],
    [allSaintsDay(year), 'Alla helgons dag'],
    [new Date(year, 11, 25), 'Juldagen'],
    [new Date(year, 11, 26), 'Annandag jul'],
  ];
  const map = new Map<string, string>();
  for (const [d, name] of items) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    map.set(key, name);
  }
  return map;
}

// Arbetsbefriade aftnar – inte röda dagar, men 0 h förväntad arbetstid
// och ger inte förkortning på dagen innan.
function buildEves(year: number): Map<string, string> {
  const items: Array<[Date, string]> = [
    [addDays(midsummerDay(year), -1), 'Midsommarafton'],
    [new Date(year, 11, 24), 'Julafton'],
    [new Date(year, 11, 31), 'Nyårsafton'],
  ];
  const map = new Map<string, string>();
  for (const [d, name] of items) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    map.set(key, name);
  }
  return map;
}

function getYearMap(year: number): Map<string, string> {
  let m = cache.get(year);
  if (!m) { m = buildYear(year); cache.set(year, m); }
  return m;
}

function getEveMap(year: number): Map<string, string> {
  let m = eveCache.get(year);
  if (!m) { m = buildEves(year); eveCache.set(year, m); }
  return m;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getSwedishHolidayName(date: Date): string | null {
  const key = dateKey(date);
  return getYearMap(date.getFullYear()).get(key)
    ?? getEveMap(date.getFullYear()).get(key)
    ?? null;
}

export function isSwedishHoliday(date: Date): boolean {
  // True för röda dagar OCH arbetsbefriade aftnar (båda är arbetsfria).
  const key = dateKey(date);
  return getYearMap(date.getFullYear()).has(key)
    || getEveMap(date.getFullYear()).has(key);
}

// True bara för riktiga röda dagar (exkluderar aftnar). Används för
// att avgöra om dagen INNAN ska få förkortad arbetstid.
export function isSwedishRedDay(date: Date): boolean {
  return getYearMap(date.getFullYear()).has(dateKey(date));
}

// Helgdag = lördag, söndag, röd dag eller arbetsbefriad afton
export function isNonWorkingDay(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6 || isSwedishHoliday(date);
}

// Dag före röd dag.
// En måndag–lördag som inte själv är arbetsfri (varken röd dag eller afton)
// får förkortad arbetstid om nästa kalenderdag är en svensk röd dag.
// Aftnar (jul-, midsommar-, nyårsafton) räknas inte som röda dagar och
// triggar därmed inte förkortning på dagen innan – men de är arbetsbefriade.
// Skärtorsdag är ingen helgdag, men eftersom långfredagen alltid följer
// efter den blir skärtorsdag automatiskt en halvdag.
// Söndagar är aldrig "dag före röd dag" eftersom de redan är arbetsfria.
export function isDayBeforeHoliday(date: Date): boolean {
  const day = date.getDay();
  if (day === 0 || day === 6) return false; // helger är ändå arbetsfria
  if (isSwedishHoliday(date)) return false; // dagen är själv röd dag eller afton
  const next = addDays(date, 1);
  return isSwedishRedDay(next);
}

