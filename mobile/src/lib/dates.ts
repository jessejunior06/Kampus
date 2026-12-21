/** "DD/MM/YYYY" as typed on the phone → "YYYY-MM-DD" for the server's 18+ check; else "". */
export function toIsoDate(typed: string): string {
  const match = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/.exec(typed.trim());
  if (!match) return "";
  const [, d, m, y] = match;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}
