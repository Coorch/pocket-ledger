export function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const getTodayDateString = () => formatLocalDate(new Date());
export function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatLocalDate(d);
}
export const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();
export const monthKey = (date: string) => date.slice(0, 7);
export const yearKey = (date: string) => date.slice(0, 4);
export function shiftMonth(value: string, delta: number): string {
  const [y, m] = value.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const shiftYear = (value: string, delta: number) => String(Number(value) + delta);
export function formatGroupDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(y, m - 1, d).getDay()];
  return `${m}月${d}日 · ${weekday}`;
}
