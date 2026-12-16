export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));

export const formatDateRange = (startAt: string, endAt: string | null) => {
  const start = formatDateTime(startAt);
  if (!endAt) {
    return start;
  }
  return `${start} sampai ${formatDateTime(endAt)}`;
};
