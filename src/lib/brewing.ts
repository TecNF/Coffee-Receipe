import type { PourStep, Recipe } from "@/lib/types";

/** Total water for a recipe from its dose & ratio. */
export function totalWaterMl(r: Pick<Recipe, "doseG" | "ratio">): number {
  return Math.round(r.doseG * r.ratio);
}

/** Build a default V60-style pour schedule if none given. */
export function defaultPours(doseG: number, ratio: number): PourStep[] {
  const total = totalWaterMl({ doseG, ratio });
  const bloom = Math.round(doseG * 2.5);
  const remaining = total - bloom;
  const pour1 = Math.round(remaining * 0.4);
  const pour2 = total - bloom - pour1;
  return [
    { label: "Bloom", timeSec: 0, waterMl: bloom },
    { label: "Pour 1", timeSec: 45, waterMl: pour1 },
    { label: "Pour 2", timeSec: 105, waterMl: pour2 },
  ];
}

/** Total brew time estimate: last pour + drawdown (~45s). */
export function estimatedBrewSec(r: Recipe): number {
  const last = r.pours.length ? Math.max(...r.pours.map((p) => p.timeSec)) : 0;
  return last + 45;
}
