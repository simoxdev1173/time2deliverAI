export const DELIVERY_TIME_ZONE = 'Africa/Casablanca';

// Interpret the chosen departure in Morocco, independently of the browser timezone.
export function arrivalAt(date: string, orderHour: number, minutes: number): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(orderHour) || !Number.isFinite(minutes))
    return null;
  const [year, month, day] = date.split('-').map(Number);
  const wall = Date.UTC(year, month - 1, day, 0, Math.round(orderHour * 60));
  const offsetFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: DELIVERY_TIME_ZONE,
    timeZoneName: 'longOffset',
  });
  let instant = wall;
  for (let i = 0; i < 3; i++) {
    const offset =
      offsetFormatter.formatToParts(new Date(instant)).find((part) => part.type === 'timeZoneName')
        ?.value || 'GMT';
    const match = offset.match(/GMT([+-])(\d{2}):(\d{2})/);
    const offsetMinutes = match
      ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
      : 0;
    instant = wall - offsetMinutes * 60000;
  }
  const departure = new Date(instant);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DELIVERY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(departure);
  const value = (key: string) => parts.find((p) => p.type === key)?.value;
  const hour = Math.floor(orderHour),
    minute = Math.round((orderHour - hour) * 60);
  if (
    `${value('year')}-${value('month')}-${value('day')}` !== date ||
    Number(value('hour')) !== hour ||
    Number(value('minute')) !== minute
  )
    return null;
  return new Date(instant + Math.round(minutes * 60000));
}
export function formatArrival(date: Date) {
  return {
    day: new Intl.DateTimeFormat('fr-FR', {
      timeZone: DELIVERY_TIME_ZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('fr-FR', {
      timeZone: DELIVERY_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date),
  };
}
