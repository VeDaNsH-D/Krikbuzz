export type PlayerFormat = "ODI" | "T20I" | "Test";

export interface FormatStatLine {
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  hundreds: number;
  fifties: number;
  highestScore: string;
  wickets: number;
  economy: number;
  bowlingAverage: number;
  fiveWickets: number;
  fourWickets: number;
  bestBowling: string;
}

export interface PlayerProfile {
  slug: string;
  name: string;
  teamShort: "IND" | "AUS" | "ENG" | "SA" | "MI" | "CSK";
  nationality: string;
  dob: string;
  role: "Batter" | "Bowler" | "All-rounder" | "WK-Batter";
  battingStyle: string;
  bowlingStyle: string;
  jerseyNumber: number;
  tags: string[];
  franchise: string;
  primaryMode: "batting" | "bowling";
  stats: Record<PlayerFormat, FormatStatLine>;
  recentForm: Array<{ label: string; value: number }>;
  photoUrl?: string | null;
}

const ZERO: FormatStatLine = {
  matches: 0,
  runs: 0,
  average: 0,
  strikeRate: 0,
  hundreds: 0,
  fifties: 0,
  highestScore: "0",
  wickets: 0,
  economy: 0,
  bowlingAverage: 0,
  fiveWickets: 0,
  fourWickets: 0,
  bestBowling: "0/0",
};

