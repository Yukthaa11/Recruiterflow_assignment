const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatDisplayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return value;

  const [, year, monthText, dayText] = match;
  const monthIndex = Number(monthText) - 1;
  const day = Number(dayText);
  const month = MONTHS[monthIndex];

  if (year === undefined || month === undefined || day < 1 || day > 31) {
    return value;
  }

  return `${day} ${month} ${year}`;
}
