const DHAKA_OFFSET_HOURS = 6;
function dhakaParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "01";
  return {
    year: Number(part("year")),
    month: Number(part("month")),
    day: Number(part("day")),
  };
}
export function lastDhakaDays(count: number, now = new Date()) {
  const { year, month, day } = dhakaParts(now);
  const dates = Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day - (count - index - 1)));
    return date.toISOString().slice(0, 10);
  });
  const first = dates[0].split("-").map(Number);
  const start = new Date(
    Date.UTC(first[0], first[1] - 1, first[2], -DHAKA_OFFSET_HOURS),
  );
  return { dates, start };
}
export function lastDhakaMonths(count: number, now = new Date()) {
  const { year, month } = dhakaParts(now);
  const months = Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - count + index, 1));
    return date.toISOString().slice(0, 7);
  });
  const first = months[0].split("-").map(Number);
  const start = new Date(
    Date.UTC(first[0], first[1] - 1, 1, -DHAKA_OFFSET_HOURS),
  );
  return { months, start };
}
