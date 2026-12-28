export { formatDateTimeJst as formatBoardDate } from "../dates";

export function formatStoryNo(n: number): string {
  return String(n).padStart(6, "0");
}

export function scareStars(level: number): string {
  return "★".repeat(level) + "☆".repeat(5 - level);
}