export function toSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const PLAYERS_DATA: PlayerProfile[] = [
  {
    slug: "virat-kohli",
    name: "Virat Kohli",
    teamShort: "IND",
    nationality: "Indian",
    dob: "5 November 1988",
    role: "Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Medium",
    jerseyNumber: 18,
    tags: ["Batter", "Top Order", "India", "IPL", "RCB"],
    franchise: "RCB",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 295, runs: 13906, average: 58.18, strikeRate: 93.54, hundreds: 50, fifties: 72, highestScore: "183", wickets: 5, economy: 6.22, bowlingAverage: 136.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/13" },
      Test: { matches: 123, runs: 9230, average: 46.85, strikeRate: 55.58, hundreds: 30, fifties: 31, highestScore: "254*", wickets: 0, economy: 2.88, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 125, runs: 4188, average: 48.69, strikeRate: 137.04, hundreds: 1, fifties: 38, highestScore: "122*", wickets: 4, economy: 8.05, bowlingAverage: 51.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/13" },
    },
    recentForm: [
      { label: "vs AUS", value: 76 },
      { label: "vs SA", value: 42 },
      { label: "vs ENG", value: 112 },
      { label: "vs NZ", value: 54 },
      { label: "vs SL", value: 87 },
    ],
  },
  {
    slug: "rohit-sharma",
    name: "Rohit Sharma",
    teamShort: "IND",
    nationality: "Indian",
    dob: "30 April 1987",
    role: "Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 45,
    tags: ["Opener", "Captain", "India", "IPL", "MI"],
    franchise: "MI",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 265, runs: 10866, average: 49.16, strikeRate: 92.43, hundreds: 31, fifties: 57, highestScore: "264", wickets: 9, economy: 5.21, bowlingAverage: 59.5, fiveWickets: 0, fourWickets: 0, bestBowling: "2/27" },
      Test: { matches: 67, runs: 4301, average: 40.57, strikeRate: 57.05, hundreds: 12, fifties: 18, highestScore: "212", wickets: 2, economy: 3.47, bowlingAverage: 112.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/26" },
      T20I: { matches: 159, runs: 4231, average: 32.05, strikeRate: 140.89, hundreds: 5, fifties: 32, highestScore: "121*", wickets: 1, economy: 9.97, bowlingAverage: 113.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/22" },
    },
    recentForm: [
      { label: "vs AUS", value: 92 },
      { label: "vs ENG", value: 57 },
      { label: "vs SA", value: 9 },
      { label: "vs SL", value: 64 },
      { label: "vs NZ", value: 52 },
    ],
  },
  {
    slug: "jasprit-bumrah",
    name: "Jasprit Bumrah",
    teamShort: "IND",
    nationality: "Indian",
    dob: "6 December 1993",
    role: "Bowler",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Fast",
    jerseyNumber: 93,
    tags: ["Pace Spearhead", "Death Bowler", "India", "MI"],
    franchise: "MI",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 89, runs: 91, average: 7.58, strikeRate: 64.08, hundreds: 0, fifties: 0, highestScore: "16", wickets: 149, economy: 4.59, bowlingAverage: 23.55, fiveWickets: 2, fourWickets: 6, bestBowling: "6/19" },
      Test: { matches: 45, runs: 332, average: 7.21, strikeRate: 44.32, hundreds: 0, fifties: 0, highestScore: "34*", wickets: 205, economy: 2.75, bowlingAverage: 19.4, fiveWickets: 13, fourWickets: 7, bestBowling: "6/27" },
      T20I: { matches: 70, runs: 8, average: 2.66, strikeRate: 61.53, hundreds: 0, fifties: 0, highestScore: "7", wickets: 89, economy: 6.27, bowlingAverage: 17.74, fiveWickets: 0, fourWickets: 0, bestBowling: "3/7" },
    },
    recentForm: [
      { label: "vs AUS", value: 5 },
      { label: "vs AUS", value: 4 },
      { label: "vs ENG", value: 6 },
      { label: "vs SA", value: 2 },
      { label: "vs NZ", value: 3 },
    ],
  },
  {
    slug: "suryakumar-yadav",
    name: "Suryakumar Yadav",
    teamShort: "IND",
    nationality: "Indian",
    dob: "14 September 1990",
    role: "Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 63,
    tags: ["360° Batter", "T20I Specialist", "India", "MI"],
    franchise: "MI",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 37, runs: 773, average: 25.76, strikeRate: 105.02, hundreds: 0, fifties: 4, highestScore: "72*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { matches: 1, runs: 8, average: 8.0, strikeRate: 40.0, hundreds: 0, fifties: 0, highestScore: "8", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 78, runs: 2570, average: 40.79, strikeRate: 167.86, hundreds: 4, fifties: 21, highestScore: "117", wickets: 2, economy: 10.66, bowlingAverage: 16.0, fiveWickets: 0, fourWickets: 0, bestBowling: "2/5" },
    },
    recentForm: [
      { label: "vs SA", value: 75 },
      { label: "vs BAN", value: 29 },
      { label: "vs SL", value: 58 },
      { label: "vs ENG", value: 47 },
      { label: "vs AUS", value: 31 },
    ],
  },
  {
    slug: "hardik-pandya",
    name: "Hardik Pandya",
    teamShort: "IND",
    nationality: "Indian",
    dob: "11 October 1993",
    role: "All-rounder",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Fast-medium",
    jerseyNumber: 33,
    tags: ["All-rounder", "Finisher", "India", "MI"],
    franchise: "MI",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 86, runs: 1769, average: 34.01, strikeRate: 110.35, hundreds: 0, fifties: 11, highestScore: "92*", wickets: 84, economy: 5.55, bowlingAverage: 35.2, fiveWickets: 0, fourWickets: 1, bestBowling: "4/24" },
      Test: { matches: 11, runs: 532, average: 31.29, strikeRate: 73.88, hundreds: 1, fifties: 4, highestScore: "108", wickets: 17, economy: 3.38, bowlingAverage: 31.05, fiveWickets: 1, fourWickets: 0, bestBowling: "5/28" },
      T20I: { matches: 109, runs: 1700, average: 28.33, strikeRate: 147.82, hundreds: 0, fifties: 4, highestScore: "71*", wickets: 89, economy: 8.15, bowlingAverage: 26.25, fiveWickets: 0, fourWickets: 2, bestBowling: "4/16" },
    },
    recentForm: [
      { label: "vs BAN", value: 47 },
      { label: "vs SA", value: 39 },
      { label: "vs ENG", value: 23 },
      { label: "vs AUS", value: 27 },
      { label: "vs PAK", value: 40 },
    ],
  },
  {
    slug: "rishabh-pant",
    name: "Rishabh Pant",
    teamShort: "IND",
    nationality: "Indian",
    dob: "4 October 1997",
    role: "WK-Batter",
    battingStyle: "Left-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 17,
    tags: ["WK-Batter", "Left Handed", "India", "IPL"],
    franchise: "LSG",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 31, runs: 871, average: 33.5, strikeRate: 106.21, hundreds: 1, fifties: 5, highestScore: "125*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { matches: 43, runs: 2948, average: 42.11, strikeRate: 73.62, hundreds: 6, fifties: 15, highestScore: "159*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 76, runs: 1209, average: 23.25, strikeRate: 127.26, hundreds: 0, fifties: 3, highestScore: "65*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
    },
    recentForm: [
      { label: "vs AUS", value: 61 },
      { label: "vs NZ", value: 99 },
      { label: "vs BAN", value: 109 },
      { label: "vs SL", value: 49 },
      { label: "vs SA", value: 36 },
    ],
  },
  {
    slug: "ravindra-jadeja",
    name: "Ravindra Jadeja",
    teamShort: "IND",
    nationality: "Indian",
    dob: "6 December 1988",
    role: "All-rounder",
    battingStyle: "Left-handed",
    bowlingStyle: "Slow Left-arm Orthodox",
    jerseyNumber: 8,
    tags: ["All-rounder", "Spinner", "India", "CSK"],
    franchise: "CSK",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 197, runs: 2756, average: 32.42, strikeRate: 85.06, hundreds: 0, fifties: 13, highestScore: "87", wickets: 220, economy: 4.88, bowlingAverage: 36.07, fiveWickets: 2, fourWickets: 7, bestBowling: "5/33" },
      Test: { matches: 80, runs: 3370, average: 34.74, strikeRate: 57.58, hundreds: 4, fifties: 22, highestScore: "175*", wickets: 323, economy: 2.52, bowlingAverage: 24.14, fiveWickets: 15, fourWickets: 15, bestBowling: "7/42" },
      T20I: { matches: 74, runs: 515, average: 21.45, strikeRate: 127.16, hundreds: 0, fifties: 0, highestScore: "46*", wickets: 54, economy: 7.13, bowlingAverage: 29.85, fiveWickets: 0, fourWickets: 0, bestBowling: "3/15" },
    },
    recentForm: [
      { label: "vs AUS", value: 4 },
      { label: "vs NZ", value: 5 },
      { label: "vs BAN", value: 3 },
      { label: "vs ENG", value: 5 },
      { label: "vs SA", value: 2 },
    ],
  },
  {
    slug: "travis-head",
    name: "Travis Head",
    teamShort: "AUS",
    nationality: "Australian",
    dob: "29 December 1993",
    role: "Batter",
    battingStyle: "Left-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 62,
    tags: ["Opener", "Left Handed", "Australia", "SRH"],
    franchise: "SRH",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 69, runs: 2645, average: 44.08, strikeRate: 104.25, hundreds: 6, fifties: 16, highestScore: "154*", wickets: 23, economy: 5.79, bowlingAverage: 47.0, fiveWickets: 0, fourWickets: 0, bestBowling: "2/28" },
      Test: { matches: 54, runs: 3630, average: 43.21, strikeRate: 66.85, hundreds: 9, fifties: 17, highestScore: "175", wickets: 14, economy: 3.31, bowlingAverage: 28.0, fiveWickets: 0, fourWickets: 1, bestBowling: "4/10" },
      T20I: { matches: 38, runs: 1093, average: 33.12, strikeRate: 160.49, hundreds: 0, fifties: 5, highestScore: "91", wickets: 1, economy: 9.0, bowlingAverage: 108.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/16" },
    },
    recentForm: [
      { label: "vs IND", value: 152 },
      { label: "vs IND", value: 140 },
      { label: "vs ENG", value: 80 },
      { label: "vs SCO", value: 80 },
      { label: "vs PAK", value: 64 },
    ],
  },
  {
    slug: "pat-cummins",
    name: "Pat Cummins",
    teamShort: "AUS",
    nationality: "Australian",
    dob: "8 May 1993",
    role: "Bowler",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Fast",
    jerseyNumber: 30,
    tags: ["Captain", "Fast Bowler", "Australia", "SRH"],
    franchise: "SRH",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 88, runs: 486, average: 13.88, strikeRate: 71.15, hundreds: 0, fifties: 0, highestScore: "37", wickets: 141, economy: 5.24, bowlingAverage: 28.78, fiveWickets: 1, fourWickets: 3, bestBowling: "5/70" },
      Test: { matches: 67, runs: 1421, average: 16.52, strikeRate: 44.32, hundreds: 0, fifties: 3, highestScore: "64*", wickets: 294, economy: 2.91, bowlingAverage: 22.43, fiveWickets: 13, fourWickets: 15, bestBowling: "6/23" },
      T20I: { matches: 57, runs: 158, average: 12.15, strikeRate: 112.05, hundreds: 0, fifties: 0, highestScore: "28", wickets: 66, economy: 7.42, bowlingAverage: 23.57, fiveWickets: 0, fourWickets: 0, bestBowling: "3/15" },
    },
    recentForm: [
      { label: "vs IND", value: 5 },
      { label: "vs IND", value: 3 },
      { label: "vs NZ", value: 4 },
      { label: "vs PAK", value: 5 },
      { label: "vs BAN", value: 3 },
    ],
  },
  {
    slug: "mitchell-starc",
    name: "Mitchell Starc",
    teamShort: "AUS",
    nationality: "Australian",
    dob: "30 January 1990",
    role: "Bowler",
    battingStyle: "Left-handed",
    bowlingStyle: "Left-arm Fast",
    jerseyNumber: 56,
    tags: ["Left-arm Pace", "Swing", "Australia", "DC"],
    franchise: "DC",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 127, runs: 590, average: 13.72, strikeRate: 83.21, hundreds: 0, fifties: 0, highestScore: "52*", wickets: 244, economy: 5.26, bowlingAverage: 23.4, fiveWickets: 9, fourWickets: 12, bestBowling: "6/28" },
      Test: { matches: 94, runs: 2147, average: 20.84, strikeRate: 51.31, hundreds: 0, fifties: 10, highestScore: "99", wickets: 376, economy: 3.39, bowlingAverage: 27.64, fiveWickets: 15, fourWickets: 21, bestBowling: "6/48" },
      T20I: { matches: 65, runs: 99, average: 11.0, strikeRate: 97.05, hundreds: 0, fifties: 0, highestScore: "14", wickets: 79, economy: 7.74, bowlingAverage: 23.81, fiveWickets: 0, fourWickets: 1, bestBowling: "4/20" },
    },
    recentForm: [
      { label: "vs IND", value: 6 },
      { label: "vs IND", value: 3 },
      { label: "vs ENG", value: 4 },
      { label: "vs WI", value: 4 },
      { label: "vs PAK", value: 3 },
    ],
  },
  {
    slug: "glenn-maxwell",
    name: "Glenn Maxwell",
    teamShort: "AUS",
    nationality: "Australian",
    dob: "14 October 1988",
    role: "All-rounder",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 32,
    tags: ["All-rounder", "Big Hitter", "Australia", "PBKS"],
    franchise: "PBKS",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 145, runs: 3948, average: 33.74, strikeRate: 126.74, hundreds: 4, fifties: 23, highestScore: "201*", wickets: 75, economy: 5.51, bowlingAverage: 46.28, fiveWickets: 0, fourWickets: 4, bestBowling: "4/40" },
      Test: { matches: 7, runs: 339, average: 26.07, strikeRate: 63.48, hundreds: 1, fifties: 0, highestScore: "104", wickets: 8, economy: 3.12, bowlingAverage: 42.62, fiveWickets: 0, fourWickets: 0, bestBowling: "2/52" },
      T20I: { matches: 113, runs: 2600, average: 29.88, strikeRate: 155.13, hundreds: 5, fifties: 11, highestScore: "145*", wickets: 43, economy: 7.45, bowlingAverage: 28.48, fiveWickets: 0, fourWickets: 0, bestBowling: "3/10" },
    },
    recentForm: [
      { label: "vs PAK", value: 107 },
      { label: "vs IND", value: 62 },
      { label: "vs ENG", value: 32 },
      { label: "vs SCO", value: 22 },
      { label: "vs AFG", value: 59 },
    ],
  },
  {
    slug: "steve-smith",
    name: "Steve Smith",
    teamShort: "AUS",
    nationality: "Australian",
    dob: "2 June 1989",
    role: "Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Legbreak",
    jerseyNumber: 49,
    tags: ["Test Great", "Top Order", "Australia"],
    franchise: "Sixers",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 165, runs: 5662, average: 43.55, strikeRate: 87.35, hundreds: 12, fifties: 34, highestScore: "164", wickets: 28, economy: 5.38, bowlingAverage: 34.67, fiveWickets: 0, fourWickets: 0, bestBowling: "3/16" },
      Test: { matches: 114, runs: 9999, average: 56.17, strikeRate: 53.55, hundreds: 34, fifties: 41, highestScore: "239", wickets: 19, economy: 3.16, bowlingAverage: 55.63, fiveWickets: 0, fourWickets: 0, bestBowling: "3/18" },
      T20I: { matches: 67, runs: 1094, average: 24.86, strikeRate: 125.45, hundreds: 0, fifties: 5, highestScore: "90", wickets: 17, economy: 7.45, bowlingAverage: 22.17, fiveWickets: 0, fourWickets: 0, bestBowling: "3/20" },
    },
    recentForm: [
      { label: "vs IND", value: 140 },
      { label: "vs IND", value: 101 },
      { label: "vs ENG", value: 68 },
      { label: "vs NZ", value: 31 },
      { label: "vs WI", value: 91 },
    ],
  },
  {
    slug: "jos-buttler",
    name: "Jos Buttler",
    teamShort: "ENG",
    nationality: "English",
    dob: "8 September 1990",
    role: "WK-Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 63,
    tags: ["WK-Batter", "Captain", "England", "GT"],
    franchise: "GT",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 181, runs: 5022, average: 39.54, strikeRate: 117.11, hundreds: 11, fifties: 26, highestScore: "162*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { matches: 57, runs: 2907, average: 31.94, strikeRate: 63.36, hundreds: 2, fifties: 18, highestScore: "152", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 129, runs: 3389, average: 35.67, strikeRate: 146.51, hundreds: 1, fifties: 25, highestScore: "101*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
    },
    recentForm: [
      { label: "vs WI", value: 83 },
      { label: "vs USA", value: 83 },
      { label: "vs AUS", value: 42 },
      { label: "vs IND", value: 23 },
      { label: "vs SA", value: 17 },
    ],
  },
  {
    slug: "jofra-archer",
    name: "Jofra Archer",
    teamShort: "ENG",
    nationality: "English",
    dob: "1 April 1995",
    role: "Bowler",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Fast",
    jerseyNumber: 22,
    tags: ["Express Pace", "Death Bowler", "England", "RR"],
    franchise: "RR",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 27, runs: 72, average: 8.0, strikeRate: 78.26, hundreds: 0, fifties: 0, highestScore: "18*", wickets: 47, economy: 4.86, bowlingAverage: 25.04, fiveWickets: 0, fourWickets: 1, bestBowling: "6/40" },
      Test: { matches: 13, runs: 155, average: 8.15, strikeRate: 48.89, hundreds: 0, fifties: 0, highestScore: "30", wickets: 42, economy: 3.04, bowlingAverage: 31.04, fiveWickets: 3, fourWickets: 0, bestBowling: "6/45" },
      T20I: { matches: 29, runs: 41, average: 8.2, strikeRate: 120.58, hundreds: 0, fifties: 0, highestScore: "12*", wickets: 35, economy: 7.75, bowlingAverage: 23.02, fiveWickets: 0, fourWickets: 1, bestBowling: "4/33" },
    },
    recentForm: [
      { label: "vs AUS", value: 3 },
      { label: "vs WI", value: 2 },
      { label: "vs SA", value: 3 },
      { label: "vs USA", value: 1 },
      { label: "vs OMN", value: 3 },
    ],
  },
  {
    slug: "heinrich-klaasen",
    name: "Heinrich Klaasen",
    teamShort: "SA",
    nationality: "South African",
    dob: "30 July 1991",
    role: "WK-Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 45,
    tags: ["Power Hitter", "WK-Batter", "South Africa", "SRH"],
    franchise: "SRH",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 58, runs: 2074, average: 44.12, strikeRate: 117.44, hundreds: 4, fifties: 10, highestScore: "174", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { matches: 4, runs: 104, average: 13.0, strikeRate: 44.82, hundreds: 0, fifties: 0, highestScore: "35", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 58, runs: 1000, average: 23.25, strikeRate: 141.84, hundreds: 0, fifties: 5, highestScore: "81", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
    },
    recentForm: [
      { label: "vs PAK", value: 97 },
      { label: "vs PAK", value: 86 },
      { label: "vs IND", value: 52 },
      { label: "vs IND", value: 41 },
      { label: "vs ENG", value: 46 },
    ],
  },
  {
    slug: "kagiso-rabada",
    name: "Kagiso Rabada",
    teamShort: "SA",
    nationality: "South African",
    dob: "25 May 1995",
    role: "Bowler",
    battingStyle: "Left-handed",
    bowlingStyle: "Right-arm Fast",
    jerseyNumber: 25,
    tags: ["Fast Bowler", "Wicket Taker", "South Africa", "GT"],
    franchise: "GT",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 101, runs: 367, average: 13.59, strikeRate: 78.25, hundreds: 0, fifties: 0, highestScore: "31*", wickets: 157, economy: 4.99, bowlingAverage: 27.64, fiveWickets: 2, fourWickets: 7, bestBowling: "6/16" },
      Test: { matches: 69, runs: 1030, average: 12.11, strikeRate: 44.56, hundreds: 0, fifties: 0, highestScore: "47", wickets: 325, economy: 3.31, bowlingAverage: 21.8, fiveWickets: 16, fourWickets: 13, bestBowling: "7/112" },
      T20I: { matches: 65, runs: 71, average: 7.1, strikeRate: 97.26, hundreds: 0, fifties: 0, highestScore: "19", wickets: 71, economy: 8.39, bowlingAverage: 26.87, fiveWickets: 0, fourWickets: 0, bestBowling: "3/18" },
    },
    recentForm: [
      { label: "vs PAK", value: 4 },
      { label: "vs SL", value: 3 },
      { label: "vs BAN", value: 6 },
      { label: "vs IND", value: 3 },
      { label: "vs WI", value: 4 },
    ],
  },
  {
    slug: "ms-dhoni",
    name: "MS Dhoni",
    teamShort: "CSK",
    nationality: "Indian",
    dob: "7 July 1981",
    role: "WK-Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Medium",
    jerseyNumber: 7,
    tags: ["Legend", "Finisher", "India", "CSK"],
    franchise: "CSK",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 350, runs: 10773, average: 50.57, strikeRate: 87.56, hundreds: 10, fifties: 73, highestScore: "183*", wickets: 1, economy: 5.16, bowlingAverage: 31.0, fiveWickets: 0, fourWickets: 0, bestBowling: "1/14" },
      Test: { matches: 90, runs: 4876, average: 38.09, strikeRate: 59.11, hundreds: 6, fifties: 33, highestScore: "224", wickets: 0, economy: 3.12, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      T20I: { matches: 98, runs: 1617, average: 37.6, strikeRate: 126.13, hundreds: 0, fifties: 2, highestScore: "56", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
    },
    recentForm: [
      { label: "vs MI", value: 20 },
      { label: "vs DC", value: 37 },
      { label: "vs RCB", value: 25 },
      { label: "vs LSG", value: 28 },
      { label: "vs GT", value: 26 },
    ],
  },
  {
    slug: "ruturaj-gaikwad",
    name: "Ruturaj Gaikwad",
    teamShort: "CSK",
    nationality: "Indian",
    dob: "31 January 1997",
    role: "Batter",
    battingStyle: "Right-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 31,
    tags: ["Opener", "Captain", "India", "CSK"],
    franchise: "CSK",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 6, runs: 115, average: 19.16, strikeRate: 73.24, hundreds: 0, fifties: 1, highestScore: "71", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { ...ZERO },
      T20I: { matches: 23, runs: 633, average: 39.56, strikeRate: 143.53, hundreds: 1, fifties: 4, highestScore: "123*", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
    },
    recentForm: [
      { label: "vs ZIM", value: 77 },
      { label: "vs ZIM", value: 49 },
      { label: "vs AUS", value: 123 },
      { label: "vs LSG", value: 108 },
      { label: "vs MI", value: 69 },
    ],
  },
  {
    slug: "tilak-varma",
    name: "Tilak Varma",
    teamShort: "MI",
    nationality: "Indian",
    dob: "8 November 2002",
    role: "Batter",
    battingStyle: "Left-handed",
    bowlingStyle: "Right-arm Offbreak",
    jerseyNumber: 9,
    tags: ["Left Handed", "Middle Order", "India", "MI"],
    franchise: "MI",
    primaryMode: "batting",
    stats: {
      ODI: { matches: 4, runs: 68, average: 22.66, strikeRate: 77.27, hundreds: 0, fifties: 0, highestScore: "52", wickets: 0, economy: 0, bowlingAverage: 0, fiveWickets: 0, fourWickets: 0, bestBowling: "0/0" },
      Test: { ...ZERO },
      T20I: { matches: 20, runs: 616, average: 51.33, strikeRate: 158.76, hundreds: 2, fifties: 2, highestScore: "120*", wickets: 2, economy: 8.11, bowlingAverage: 27.5, fiveWickets: 0, fourWickets: 0, bestBowling: "1/17" },
    },
    recentForm: [
      { label: "vs SA", value: 120 },
      { label: "vs SA", value: 107 },
      { label: "vs ENG", value: 72 },
      { label: "vs MI", value: 65 },
      { label: "vs DC", value: 63 },
    ],
  },
  {
    slug: "trent-boult",
    name: "Trent Boult",
    teamShort: "MI",
    nationality: "New Zealander",
    dob: "22 July 1989",
    role: "Bowler",
    battingStyle: "Right-handed",
    bowlingStyle: "Left-arm Fast-medium",
    jerseyNumber: 18,
    tags: ["Swing Master", "Powerplay", "NZ", "MI"],
    franchise: "MI",
    primaryMode: "bowling",
    stats: {
      ODI: { matches: 114, runs: 213, average: 9.26, strikeRate: 63.2, hundreds: 0, fifties: 0, highestScore: "21*", wickets: 211, economy: 4.98, bowlingAverage: 24.38, fiveWickets: 6, fourWickets: 10, bestBowling: "7/34" },
      Test: { matches: 78, runs: 759, average: 15.18, strikeRate: 61.3, hundreds: 0, fifties: 1, highestScore: "52*", wickets: 317, economy: 3.0, bowlingAverage: 27.49, fiveWickets: 10, fourWickets: 13, bestBowling: "6/30" },
      T20I: { matches: 61, runs: 58, average: 6.44, strikeRate: 76.31, hundreds: 0, fifties: 0, highestScore: "16", wickets: 83, economy: 7.68, bowlingAverage: 21.43, fiveWickets: 0, fourWickets: 2, bestBowling: "4/13" },
    },
    recentForm: [
      { label: "vs PNG", value: 2 },
      { label: "vs UGA", value: 2 },
      { label: "vs WI", value: 3 },
      { label: "vs AFG", value: 2 },
      { label: "vs SL", value: 3 },
    ],
  },
];

