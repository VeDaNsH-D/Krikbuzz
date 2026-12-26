import type { DeliveryEvent, ExtraType, WicketType } from "../cricket/types.js";

export type SimulationMode =
  | "balanced"
  | "batting_paradise"
  | "bowling_minefield"
  | "thriller";

export const SIMULATION_MODES: Array<{
  id: SimulationMode;
  label: string;
  description: string;
}> = [
  {
    id: "balanced",
    label: "Balanced Contest",
    description: "Realistic mix of dots, rotation, boundaries, and wickets",
  },
  {
    id: "batting_paradise",
    label: "Batting Paradise",
    description: "Flat pitch with heavy scoring, frequent 4s and 6s",
  },
  {
    id: "bowling_minefield",
    label: "Bowling Minefield",
    description: "Green top with tight lines, dots, and regular wickets",
  },
  {
    id: "thriller",
    label: "Last-Over Thriller",
    description: "High drama: big sixes mixed with crucial breakthroughs",
  },
];

interface OutcomeWeights {
  dot: number;
  single: number;
  double: number;
  triple: number;
  four: number;
  six: number;
  wicket: number;
  wide: number;
  noball: number;
  bye: number;
  legbye: number;
}

const MODE_WEIGHTS: Record<SimulationMode, OutcomeWeights> = {
  balanced: {
    dot: 26,
    single: 30,
    double: 10,
    triple: 2,
    four: 12,
    six: 6,
    wicket: 6,
    wide: 4,
    noball: 1.5,
    bye: 1,
    legbye: 1.5,
  },
  batting_paradise: {
    dot: 14,
    single: 26,
    double: 10,
    triple: 2,
    four: 20,
    six: 16,
    wicket: 3,
    wide: 5,
    noball: 2,
    bye: 1,
    legbye: 1,
  },
  bowling_minefield: {
    dot: 42,
    single: 24,
    double: 5,
    triple: 1,
    four: 6,
    six: 2,
    wicket: 12,
    wide: 3,
    noball: 1,
    bye: 2,
    legbye: 2,
  },
  thriller: {
    dot: 18,
    single: 18,
    double: 8,
    triple: 2,
    four: 16,
    six: 18,
    wicket: 12,
    wide: 4,
    noball: 2,
    bye: 1,
    legbye: 1,
  },
};

const WICKET_TYPES: WicketType[] = [
  "caught",
  "caught",
  "caught",
  "bowled",
  "bowled",
  "lbw",
  "run out",
  "stumped",
];

function pickWeighted(weights: OutcomeWeights, rng: () => number): keyof OutcomeWeights {
  const entries = Object.entries(weights) as Array<[keyof OutcomeWeights, number]>;
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [key, weight] of entries) {
    r -= weight;
    if (r <= 0) return key;
  }
  return "dot";
}

export function generateRandomDelivery(
  mode: SimulationMode = "balanced",
  rng: () => number = Math.random
): DeliveryEvent {
  const weights = MODE_WEIGHTS[mode] ?? MODE_WEIGHTS.balanced;
  const pick = pickWeighted(weights, rng);

  switch (pick) {
    case "dot":
      return { runsOffBat: 0 };
    case "single":
      return { runsOffBat: 1 };
    case "double":
      return { runsOffBat: 2 };
    case "triple":
      return { runsOffBat: 3 };
    case "four":
      return { runsOffBat: 4 };
    case "six":
      return { runsOffBat: 6 };
    case "wicket": {
      const wicketType = WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)];
      return {
        isWicket: true,
        wicketType,
        runsOffBat: 0,
        dismissedBatter: wicketType === "run out" && rng() < 0.35 ? "non_striker" : "striker",
      };
    }
    case "wide":
      return {
        extraType: "wide" as ExtraType,
        extraRuns: rng() < 0.12 ? 2 : 1,
      };
    case "noball": {
      const roll = rng();
      const runsOffBat = roll < 0.45 ? 0 : roll < 0.7 ? 1 : roll < 0.9 ? 4 : 6;
      return {
        extraType: "noball" as ExtraType,
        extraRuns: 1,
        runsOffBat,
      };
    }
    case "bye":
      return {
        extraType: "bye" as ExtraType,
        extraRuns: rng() < 0.8 ? 1 : 2,
      };
    case "legbye":
      return {
        extraType: "legbye" as ExtraType,
        extraRuns: rng() < 0.75 ? 1 : 2,
      };
  }
}
