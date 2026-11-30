const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthIndex(year: number, month: number) {
  return year * 12 + (month - 1);
}

export function fromIndex(index: number) {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function addMonths(year: number, month: number, count: number) {
  return fromIndex(monthIndex(year, month) + count);
}

export function formatMonth(year: number, month: number) {
  return `${MONTHS[month - 1]} ${year}`;
}

export function formatShortMonth(year: number, month: number) {
  return `${MONTHS[month - 1].slice(0, 3)} ${year}`;
}

export function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseMonthKey(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return null;
  return { year, month };
}

export function monthBounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function monthFromIso(iso: string) {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

export function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const iso = `${get("year")}-${get("month")}-${get("day")}`;
  return { year, month, day, iso };
}

export function zonedToday(timeZone: string) {
  try {
    return zonedParts(new Date(), timeZone || "America/Chicago");
  } catch {
    return zonedParts(new Date(), "America/Chicago");
  }
}

export function formatDay(iso: string, timeZone = "America/Chicago") {
  const today = zonedToday(timeZone).iso;
  const yesterdayDate = new Date(`${today}T12:00:00Z`);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);
  if (iso === today) return "Today";
  if (iso === yesterday) return "Yesterday";
  const { year, month } = monthFromIso(iso);
  const day = Number(iso.slice(8, 10));
  return `${MONTHS[month - 1].slice(0, 3)} ${day}${year === zonedToday(timeZone).year ? "" : `, ${year}`}`;
}

export function formatLongDate(date: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }
}
