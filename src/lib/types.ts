export interface Bean {
  id?: number;
  userId?: number;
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
  userId?: number;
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
  userId?: number;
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

/** Public shape of an authenticated user (never includes the password hash). */
export interface SessionUser {
  id: number;
  username: string;
  role: "admin" | "member";
}