// Cache Wikipedia public portrait thumbnails in memory so we only fetch once per player
const photoCache = new Map<string, string | null>();

export async function fetchPlayerPortrait(name: string): Promise<string | null> {
  if (photoCache.has(name)) return photoCache.get(name) ?? null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replace(/\s+/g, "_"))}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "KrikbuzzLive/1.0 (+https://krikbuzz.live)" },
    });
    if (!res.ok) {
      photoCache.set(name, null);
      return null;
    }
    const data = (await res.json()) as {
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    };
    const raw = data.thumbnail?.source ?? data.originalimage?.source ?? null;
    photoCache.set(name, raw);
    return raw;
  } catch {
    photoCache.set(name, null);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function aggregatePlayerStats(player: PlayerProfile): FormatStatLine {
  const f = [player.stats.ODI, player.stats.Test, player.stats.T20I];
  const matches = f.reduce((s, x) => s + x.matches, 0);
  const runs = f.reduce((s, x) => s + x.runs, 0);
  const hundreds = f.reduce((s, x) => s + x.hundreds, 0);
  const fifties = f.reduce((s, x) => s + x.fifties, 0);
  const wickets = f.reduce((s, x) => s + x.wickets, 0);
  const fiveWickets = f.reduce((s, x) => s + x.fiveWickets, 0);
  const fourWickets = f.reduce((s, x) => s + x.fourWickets, 0);

  const weightedAvg =
    runs > 0
      ? Math.round((f.reduce((s, x) => s + x.average * x.runs, 0) / runs) * 100) / 100
      : 0;
  const weightedSr =
    runs > 0
      ? Math.round((f.reduce((s, x) => s + x.strikeRate * x.runs, 0) / runs) * 100) / 100
      : 0;
  const weightedEcon =
    wickets > 0
      ? Math.round((f.reduce((s, x) => s + x.economy * x.wickets, 0) / wickets) * 100) / 100
      : 0;
  const weightedBowlAvg =
    wickets > 0
      ? Math.round((f.reduce((s, x) => s + x.bowlingAverage * x.wickets, 0) / wickets) * 100) / 100
      : 0;

  let highest = "0";
  let highestNum = -1;
  for (const x of f) {
    const n = Number.parseInt(x.highestScore.replace("*", ""), 10) || 0;
    if (n > highestNum) {
      highestNum = n;
      highest = x.highestScore;
    }
  }

  let bestBowl = "0/0";
  let bestW = -1;
  for (const x of f) {
    const [wStr] = x.bestBowling.split("/");
    const w = Number.parseInt(wStr, 10) || 0;
    if (w > bestW) {
      bestW = w;
      bestBowl = x.bestBowling;
    }
  }

  return {
    matches,
    runs,
    average: weightedAvg,
    strikeRate: weightedSr,
    hundreds,
    fifties,
    highestScore: highest,
    wickets,
    economy: weightedEcon,
    bowlingAverage: weightedBowlAvg,
    fiveWickets,
    fourWickets,
    bestBowling: bestBowl,
  };
}
