export type MatchFormat =
  | "SUPER_OVER"
  | "BLITZ_2"
  | "MINI_5"
  | "T10"
  | "T20"
  | "ODI";

export interface FormatSpec {
  id: MatchFormat;
  label: string;
  oversPerInnings: number;
  maxWickets: number;
  description: string;
}

export const MATCH_FORMATS: Record<MatchFormat, FormatSpec> = {
  SUPER_OVER: {
    id: "SUPER_OVER",
    label: "Super Over",
    oversPerInnings: 1,
    maxWickets: 2,
    description: "1 over shootout, 2 wickets max",
  },
  BLITZ_2: {
    id: "BLITZ_2",
    label: "2-Over Blitz",
    oversPerInnings: 2,
    maxWickets: 10,
    description: "Fast 2-over innings for quick demos",
  },
  MINI_5: {
    id: "MINI_5",
    label: "5-Over Mini",
    oversPerInnings: 5,
    maxWickets: 10,
    description: "Short 5-over thriller",
  },
  T10: {
    id: "T10",
    label: "T10",
    oversPerInnings: 10,
    maxWickets: 10,
    description: "10 overs per side",
  },
  T20: {
    id: "T20",
    label: "T20",
    oversPerInnings: 20,
    maxWickets: 10,
    description: "Classic 20-over match",
  },
  ODI: {
    id: "ODI",
    label: "ODI",
    oversPerInnings: 50,
    maxWickets: 10,
    description: "Full 50-over One Day International",
  },
};

export const FORMAT_LIST: FormatSpec[] = Object.values(MATCH_FORMATS);

export function resolveFormat(input: string | undefined): FormatSpec {
  if (input && input in MATCH_FORMATS) {
    return MATCH_FORMATS[input as MatchFormat];
  }
  return MATCH_FORMATS.BLITZ_2;
}
