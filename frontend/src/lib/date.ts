function parseUtcDate(value: string): Date {
  const hasTz = /(Z|[+-]\d{2}:\d{2})$/i.test(value);
  return new Date(hasTz ? value : `${value}Z`);
}

export function formatDateTimeWITA(value: string): string {
  const date = parseUtcDate(value);
  if (Number.isNaN(date.getTime())) return value;
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} WITA`;
}

export function formatDateWITA(value: string): string {
  const date = parseUtcDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
