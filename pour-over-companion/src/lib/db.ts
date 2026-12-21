import Dexie, { type EntityTable } from "dexie";

export interface Bean {
  id?: number;
  name: string;
  origin?: string;
  roastLevel?: "light" | "medium" | "medium-dark" | "dark";
  roastDate?: string; // ISO date
  notes?: string;
  finished?: boolean;
}

export interface PourStep {
  label: string; // "Bloom", "Pour 1", ...
  timeSec: number; // when this pour starts, relative to brew start
  waterMl: number;
}

export interface Recipe {
  id?: number;
  name: string;
  doseG: number;
  ratio: number; // water:dose, e.g. 16 means 1:16
  tempC: number;
  grind: string; // free text: "medium-fine", "2.4 on JX", ...
  pours: PourStep[];
  beanId?: number;
}

export interface Brew {
  id?: number;
  recipeId?: number;
  recipeSnapshot: Recipe; // frozen copy so editing recipes doesn't rewrite history
  beanId?: number;
  beanName?: string;
  startedAt: number; // epoch ms
  durationSec: number;
  rating?: number; // 1-5
  tasteTags?: string[];
  notes?: string;
}

const db = new Dexie("pour-over-companion") as Dexie & {
  beans: EntityTable<Bean, "id">;
  recipes: EntityTable<Recipe, "id">;
  brews: EntityTable<Brew, "id">;
};

db.version(1).stores({
  beans: "++id, name, finished",
  recipes: "++id, name, beanId",
  brews: "++id, startedAt, recipeId, beanId",
});

export { db };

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
