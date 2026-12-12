const DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const TIME_FMT = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
});

function parseDateValue(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(value) {
  const date = parseDateValue(value);
  return date ? DATE_FMT.format(date) : String(value || '—');
}

export function formatTime(value) {
  if (!value) return '—';
  const str = String(value).trim();
  if (/^\d{1,2}:\d{2}$/.test(str)) {
    const [h, m] = str.split(':').map(Number);
    const d = new Date(2000, 0, 1, h, m);
    return TIME_FMT.format(d);
  }
  const date = parseDateValue(str);
  return date ? TIME_FMT.format(date) : str;
}

export function formatDateTime(value) {
  const date = parseDateValue(value);
  if (!date) return String(value || '—');
  return `${DATE_FMT.format(date)}, ${TIME_FMT.format(date)}`;
}
