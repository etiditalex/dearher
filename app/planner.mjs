export const months = Array.from(
  { length: 12 },
  (_, i) => 12 + i * 4 + Math.floor(i / 3),
);
export function calendar(m) {
  return Array.from({ length: new Date(2027, m + 1, 0).getDate() }, (_, i) => ({
    day: i + 1,
    col: i ? undefined : ((new Date(2027, m, 1).getDay() + 6) % 7) + 1,
  }));
}
export function route(hash) {
  const [p, m] = hash.slice(1).split("/").map(Number);
  const page = Number.isInteger(p) && p >= 0 && p < 69 ? p : 0;
  const month = months.findIndex((start) => page >= start && page < start + 4);
  return [
    page,
    month >= 0 ? month : Number.isInteger(m) && m >= 0 && m < 12 ? m : 0,
  ];
}
