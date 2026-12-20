export const formatCategory = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const formatTag = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value))
    : 'TBD';

export const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const timeLeft = (value) => {
  const diff = new Date(value) - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return 'Expired';
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) {
    const minutes = Math.max(1, Math.floor(diff / 60000));
    return `${minutes}m left`;
  }
  return hours < 24 ? `${hours}h left` : `${Math.floor(hours / 24)}d left`;
};

