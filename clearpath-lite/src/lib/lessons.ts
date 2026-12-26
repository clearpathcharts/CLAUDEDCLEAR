export const lessonIds = [
  "four-up-three-down",
  "double-bottom",
  "inverse-head-and-shoulders",
  "channel-up",
  "diamond-bottom",
  "ascending-triangle",
  "cup-and-handle",
  "v-top",
  "head-and-shoulders",
  "bear-flag",
  "rising-wedge",
  "inverse-cup-and-handle",
  "diamond-top",
  "rounding-top",
] as const;

export type LessonId = typeof lessonIds[number];

export function isLesson(value: string): value is LessonId {
  return (lessonIds as readonly string[]).includes(value);
}

export function stepCount(id: LessonId): number {
  if (id === "four-up-three-down") return 4;
  if (id === "rising-wedge") return 1;
  return 2;
}

const originalImages: readonly LessonId[] = lessonIds.filter((id) => id !== "four-up-three-down");

export function lessonImage(id: LessonId, step: number, side: "right" | "wrong"): string {
  if (side === "right" && originalImages.includes(id)) return `/patterns/${id}.png`;
  if (id === "rising-wedge") return `/lessons/rising-wedge-${side}.svg`;
  return `/lessons/${id}-${step}-${side}.svg`;
}

export function lessonGroup(id: LessonId): "firstLesson" | "bullishOne" | "bearishOne" {
  const index = lessonIds.indexOf(id);
  return index === 0 ? "firstLesson" : index <= 6 ? "bullishOne" : "bearishOne";
}
