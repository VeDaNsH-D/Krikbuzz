export type PlayerFormat = "ODI" | "T20I" | "Test";
export type InternationalTeamCode = "IND" | "AUS" | "ENG" | "SA" | "NZ" | "PAK" | "SL";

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
  teamShort: InternationalTeamCode;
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

const TEAM_FULL: Record<InternationalTeamCode, { country: string; nationality: string }> = {
  IND: { country: "India", nationality: "Indian" },
  AUS: { country: "Australia", nationality: "Australian" },
  ENG: { country: "England", nationality: "English" },
  SA: { country: "South Africa", nationality: "South African" },
  NZ: { country: "New Zealand", nationality: "New Zealander" },
  PAK: { country: "Pakistan", nationality: "Pakistani" },
  SL: { country: "Sri Lanka", nationality: "Sri Lankan" },
};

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

// Tuple helpers keep all 7 full international squads readable & strongly typed
type BatTuple = [m: number, r: number, avg: number, sr: number, h: number, f: number, hs: string];
type BowlTuple = [w: number, econ: number, bAvg: number, f5: number, f4: number, bb: string];

function stat(bat: BatTuple, bowl: BowlTuple = [0, 0, 0, 0, 0, "0/0"]): FormatStatLine {
  return {
    matches: bat[0],
    runs: bat[1],
    average: bat[2],
    strikeRate: bat[3],
    hundreds: bat[4],
    fifties: bat[5],
    highestScore: bat[6],
    wickets: bowl[0],
    economy: bowl[1],
    bowlingAverage: bowl[2],
    fiveWickets: bowl[3],
    fourWickets: bowl[4],
    bestBowling: bowl[5],
  };
}

function makePlayer(input: {
  name: string;
  team: InternationalTeamCode;
  dob: string;
  role: PlayerProfile["role"];
  batStyle: string;
  bowlStyle: string;
  jersey: number;
  franchise: string;
  extraTags?: string[];
  primaryMode?: "batting" | "bowling";
  odi: FormatStatLine;
  test: FormatStatLine;
  t20i: FormatStatLine;
  form: Array<[string, number]>;
}): PlayerProfile {
  const meta = TEAM_FULL[input.team];
  return {
    slug: toSlug(input.name),
    name: input.name,
    teamShort: input.team,
    nationality: meta.nationality,
    dob: input.dob,
    role: input.role,
    battingStyle: input.batStyle,
    bowlingStyle: input.bowlStyle,
    jerseyNumber: input.jersey,
    tags: [input.role, input.batStyle, meta.country, ...(input.extraTags ?? [])],
    franchise: input.franchise,
    primaryMode: input.primaryMode ?? (input.role === "Bowler" ? "bowling" : "batting"),
    stats: {
      ODI: input.odi,
      Test: input.test,
      T20I: input.t20i,
    },
    recentForm: input.form.map(([label, value]) => ({ label, value })),
  };
}

export const PLAYERS_DATA: PlayerProfile[] = [
  // ===================== INDIA (15) =====================
  makePlayer({
    name: "Rohit Sharma", team: "IND", dob: "30 April 1987", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 45, franchise: "Mumbai",
    extraTags: ["Captain", "Opener"],
    odi: stat([265, 10866, 49.16, 92.43, 31, 57, "264"], [9, 5.21, 59.5, 0, 0, "2/27"]),
    test: stat([67, 4301, 40.57, 57.05, 12, 18, "212"], [2, 3.47, 112.0, 0, 0, "1/26"]),
    t20i: stat([159, 4231, 32.05, 140.89, 5, 32, "121*"], [1, 9.97, 113.0, 0, 0, "1/22"]),
    form: [["vs AUS", 92], ["vs ENG", 57], ["vs SA", 9], ["vs SL", 64], ["vs NZ", 52]],
  }),
  makePlayer({
    name: "Yashasvi Jaiswal", team: "IND", dob: "28 December 2001", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Legbreak", jersey: 64, franchise: "Rajasthan",
    extraTags: ["Opener"],
    odi: stat([1, 15, 15.0, 68.18, 0, 0, "15"]),
    test: stat([19, 1798, 52.88, 65.66, 4, 10, "214*"]),
    t20i: stat([23, 723, 36.15, 164.31, 1, 5, "100*"]),
    form: [["vs AUS", 161], ["vs AUS", 82], ["vs AUS", 84], ["vs ENG", 214], ["vs ZIM", 93]],
  }),
  makePlayer({
    name: "Shubman Gill", team: "IND", dob: "8 September 1999", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 77, franchise: "Gujarat",
    extraTags: ["Top Order"],
    odi: stat([47, 2328, 58.2, 101.74, 6, 13, "208"]),
    test: stat([32, 1893, 35.05, 59.92, 5, 7, "128"]),
    t20i: stat([21, 578, 30.42, 139.27, 1, 3, "126*"]),
    form: [["vs ENG", 87], ["vs ENG", 112], ["vs ZIM", 66], ["vs NZ", 90], ["vs BAN", 119]],
  }),
  makePlayer({
    name: "Virat Kohli", team: "IND", dob: "5 November 1988", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 18, franchise: "Bengaluru",
    extraTags: ["Top Order"],
    odi: stat([295, 13906, 58.18, 93.54, 50, 72, "183"], [5, 6.22, 136.0, 0, 0, "1/13"]),
    test: stat([123, 9230, 46.85, 55.58, 30, 31, "254*"]),
    t20i: stat([125, 4188, 48.69, 137.04, 1, 38, "122*"], [4, 8.05, 51.0, 0, 0, "1/13"]),
    form: [["vs AUS", 76], ["vs SA", 42], ["vs ENG", 112], ["vs NZ", 54], ["vs SL", 87]],
  }),
  makePlayer({
    name: "Suryakumar Yadav", team: "IND", dob: "14 September 1990", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 63, franchise: "Mumbai",
    extraTags: ["T20I Captain"],
    odi: stat([37, 773, 25.76, 105.02, 0, 4, "72*"]),
    test: stat([1, 8, 8.0, 40.0, 0, 0, "8"]),
    t20i: stat([78, 2570, 40.79, 167.86, 4, 21, "117"], [2, 10.66, 16.0, 0, 0, "2/5"]),
    form: [["vs SA", 75], ["vs BAN", 29], ["vs SL", 58], ["vs ENG", 47], ["vs AUS", 31]],
  }),
  makePlayer({
    name: "KL Rahul", team: "IND", dob: "18 April 1992", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 1, franchise: "Delhi",
    extraTags: ["Middle Order"],
    odi: stat([77, 2851, 49.15, 87.56, 7, 18, "112"]),
    test: stat([58, 3257, 33.57, 52.81, 8, 17, "199"]),
    t20i: stat([72, 2265, 37.75, 139.12, 2, 22, "110*"]),
    form: [["vs AUS", 84], ["vs AUS", 77], ["vs SA", 101], ["vs ENG", 86], ["vs NZ", 63]],
  }),
  makePlayer({
    name: "Rishabh Pant", team: "IND", dob: "4 October 1997", role: "WK-Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 17, franchise: "Lucknow",
    odi: stat([31, 871, 33.5, 106.21, 1, 5, "125*"]),
    test: stat([43, 2948, 42.11, 73.62, 6, 15, "159*"]),
    t20i: stat([76, 1209, 23.25, 127.26, 0, 3, "65*"]),
    form: [["vs AUS", 61], ["vs NZ", 99], ["vs BAN", 109], ["vs SL", 49], ["vs SA", 36]],
  }),
  makePlayer({
    name: "Tilak Varma", team: "IND", dob: "8 November 2002", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 9, franchise: "Mumbai",
    odi: stat([4, 68, 22.66, 77.27, 0, 0, "52"]),
    test: ZERO,
    t20i: stat([20, 616, 51.33, 158.76, 2, 2, "120*"], [2, 8.11, 27.5, 0, 0, "1/17"]),
    form: [["vs SA", 120], ["vs SA", 107], ["vs ENG", 72], ["vs BAN", 55], ["vs AUS", 42]],
  }),
  makePlayer({
    name: "Hardik Pandya", team: "IND", dob: "11 October 1993", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast-medium", jersey: 33, franchise: "Mumbai",
    odi: stat([86, 1769, 34.01, 110.35, 0, 11, "92*"], [84, 5.55, 35.2, 0, 1, "4/24"]),
    test: stat([11, 532, 31.29, 73.88, 1, 4, "108"], [17, 3.38, 31.05, 1, 0, "5/28"]),
    t20i: stat([109, 1700, 28.33, 147.82, 0, 4, "71*"], [89, 8.15, 26.25, 0, 2, "4/16"]),
    form: [["vs BAN", 47], ["vs SA", 39], ["vs ENG", 23], ["vs AUS", 27], ["vs PAK", 40]],
  }),
  makePlayer({
    name: "Ravindra Jadeja", team: "IND", dob: "6 December 1988", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 8, franchise: "Chennai",
    primaryMode: "bowling",
    odi: stat([197, 2756, 32.42, 85.06, 0, 13, "87"], [220, 4.88, 36.07, 2, 7, "5/33"]),
    test: stat([80, 3370, 34.74, 57.58, 4, 22, "175*"], [323, 2.52, 24.14, 15, 15, "7/42"]),
    t20i: stat([74, 515, 21.45, 127.16, 0, 0, "46*"], [54, 7.13, 29.85, 0, 0, "3/15"]),
    form: [["vs AUS", 4], ["vs NZ", 5], ["vs BAN", 3], ["vs ENG", 5], ["vs SA", 2]],
  }),
  makePlayer({
    name: "Axar Patel", team: "IND", dob: "20 January 1994", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 20, franchise: "Delhi",
    primaryMode: "bowling",
    odi: stat([60, 568, 22.72, 92.2, 0, 2, "64*"], [64, 4.5, 32.51, 0, 0, "3/24"]),
    test: stat([14, 646, 35.88, 55.64, 0, 4, "84"], [55, 2.41, 19.34, 5, 1, "6/38"]),
    t20i: stat([66, 498, 19.92, 141.47, 0, 1, "65"], [65, 7.3, 22.63, 0, 0, "3/9"]),
    form: [["vs SA", 3], ["vs ENG", 3], ["vs SL", 2], ["vs AUS", 2], ["vs BAN", 2]],
  }),
  makePlayer({
    name: "Kuldeep Yadav", team: "IND", dob: "14 December 1994", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Left-arm Wrist-spin", jersey: 23, franchise: "Delhi",
    odi: stat([106, 200, 11.11, 58.65, 0, 0, "19"], [172, 4.99, 26.0, 2, 7, "6/25"]),
    test: stat([13, 199, 13.26, 35.98, 0, 0, "40"], [56, 3.55, 22.16, 4, 2, "5/40"]),
    t20i: stat([40, 46, 15.33, 86.79, 0, 0, "23*"], [69, 6.77, 14.07, 2, 2, "5/17"]),
    form: [["vs SA", 3], ["vs ENG", 5], ["vs AUS", 2], ["vs BAN", 3], ["vs AFG", 2]],
  }),
  makePlayer({
    name: "Jasprit Bumrah", team: "IND", dob: "6 December 1993", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 93, franchise: "Mumbai",
    extraTags: ["Pace Spearhead"],
    odi: stat([89, 91, 7.58, 64.08, 0, 0, "16"], [149, 4.59, 23.55, 2, 6, "6/19"]),
    test: stat([45, 332, 7.21, 44.32, 0, 0, "34*"], [205, 2.75, 19.4, 13, 7, "6/27"]),
    t20i: stat([70, 8, 2.66, 61.53, 0, 0, "7"], [89, 6.27, 17.74, 0, 0, "3/7"]),
    form: [["vs AUS", 5], ["vs AUS", 4], ["vs ENG", 6], ["vs SA", 2], ["vs NZ", 3]],
  }),
  makePlayer({
    name: "Arshdeep Singh", team: "IND", dob: "5 February 1999", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Left-arm Fast-medium", jersey: 2, franchise: "Punjab",
    odi: stat([8, 43, 14.33, 84.31, 0, 0, "18"], [12, 5.21, 24.91, 1, 1, "5/37"]),
    test: ZERO,
    t20i: stat([60, 77, 11.0, 95.06, 0, 0, "12"], [95, 8.29, 18.1, 0, 2, "4/9"]),
    form: [["vs SA", 3], ["vs ENG", 2], ["vs BAN", 3], ["vs USA", 4], ["vs AUS", 3]],
  }),
  makePlayer({
    name: "Mohammed Shami", team: "IND", dob: "3 September 1990", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 11, franchise: "Hyderabad",
    odi: stat([101, 220, 7.85, 82.08, 0, 0, "25"], [195, 5.55, 23.68, 5, 10, "7/57"]),
    test: stat([64, 750, 12.09, 51.65, 0, 2, "56*"], [229, 3.3, 27.71, 6, 12, "6/56"]),
    t20i: stat([23, 0, 0, 0, 0, 0, "0"], [24, 8.94, 29.62, 0, 0, "3/15"]),
    form: [["vs NZ", 7], ["vs SL", 5], ["vs ENG", 4], ["vs AUS", 3], ["vs SA", 2]],
  }),

  // ===================== AUSTRALIA (11) =====================
  makePlayer({
    name: "Travis Head", team: "AUS", dob: "29 December 1993", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 62, franchise: "Hyderabad",
    odi: stat([69, 2645, 44.08, 104.25, 6, 16, "154*"], [23, 5.79, 47.0, 0, 0, "2/28"]),
    test: stat([54, 3630, 43.21, 66.85, 9, 17, "175"], [14, 3.31, 28.0, 0, 1, "4/10"]),
    t20i: stat([38, 1093, 33.12, 160.49, 0, 5, "91"], [1, 9.0, 108.0, 0, 0, "1/16"]),
    form: [["vs IND", 152], ["vs IND", 140], ["vs ENG", 80], ["vs SCO", 80], ["vs PAK", 64]],
  }),
  makePlayer({
    name: "Mitchell Marsh", team: "AUS", dob: "20 October 1991", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium-fast", jersey: 8, franchise: "Lucknow",
    extraTags: ["T20I Captain"],
    odi: stat([93, 2794, 36.76, 94.77, 3, 19, "177*"], [57, 5.56, 37.31, 1, 0, "5/33"]),
    test: stat([46, 2083, 28.53, 54.03, 3, 9, "181"], [51, 3.41, 40.41, 1, 2, "5/46"]),
    t20i: stat([65, 1629, 32.58, 134.96, 0, 9, "92*"], [17, 7.82, 27.64, 0, 0, "3/24"]),
    form: [["vs ENG", 71], ["vs IND", 47], ["vs SCO", 39], ["vs PAK", 31], ["vs NZ", 40]],
  }),
  makePlayer({
    name: "Steve Smith", team: "AUS", dob: "2 June 1989", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 49, franchise: "Sydney",
    extraTags: ["Top Order"],
    odi: stat([165, 5662, 43.55, 87.35, 12, 34, "164"], [28, 5.38, 34.67, 0, 0, "3/16"]),
    test: stat([114, 9999, 56.17, 53.55, 34, 41, "239"], [19, 3.16, 55.63, 0, 0, "3/18"]),
    t20i: stat([67, 1094, 24.86, 125.45, 0, 5, "90"], [17, 7.45, 22.17, 0, 0, "3/20"]),
    form: [["vs IND", 140], ["vs IND", 101], ["vs ENG", 68], ["vs NZ", 31], ["vs WI", 91]],
  }),
  makePlayer({
    name: "Marnus Labuschagne", team: "AUS", dob: "22 June 1994", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 33, franchise: "Brisbane",
    odi: stat([61, 1791, 35.82, 83.22, 2, 12, "124"], [12, 6.13, 37.5, 0, 0, "3/39"]),
    test: stat([55, 4331, 47.07, 52.87, 11, 23, "215"], [13, 3.52, 68.15, 0, 0, "3/39"]),
    t20i: stat([1, 2, 2.0, 66.66, 0, 0, "2"]),
    form: [["vs IND", 72], ["vs IND", 70], ["vs IND", 64], ["vs NZ", 90], ["vs ENG", 47]],
  }),
  makePlayer({
    name: "Glenn Maxwell", team: "AUS", dob: "14 October 1988", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 32, franchise: "Punjab",
    odi: stat([145, 3948, 33.74, 126.74, 4, 23, "201*"], [75, 5.51, 46.28, 0, 4, "4/40"]),
    test: stat([7, 339, 26.07, 63.48, 1, 0, "104"], [8, 3.12, 42.62, 0, 0, "2/52"]),
    t20i: stat([113, 2600, 29.88, 155.13, 5, 11, "145*"], [43, 7.45, 28.48, 0, 0, "3/10"]),
    form: [["vs PAK", 107], ["vs IND", 62], ["vs ENG", 32], ["vs SCO", 22], ["vs AFG", 59]],
  }),
  makePlayer({
    name: "Marcus Stoinis", team: "AUS", dob: "16 August 1989", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 17, franchise: "Punjab",
    odi: stat([71, 1495, 26.69, 93.49, 1, 6, "146*"], [48, 5.99, 43.12, 0, 0, "3/16"]),
    test: ZERO,
    t20i: stat([74, 1245, 31.92, 148.56, 0, 5, "78"], [45, 8.68, 22.97, 0, 1, "4/23"]),
    form: [["vs PAK", 61], ["vs IND", 45], ["vs SCO", 59], ["vs OMN", 67], ["vs ENG", 30]],
  }),
  makePlayer({
    name: "Alex Carey", team: "AUS", dob: "27 August 1991", role: "WK-Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Medium", jersey: 4, franchise: "Adelaide",
    odi: stat([76, 1980, 34.13, 89.26, 1, 10, "106"]),
    test: stat([37, 1574, 34.21, 56.13, 1, 9, "111"]),
    t20i: stat([38, 233, 11.09, 106.39, 0, 0, "37*"]),
    form: [["vs IND", 70], ["vs ENG", 77], ["vs NZ", 98], ["vs WI", 65], ["vs PAK", 53]],
  }),
  makePlayer({
    name: "Pat Cummins", team: "AUS", dob: "8 May 1993", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 30, franchise: "Hyderabad",
    extraTags: ["Captain"],
    odi: stat([88, 486, 13.88, 71.15, 0, 0, "37"], [141, 5.24, 28.78, 1, 3, "5/70"]),
    test: stat([67, 1421, 16.52, 44.32, 0, 3, "64*"], [294, 2.91, 22.43, 13, 15, "6/23"]),
    t20i: stat([57, 158, 12.15, 112.05, 0, 0, "28"], [66, 7.42, 23.57, 0, 0, "3/15"]),
    form: [["vs IND", 5], ["vs IND", 3], ["vs NZ", 4], ["vs PAK", 5], ["vs BAN", 3]],
  }),
  makePlayer({
    name: "Mitchell Starc", team: "AUS", dob: "30 January 1990", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Left-arm Fast", jersey: 56, franchise: "Delhi",
    odi: stat([127, 590, 13.72, 83.21, 0, 0, "52*"], [244, 5.26, 23.4, 9, 12, "6/28"]),
    test: stat([94, 2147, 20.84, 51.31, 0, 10, "99"], [376, 3.39, 27.64, 15, 21, "6/48"]),
    t20i: stat([65, 99, 11.0, 97.05, 0, 0, "14"], [79, 7.74, 23.81, 0, 1, "4/20"]),
    form: [["vs IND", 6], ["vs IND", 3], ["vs ENG", 4], ["vs WI", 4], ["vs PAK", 3]],
  }),
  makePlayer({
    name: "Adam Zampa", team: "AUS", dob: "31 March 1992", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 88, franchise: "Hyderabad",
    odi: stat([106, 326, 9.58, 69.8, 0, 0, "36"], [181, 5.56, 28.04, 1, 12, "5/35"]),
    test: ZERO,
    t20i: stat([95, 65, 6.5, 81.25, 0, 0, "13*"], [117, 7.21, 21.11, 1, 3, "5/19"]),
    form: [["vs ENG", 3], ["vs PAK", 4], ["vs IND", 2], ["vs WI", 4], ["vs NAM", 4]],
  }),
  makePlayer({
    name: "Josh Hazlewood", team: "AUS", dob: "8 January 1991", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Right-arm Fast-medium", jersey: 38, franchise: "Bengaluru",
    odi: stat([91, 118, 19.66, 61.13, 0, 0, "23*"], [138, 4.71, 26.28, 3, 5, "6/52"]),
    test: stat([72, 495, 11.78, 41.21, 0, 0, "39"], [279, 2.75, 24.42, 12, 14, "6/67"]),
    t20i: stat([52, 29, 14.5, 90.62, 0, 0, "13*"], [67, 7.45, 21.55, 0, 3, "4/12"]),
    form: [["vs IND", 4], ["vs ENG", 3], ["vs NZ", 5], ["vs WI", 5], ["vs SCO", 2]],
  }),

  // ===================== ENGLAND (11) =====================
  makePlayer({
    name: "Phil Salt", team: "ENG", dob: "28 August 1996", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 61, franchise: "Bengaluru",
    odi: stat([27, 815, 32.6, 114.62, 1, 5, "122"]),
    test: ZERO,
    t20i: stat([38, 1106, 36.86, 165.32, 3, 4, "119"]),
    form: [["vs WI", 103], ["vs AUS", 59], ["vs IND", 55], ["vs USA", 25], ["vs SA", 11]],
  }),
  makePlayer({
    name: "Jos Buttler", team: "ENG", dob: "8 September 1990", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 63, franchise: "Gujarat",
    extraTags: ["Captain"],
    odi: stat([181, 5022, 39.54, 117.11, 11, 26, "162*"]),
    test: stat([57, 2907, 31.94, 63.36, 2, 18, "152"]),
    t20i: stat([129, 3389, 35.67, 146.51, 1, 25, "101*"]),
    form: [["vs WI", 83], ["vs USA", 83], ["vs AUS", 42], ["vs IND", 23], ["vs SA", 17]],
  }),
  makePlayer({
    name: "Ben Duckett", team: "ENG", dob: "17 October 1994", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 17, franchise: "Notts",
    odi: stat([16, 709, 47.26, 102.6, 2, 4, "107*"]),
    test: stat([32, 2274, 41.34, 86.23, 4, 13, "182"]),
    t20i: stat([12, 315, 28.63, 143.18, 0, 2, "70*"]),
    form: [["vs AUS", 107], ["vs PAK", 114], ["vs NZ", 92], ["vs WI", 76], ["vs IND", 153]],
  }),
  makePlayer({
    name: "Joe Root", team: "ENG", dob: "30 December 1990", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 66, franchise: "Yorkshire",
    extraTags: ["Test Great"],
    odi: stat([171, 6522, 47.6, 86.77, 16, 39, "133*"], [27, 5.83, 57.55, 0, 0, "3/52"]),
    test: stat([152, 12972, 50.87, 57.1, 36, 65, "262"], [71, 3.24, 44.36, 1, 1, "5/8"]),
    t20i: stat([32, 893, 35.72, 126.3, 0, 5, "90*"], [6, 7.62, 23.16, 0, 0, "2/9"]),
    form: [["vs PAK", 262], ["vs NZ", 106], ["vs SL", 143], ["vs SL", 103], ["vs WI", 122]],
  }),
  makePlayer({
    name: "Harry Brook", team: "ENG", dob: "22 February 1999", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 88, franchise: "Yorkshire",
    odi: stat([20, 719, 39.94, 102.71, 1, 4, "110*"]),
    test: stat([24, 2281, 58.48, 88.34, 8, 10, "317"]),
    t20i: stat([39, 707, 30.73, 146.07, 0, 3, "81*"]),
    form: [["vs PAK", 317], ["vs NZ", 171], ["vs NZ", 123], ["vs AUS", 110], ["vs WI", 109]],
  }),
  makePlayer({
    name: "Ben Stokes", team: "ENG", dob: "4 June 1991", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Right-arm Fast-medium", jersey: 55, franchise: "Durham",
    extraTags: ["Test Captain"],
    odi: stat([114, 3463, 41.22, 95.68, 5, 24, "182"], [98, 6.05, 42.39, 1, 2, "5/61"]),
    test: stat([110, 6719, 35.73, 59.35, 13, 35, "258"], [213, 3.31, 32.19, 4, 8, "6/36"]),
    t20i: stat([43, 585, 21.66, 128.0, 0, 1, "52*"], [26, 8.39, 32.19, 0, 0, "3/26"]),
    form: [["vs WI", 57], ["vs NZ", 80], ["vs PAK", 44], ["vs IND", 70], ["vs AUS", 155]],
  }),
  makePlayer({
    name: "Liam Livingstone", team: "ENG", dob: "4 August 1993", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 23, franchise: "Bengaluru",
    odi: stat([33, 839, 34.95, 108.96, 1, 4, "124*"], [23, 5.9, 39.21, 0, 0, "3/16"]),
    test: ZERO,
    t20i: stat([55, 881, 24.47, 148.31, 1, 2, "103"], [32, 7.7, 25.09, 0, 0, "3/17"]),
    form: [["vs WI", 124], ["vs AUS", 87], ["vs AUS", 62], ["vs SA", 33], ["vs IND", 11]],
  }),
  makePlayer({
    name: "Moeen Ali", team: "ENG", dob: "18 June 1987", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 18, franchise: "Birmingham",
    odi: stat([138, 2355, 24.27, 98.16, 3, 6, "128"], [111, 5.29, 47.84, 0, 2, "4/46"]),
    test: stat([68, 3094, 28.12, 58.14, 5, 15, "155*"], [204, 3.6, 37.31, 5, 7, "6/53"]),
    t20i: stat([92, 1229, 21.18, 142.41, 0, 7, "72*"], [51, 8.21, 26.86, 0, 0, "3/24"]),
    form: [["vs IND", 25], ["vs AUS", 59], ["vs SA", 39], ["vs WI", 23], ["vs NZ", 43]],
  }),
  makePlayer({
    name: "Sam Curran", team: "ENG", dob: "3 June 1998", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Left-arm Medium-fast", jersey: 58, franchise: "Chennai",
    odi: stat([35, 581, 25.26, 86.2, 0, 2, "95*"], [33, 5.56, 38.48, 1, 0, "5/48"]),
    test: stat([24, 815, 24.69, 55.66, 0, 3, "78"], [47, 3.31, 35.51, 0, 3, "4/58"]),
    t20i: stat([56, 360, 17.14, 130.43, 0, 0, "50"], [54, 8.46, 25.92, 1, 1, "5/10"]),
    form: [["vs WI", 2], ["vs AUS", 3], ["vs IND", 2], ["vs SA", 3], ["vs PAK", 3]],
  }),
  makePlayer({
    name: "Jofra Archer", team: "ENG", dob: "1 April 1995", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 22, franchise: "Rajasthan",
    odi: stat([27, 72, 8.0, 78.26, 0, 0, "18*"], [47, 4.86, 25.04, 0, 1, "6/40"]),
    test: stat([13, 155, 8.15, 48.89, 0, 0, "30"], [42, 3.04, 31.04, 3, 0, "6/45"]),
    t20i: stat([29, 41, 8.2, 120.58, 0, 0, "12*"], [35, 7.75, 23.02, 0, 1, "4/33"]),
    form: [["vs AUS", 3], ["vs WI", 2], ["vs SA", 3], ["vs USA", 1], ["vs OMN", 3]],
  }),
  makePlayer({
    name: "Mark Wood", team: "ENG", dob: "11 January 1990", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Express Fast", jersey: 33, franchise: "Durham",
    odi: stat([66, 170, 9.44, 84.57, 0, 0, "43*"], [77, 5.4, 38.01, 0, 2, "4/33"]),
    test: stat([37, 718, 17.51, 76.22, 0, 2, "52"], [119, 3.43, 30.42, 5, 6, "6/37"]),
    t20i: stat([34, 15, 7.5, 93.75, 0, 0, "10*"], [50, 8.32, 19.62, 0, 0, "3/9"]),
    form: [["vs WI", 5], ["vs AUS", 4], ["vs SL", 2], ["vs IND", 3], ["vs PAK", 4]],
  }),

  // ===================== SOUTH AFRICA (11) =====================
  makePlayer({
    name: "Quinton de Kock", team: "SA", dob: "17 December 1992", role: "WK-Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 12, franchise: "Kolkata",
    odi: stat([155, 6770, 45.74, 96.64, 21, 30, "178"]),
    test: stat([54, 3300, 38.82, 70.93, 6, 22, "141*"]),
    t20i: stat([92, 2584, 31.51, 138.32, 1, 16, "100"]),
    form: [["vs IND", 39], ["vs ENG", 65], ["vs USA", 74], ["vs AUS", 109], ["vs SL", 100]],
  }),
  makePlayer({
    name: "Temba Bavuma", team: "SA", dob: "17 May 1990", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 11, franchise: "Lions",
    extraTags: ["Captain"],
    odi: stat([43, 1611, 43.54, 88.22, 5, 5, "144"]),
    test: stat([61, 3447, 37.87, 48.03, 4, 23, "172"]),
    t20i: stat([36, 670, 21.61, 118.16, 0, 1, "72"]),
    form: [["vs SL", 113], ["vs SL", 70], ["vs PAK", 106], ["vs IND", 59], ["vs AUS", 114]],
  }),
  makePlayer({
    name: "Aiden Markram", team: "SA", dob: "4 October 1994", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 4, franchise: "Lucknow",
    extraTags: ["T20I Captain"],
    odi: stat([74, 2289, 36.33, 96.46, 3, 11, "175"], [20, 5.83, 49.45, 0, 0, "2/18"]),
    test: stat([43, 2727, 35.41, 60.81, 7, 13, "152"], [3, 3.65, 53.33, 0, 0, "1/16"]),
    t20i: stat([57, 1367, 29.71, 146.98, 0, 9, "70"], [12, 7.62, 34.41, 0, 0, "3/21"]),
    form: [["vs PAK", 89], ["vs SL", 61], ["vs ENG", 46], ["vs IND", 38], ["vs WI", 51]],
  }),
  makePlayer({
    name: "Heinrich Klaasen", team: "SA", dob: "30 July 1991", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 45, franchise: "Hyderabad",
    odi: stat([58, 2074, 44.12, 117.44, 4, 10, "174"]),
    test: stat([4, 104, 13.0, 44.82, 0, 0, "35"]),
    t20i: stat([58, 1000, 23.25, 141.84, 0, 5, "81"]),
    form: [["vs PAK", 97], ["vs PAK", 86], ["vs IND", 52], ["vs IND", 41], ["vs ENG", 46]],
  }),
  makePlayer({
    name: "David Miller", team: "SA", dob: "10 June 1989", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 10, franchise: "Lucknow",
    odi: stat([175, 4504, 42.49, 103.32, 6, 24, "139"]),
    test: ZERO,
    t20i: stat([130, 2591, 33.21, 141.04, 2, 8, "106*"]),
    form: [["vs IND", 21], ["vs ENG", 43], ["vs NED", 59], ["vs PAK", 82], ["vs AUS", 101]],
  }),
  makePlayer({
    name: "Tristan Stubbs", team: "SA", dob: "14 August 2000", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 30, franchise: "Delhi",
    odi: stat([9, 323, 53.83, 105.9, 1, 2, "112"]),
    test: stat([9, 540, 36.0, 56.19, 2, 2, "122"]),
    t20i: stat([35, 650, 28.26, 137.42, 0, 2, "76"]),
    form: [["vs BAN", 106], ["vs SL", 122], ["vs IND", 47], ["vs IRE", 112], ["vs WI", 68]],
  }),
  makePlayer({
    name: "Marco Jansen", team: "SA", dob: "1 May 2000", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Left-arm Fast", jersey: 70, franchise: "Punjab",
    primaryMode: "bowling",
    odi: stat([26, 405, 22.5, 109.16, 0, 1, "75*"], [38, 6.26, 32.02, 1, 0, "5/39"]),
    test: stat([17, 456, 22.8, 56.92, 0, 2, "84*"], [72, 3.19, 21.97, 3, 4, "7/13"]),
    t20i: stat([17, 152, 19.0, 138.18, 0, 1, "54"], [16, 7.91, 31.12, 0, 0, "3/25"]),
    form: [["vs SL", 7], ["vs IND", 3], ["vs PAK", 4], ["vs AFG", 3], ["vs ENG", 2]],
  }),
  makePlayer({
    name: "Keshav Maharaj", team: "SA", dob: "7 February 1990", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 16, franchise: "Rajasthan",
    odi: stat([44, 240, 18.46, 80.53, 0, 0, "40"], [55, 4.65, 31.07, 0, 2, "4/33"]),
    test: stat([55, 1185, 14.62, 50.85, 0, 5, "84"], [192, 3.04, 29.83, 11, 5, "9/129"]),
    t20i: stat([39, 98, 12.25, 118.07, 0, 0, "41"], [38, 7.21, 27.63, 0, 0, "3/24"]),
    form: [["vs BAN", 5], ["vs WI", 4], ["vs SL", 4], ["vs IND", 3], ["vs PAK", 3]],
  }),
  makePlayer({
    name: "Kagiso Rabada", team: "SA", dob: "25 May 1995", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Right-arm Fast", jersey: 25, franchise: "Gujarat",
    odi: stat([101, 367, 13.59, 78.25, 0, 0, "31*"], [157, 4.99, 27.64, 2, 7, "6/16"]),
    test: stat([69, 1030, 12.11, 44.56, 0, 0, "47"], [325, 3.31, 21.8, 16, 13, "7/112"]),
    t20i: stat([65, 71, 7.1, 97.26, 0, 0, "19"], [71, 8.39, 26.87, 0, 0, "3/18"]),
    form: [["vs PAK", 4], ["vs SL", 3], ["vs BAN", 6], ["vs IND", 3], ["vs WI", 4]],
  }),
  makePlayer({
    name: "Anrich Nortje", team: "SA", dob: "16 November 1993", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Express Fast", jersey: 20, franchise: "Kolkata",
    odi: stat([22, 46, 11.5, 76.66, 0, 0, "10"], [36, 5.79, 27.27, 0, 2, "4/51"]),
    test: stat([19, 189, 8.21, 41.35, 0, 0, "40"], [70, 3.41, 26.71, 4, 2, "6/56"]),
    t20i: stat([42, 16, 5.33, 64.0, 0, 0, "4*"], [53, 6.89, 19.39, 0, 2, "4/7"]),
    form: [["vs SL", 4], ["vs IND", 2], ["vs ENG", 2], ["vs BAN", 2], ["vs NED", 2]],
  }),
  makePlayer({
    name: "Lungi Ngidi", team: "SA", dob: "29 March 1996", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 22, franchise: "Bengaluru",
    odi: stat([60, 128, 10.66, 62.13, 0, 0, "19*"], [95, 5.76, 28.43, 2, 2, "6/58"]),
    test: stat([20, 81, 5.06, 39.51, 0, 0, "19"], [55, 3.16, 23.14, 3, 2, "6/39"]),
    t20i: stat([43, 29, 7.25, 96.66, 0, 0, "13*"], [63, 8.85, 21.03, 1, 2, "5/39"]),
    form: [["vs IND", 3], ["vs ENG", 3], ["vs AUS", 4], ["vs WI", 2], ["vs PAK", 3]],
  }),

  // ===================== NEW ZEALAND (11) =====================
  makePlayer({
    name: "Devon Conway", team: "NZ", dob: "8 July 1991", role: "WK-Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Medium", jersey: 88, franchise: "Chennai",
    odi: stat([32, 1344, 46.34, 87.21, 5, 4, "152*"]),
    test: stat([27, 1919, 39.16, 51.02, 4, 11, "200"]),
    t20i: stat([50, 1408, 38.05, 128.82, 0, 10, "99*"]),
    form: [["vs IND", 91], ["vs IND", 61], ["vs AUS", 77], ["vs ENG", 76], ["vs SA", 29]],
  }),
  makePlayer({
    name: "Rachin Ravindra", team: "NZ", dob: "18 November 1999", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 8, franchise: "Chennai",
    odi: stat([28, 970, 40.41, 105.77, 3, 4, "123*"], [18, 5.79, 43.27, 0, 0, "3/46"]),
    test: stat([15, 1057, 42.28, 61.16, 2, 5, "240"]),
    t20i: stat([26, 307, 18.05, 131.75, 0, 2, "68"], [13, 7.22, 24.46, 0, 0, "3/9"]),
    form: [["vs IND", 134], ["vs IND", 65], ["vs SA", 240], ["vs ENG", 77], ["vs SL", 92]],
  }),
  makePlayer({
    name: "Kane Williamson", team: "NZ", dob: "8 August 1990", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 22, franchise: "Northern",
    extraTags: ["Top Order"],
    odi: stat([165, 6811, 48.64, 81.25, 13, 45, "148"], [37, 5.39, 35.4, 0, 1, "4/22"]),
    test: stat([105, 9276, 54.88, 51.63, 33, 37, "251"], [30, 3.09, 40.6, 0, 1, "4/44"]),
    t20i: stat([93, 2575, 33.44, 123.08, 0, 18, "95"], [6, 8.21, 27.33, 0, 0, "2/16"]),
    form: [["vs ENG", 156], ["vs ENG", 93], ["vs SA", 133], ["vs SA", 118], ["vs AUS", 51]],
  }),
  makePlayer({
    name: "Daryl Mitchell", team: "NZ", dob: "20 May 1991", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 75, franchise: "Canterbury",
    odi: stat([44, 1742, 48.38, 95.34, 6, 7, "134"], [14, 5.95, 33.78, 0, 0, "3/25"]),
    test: stat([29, 1933, 43.93, 56.11, 5, 12, "190"]),
    t20i: stat([70, 1445, 27.26, 137.09, 0, 8, "72*"]),
    form: [["vs IND", 82], ["vs ENG", 84], ["vs SL", 91], ["vs AUS", 63], ["vs IND", 134]],
  }),
  makePlayer({
    name: "Glenn Phillips", team: "NZ", dob: "6 December 1996", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 23, franchise: "Gujarat",
    odi: stat([36, 989, 36.62, 100.3, 0, 5, "72"], [14, 5.38, 42.14, 0, 0, "2/37"]),
    test: stat([15, 691, 31.4, 65.18, 0, 5, "87"], [31, 3.31, 29.8, 1, 0, "5/45"]),
    t20i: stat([83, 1929, 31.11, 140.9, 2, 10, "108"]),
    form: [["vs ENG", 78], ["vs AUS", 58], ["vs IND", 48], ["vs SA", 60], ["vs PAK", 70]],
  }),
  makePlayer({
    name: "Tom Latham", team: "NZ", dob: "2 April 1992", role: "WK-Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Medium", jersey: 48, franchise: "Canterbury",
    extraTags: ["Test Captain"],
    odi: stat([148, 4059, 34.1, 85.15, 7, 25, "145*"]),
    test: stat([88, 5834, 38.63, 47.41, 13, 31, "264*"]),
    t20i: stat([26, 516, 25.8, 121.41, 0, 3, "65*"]),
    form: [["vs IND", 86], ["vs ENG", 63], ["vs SL", 70], ["vs AUS", 73], ["vs SA", 40]],
  }),
  makePlayer({
    name: "Mitchell Santner", team: "NZ", dob: "5 February 1992", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 74, franchise: "Mumbai",
    extraTags: ["White-ball Captain"], primaryMode: "bowling",
    odi: stat([109, 1384, 27.68, 90.45, 0, 3, "67"], [113, 4.86, 36.12, 1, 2, "5/50"]),
    test: stat([30, 1066, 26.65, 45.28, 1, 4, "126"], [74, 2.86, 35.1, 2, 3, "7/53"]),
    t20i: stat([109, 725, 16.47, 121.23, 0, 0, "47"], [120, 7.05, 22.05, 0, 3, "4/11"]),
    form: [["vs IND", 7], ["vs IND", 6], ["vs SL", 4], ["vs ENG", 3], ["vs AUS", 2]],
  }),
  makePlayer({
    name: "Matt Henry", team: "NZ", dob: "14 December 1991", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast-medium", jersey: 21, franchise: "Canterbury",
    odi: stat([86, 255, 12.14, 72.64, 0, 0, "48*"], [151, 5.14, 25.49, 2, 9, "5/30"]),
    test: stat([30, 560, 14.35, 59.57, 0, 2, "72"], [120, 3.07, 27.95, 5, 5, "7/23"]),
    t20i: stat([21, 20, 10.0, 95.23, 0, 0, "11*"], [27, 8.21, 22.62, 0, 0, "3/28"]),
    form: [["vs ENG", 5], ["vs IND", 5], ["vs IND", 3], ["vs AUS", 7], ["vs SL", 4]],
  }),
  makePlayer({
    name: "Lockie Ferguson", team: "NZ", dob: "13 June 1991", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Express Fast", jersey: 69, franchise: "Punjab",
    odi: stat([65, 124, 9.53, 81.57, 0, 0, "19"], [99, 5.65, 31.26, 1, 2, "5/45"]),
    test: stat([1, 1, 1.0, 10.0, 0, 0, "1*"], [0, 4.18, 0, 0, 0, "0/0"]),
    t20i: stat([43, 21, 5.25, 100.0, 0, 0, "14"], [64, 7.02, 16.92, 1, 2, "5/21"]),
    form: [["vs PNG", 3], ["vs UGA", 1], ["vs SL", 3], ["vs AUS", 4], ["vs PAK", 3]],
  }),
  makePlayer({
    name: "Tim Southee", team: "NZ", dob: "11 December 1988", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium-fast", jersey: 38, franchise: "Northern",
    odi: stat([161, 740, 12.13, 88.2, 0, 0, "55"], [221, 5.47, 33.7, 3, 6, "7/33"]),
    test: stat([107, 2245, 15.59, 82.65, 0, 7, "77*"], [391, 3.01, 30.26, 15, 19, "7/64"]),
    t20i: stat([126, 303, 10.82, 134.07, 0, 0, "39"], [164, 8.0, 22.38, 2, 2, "5/18"]),
    form: [["vs ENG", 2], ["vs IND", 3], ["vs PNG", 2], ["vs UGA", 3], ["vs AUS", 2]],
  }),
  makePlayer({
    name: "Trent Boult", team: "NZ", dob: "22 July 1989", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Left-arm Fast-medium", jersey: 18, franchise: "Mumbai",
    odi: stat([114, 213, 9.26, 63.2, 0, 0, "21*"], [211, 4.98, 24.38, 6, 10, "7/34"]),
    test: stat([78, 759, 15.18, 61.3, 0, 1, "52*"], [317, 3.0, 27.49, 10, 13, "6/30"]),
    t20i: stat([61, 58, 6.44, 76.31, 0, 0, "16"], [83, 7.68, 21.43, 0, 2, "4/13"]),
    form: [["vs PNG", 2], ["vs UGA", 2], ["vs WI", 3], ["vs AFG", 2], ["vs SL", 3]],
  }),

  // ===================== PAKISTAN (11) =====================
  makePlayer({
    name: "Fakhar Zaman", team: "PAK", dob: "10 April 1990", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 39, franchise: "Lahore",
    odi: stat([82, 3492, 46.56, 93.44, 11, 16, "210*"]),
    test: stat([3, 192, 32.0, 58.35, 0, 2, "94"]),
    t20i: stat([92, 1848, 22.81, 132.94, 0, 11, "91"]),
    form: [["vs NZ", 126], ["vs BAN", 81], ["vs ENG", 61], ["vs IND", 13], ["vs IRE", 78]],
  }),
  makePlayer({
    name: "Babar Azam", team: "PAK", dob: "15 October 1994", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 56, franchise: "Peshawar",
    extraTags: ["Top Order"],
    odi: stat([123, 5957, 56.73, 88.24, 19, 34, "158"]),
    test: stat([56, 4059, 43.64, 54.44, 9, 27, "196"]),
    t20i: stat([128, 4223, 39.83, 129.22, 3, 36, "122"]),
    form: [["vs SA", 73], ["vs SA", 52], ["vs AUS", 41], ["vs ZIM", 47], ["vs ENG", 36]],
  }),
  makePlayer({
    name: "Mohammad Rizwan", team: "PAK", dob: "1 June 1992", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 16, franchise: "Multan",
    extraTags: ["Captain"],
    odi: stat([83, 2404, 42.17, 87.96, 3, 15, "131*"]),
    test: stat([35, 2009, 40.99, 53.37, 3, 10, "171*"]),
    t20i: stat([106, 3414, 47.41, 125.37, 1, 30, "104*"]),
    form: [["vs SA", 80], ["vs AUS", 44], ["vs ZIM", 82], ["vs BAN", 171], ["vs ENG", 41]],
  }),
  makePlayer({
    name: "Saim Ayub", team: "PAK", dob: "24 May 2002", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 63, franchise: "Peshawar",
    odi: stat([9, 515, 64.37, 105.53, 3, 1, "113*"]),
    test: stat([7, 364, 28.0, 56.26, 0, 3, "77"]),
    t20i: stat([27, 498, 21.65, 138.33, 0, 1, "98*"]),
    form: [["vs SA", 109], ["vs SA", 101], ["vs ZIM", 113], ["vs AUS", 82], ["vs SA", 98]],
  }),
  makePlayer({
    name: "Saud Shakeel", team: "PAK", dob: "5 September 1995", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Slow Left-arm Orthodox", jersey: 59, franchise: "Quetta",
    odi: stat([15, 317, 28.81, 88.3, 0, 3, "68*"]),
    test: stat([16, 1538, 56.96, 51.02, 4, 8, "208*"]),
    t20i: ZERO,
    form: [["vs ENG", 134], ["vs BAN", 141], ["vs AUS", 68], ["vs SL", 208], ["vs SA", 63]],
  }),
  makePlayer({
    name: "Iftikhar Ahmed", team: "PAK", dob: "3 September 1990", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 95, franchise: "Multan",
    odi: stat([28, 614, 38.37, 106.59, 1, 1, "109*"]),
    test: stat([4, 61, 10.16, 38.12, 0, 0, "27"]),
    t20i: stat([66, 998, 24.34, 129.1, 0, 4, "62*"]),
    form: [["vs NZ", 60], ["vs IRE", 37], ["vs ENG", 23], ["vs NEP", 109], ["vs SL", 47]],
  }),
  makePlayer({
    name: "Shadab Khan", team: "PAK", dob: "4 October 1998", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 7, franchise: "Islamabad",
    primaryMode: "bowling",
    odi: stat([70, 855, 25.9, 85.15, 0, 4, "86"], [85, 5.2, 34.81, 0, 2, "4/27"]),
    test: stat([6, 300, 33.33, 47.09, 0, 3, "56"], [14, 3.06, 36.64, 0, 0, "3/31"]),
    t20i: stat([104, 679, 17.86, 138.0, 0, 1, "52"], [107, 7.17, 23.09, 0, 2, "4/8"]),
    form: [["vs IRE", 2], ["vs NZ", 2], ["vs ENG", 1], ["vs AFG", 3], ["vs CAN", 2]],
  }),
  makePlayer({
    name: "Shaheen Afridi", team: "PAK", dob: "6 April 2000", role: "Bowler",
    batStyle: "Left-handed", bowlStyle: "Left-arm Fast", jersey: 10, franchise: "Lahore",
    odi: stat([59, 217, 13.56, 86.45, 0, 0, "25*"], [119, 5.48, 23.38, 3, 6, "6/35"]),
    test: stat([31, 218, 6.22, 41.36, 0, 0, "29"], [116, 3.04, 27.62, 4, 9, "6/51"]),
    t20i: stat([75, 191, 9.55, 113.01, 0, 0, "23"], [100, 7.77, 21.14, 0, 2, "4/22"]),
    form: [["vs SA", 4], ["vs AUS", 3], ["vs AUS", 3], ["vs IRE", 3], ["vs ENG", 3]],
  }),
  makePlayer({
    name: "Naseem Shah", team: "PAK", dob: "15 February 2003", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 71, franchise: "Islamabad",
    odi: stat([20, 91, 13.0, 76.47, 0, 0, "40"], [40, 4.92, 22.8, 2, 0, "5/33"]),
    test: stat([19, 108, 4.9, 32.14, 0, 0, "18"], [56, 3.47, 34.48, 1, 2, "5/31"]),
    t20i: stat([28, 37, 7.4, 88.09, 0, 0, "16"], [24, 7.64, 28.08, 0, 0, "3/21"]),
    form: [["vs AUS", 3], ["vs SA", 2], ["vs IND", 3], ["vs BAN", 3], ["vs ENG", 2]],
  }),
  makePlayer({
    name: "Haris Rauf", team: "PAK", dob: "7 November 1993", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 97, franchise: "Lahore",
    odi: stat([43, 62, 7.75, 62.0, 0, 0, "16"], [79, 5.79, 25.18, 2, 2, "5/18"]),
    test: stat([1, 12, 12.0, 85.71, 0, 0, "12"], [1, 6.0, 78.0, 0, 0, "1/78"]),
    t20i: stat([79, 121, 9.3, 98.37, 0, 0, "14"], [110, 8.21, 20.69, 0, 4, "4/18"]),
    form: [["vs AUS", 5], ["vs AUS", 3], ["vs SA", 4], ["vs IND", 3], ["vs IRE", 2]],
  }),
  makePlayer({
    name: "Abrar Ahmed", team: "PAK", dob: "11 September 1998", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Mystery Spin", jersey: 40, franchise: "Quetta",
    odi: stat([4, 0, 0, 0, 0, 0, "0"], [10, 4.41, 15.8, 0, 1, "4/33"]),
    test: stat([8, 29, 3.62, 41.42, 0, 0, "17"], [43, 3.68, 34.48, 2, 3, "7/114"]),
    t20i: stat([7, 0, 0, 0, 0, 0, "0"], [8, 6.3, 21.25, 0, 0, "3/27"]),
    form: [["vs ZIM", 4], ["vs SA", 3], ["vs ENG", 3], ["vs BAN", 2], ["vs NZ", 5]],
  }),

  // ===================== SRI LANKA (11) =====================
  makePlayer({
    name: "Pathum Nissanka", team: "SL", dob: "18 May 1998", role: "Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 18, franchise: "Colombo",
    odi: stat([61, 2403, 42.15, 92.21, 6, 15, "210*"]),
    test: stat([12, 745, 37.25, 55.14, 2, 5, "127*"]),
    t20i: stat([59, 1656, 30.66, 123.58, 0, 14, "90"]),
    form: [["vs ENG", 127], ["vs IND", 56], ["vs NZ", 101], ["vs WI", 60], ["vs AFG", 210]],
  }),
  makePlayer({
    name: "Kusal Mendis", team: "SL", dob: "2 February 1995", role: "WK-Batter",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 13, franchise: "Jaffna",
    odi: stat([138, 4215, 34.54, 88.29, 4, 31, "143"]),
    test: stat([68, 4399, 36.65, 57.12, 10, 19, "245"]),
    t20i: stat([75, 1859, 25.81, 132.4, 0, 15, "86"]),
    form: [["vs NZ", 143], ["vs IND", 59], ["vs WI", 56], ["vs NZ", 106], ["vs SA", 48]],
  }),
  makePlayer({
    name: "Charith Asalanka", team: "SL", dob: "29 June 1997", role: "Batter",
    batStyle: "Left-handed", bowlStyle: "Right-arm Offbreak", jersey: 72, franchise: "Jaffna",
    extraTags: ["Captain"],
    odi: stat([68, 2196, 43.05, 90.89, 3, 14, "110"]),
    test: stat([3, 88, 17.6, 52.38, 0, 0, "29"]),
    t20i: stat([56, 1217, 25.35, 128.91, 0, 6, "80*"]),
    form: [["vs NZ", 63], ["vs WI", 77], ["vs IND", 25], ["vs BAN", 91], ["vs SA", 31]],
  }),
  makePlayer({
    name: "Kamindu Mendis", team: "SL", dob: "30 September 1998", role: "All-rounder",
    batStyle: "Left-handed", bowlStyle: "Ambidextrous Spin", jersey: 21, franchise: "Hyderabad",
    odi: stat([17, 348, 29.0, 91.57, 0, 1, "64"]),
    test: stat([10, 1110, 74.0, 63.42, 5, 3, "182*"]),
    t20i: stat([22, 342, 22.8, 127.61, 0, 2, "65*"]),
    form: [["vs NZ", 182], ["vs NZ", 114], ["vs ENG", 113], ["vs ENG", 74], ["vs BAN", 164]],
  }),
  makePlayer({
    name: "Angelo Mathews", team: "SL", dob: "2 June 1987", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Medium", jersey: 69, franchise: "Colombo",
    odi: stat([226, 5916, 41.08, 82.97, 3, 40, "139*"], [126, 4.65, 33.76, 0, 2, "4/20"]),
    test: stat([115, 7958, 44.7, 49.49, 16, 44, "200*"], [33, 3.24, 54.48, 0, 1, "4/44"]),
    t20i: stat([90, 1416, 27.76, 120.51, 0, 6, "81*"], [45, 7.05, 31.11, 0, 0, "3/16"]),
    form: [["vs NZ", 88], ["vs ENG", 56], ["vs SA", 59], ["vs AFG", 141], ["vs BAN", 53]],
  }),
  makePlayer({
    name: "Dhananjaya de Silva", team: "SL", dob: "6 September 1991", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Offbreak", jersey: 75, franchise: "Jaffna",
    extraTags: ["Test Captain"],
    odi: stat([90, 1858, 25.8, 79.33, 0, 10, "91"], [48, 5.17, 43.39, 0, 0, "3/32"]),
    test: stat([59, 3918, 40.39, 58.65, 12, 18, "173"], [40, 3.12, 57.62, 0, 0, "3/25"]),
    t20i: stat([45, 847, 22.89, 118.29, 0, 3, "66"], [15, 7.51, 29.06, 0, 0, "2/22"]),
    form: [["vs SA", 60], ["vs NZ", 70], ["vs ENG", 74], ["vs BAN", 108], ["vs BAN", 102]],
  }),
  makePlayer({
    name: "Wanindu Hasaranga", team: "SL", dob: "29 July 1997", role: "All-rounder",
    batStyle: "Right-handed", bowlStyle: "Right-arm Legbreak", jersey: 49, franchise: "Rajasthan",
    primaryMode: "bowling",
    odi: stat([58, 926, 23.74, 109.71, 0, 4, "80*"], [92, 5.15, 24.47, 3, 5, "7/19"]),
    test: stat([4, 196, 28.0, 61.82, 0, 1, "59"]),
    t20i: stat([76, 709, 14.46, 125.93, 0, 2, "71"], [126, 6.96, 15.65, 0, 3, "4/9"]),
    form: [["vs IND", 3], ["vs WI", 4], ["vs NZ", 4], ["vs BAN", 3], ["vs SA", 2]],
  }),
  makePlayer({
    name: "Maheesh Theekshana", team: "SL", dob: "1 August 2000", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Mystery Spin", jersey: 61, franchise: "Rajasthan",
    odi: stat([47, 179, 11.18, 63.92, 0, 0, "34*"], [69, 4.52, 26.86, 0, 4, "4/25"]),
    test: ZERO,
    t20i: stat([57, 65, 8.12, 78.31, 0, 0, "10"], [57, 6.72, 26.45, 0, 0, "3/17"]),
    form: [["vs NZ", 4], ["vs WI", 3], ["vs IND", 2], ["vs SA", 2], ["vs BAN", 3]],
  }),
  makePlayer({
    name: "Matheesha Pathirana", team: "SL", dob: "18 December 2002", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Sling Fast", jersey: 99, franchise: "Chennai",
    odi: stat([12, 14, 7.0, 77.77, 0, 0, "5"], [17, 6.53, 30.7, 0, 1, "4/32"]),
    test: ZERO,
    t20i: stat([15, 6, 3.0, 75.0, 0, 0, "5"], [24, 7.95, 16.25, 0, 1, "4/24"]),
    form: [["vs IND", 4], ["vs WI", 3], ["vs NZ", 2], ["vs BAN", 3], ["vs AFG", 4]],
  }),
  makePlayer({
    name: "Dilshan Madushanka", team: "SL", dob: "18 September 2000", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Left-arm Fast-medium", jersey: 98, franchise: "Colombo",
    odi: stat([23, 21, 5.25, 53.84, 0, 0, "11"], [41, 6.08, 25.04, 1, 1, "5/80"]),
    test: ZERO,
    t20i: stat([15, 12, 6.0, 80.0, 0, 0, "5"], [15, 9.21, 29.06, 0, 0, "3/24"]),
    form: [["vs IND", 5], ["vs BAN", 4], ["vs NZ", 3], ["vs ZIM", 4], ["vs WI", 2]],
  }),
  makePlayer({
    name: "Dushmantha Chameera", team: "SL", dob: "11 January 1992", role: "Bowler",
    batStyle: "Right-handed", bowlStyle: "Right-arm Fast", jersey: 5, franchise: "Kandy",
    odi: stat([52, 232, 9.66, 68.43, 0, 0, "29"], [56, 5.66, 35.19, 1, 1, "5/16"]),
    test: stat([12, 85, 5.31, 41.46, 0, 0, "19"], [32, 3.63, 35.34, 1, 2, "5/47"]),
    t20i: stat([55, 79, 6.07, 89.77, 0, 0, "15"], [55, 8.13, 28.43, 0, 1, "4/17"]),
    form: [["vs AFG", 4], ["vs ZIM", 3], ["vs IND", 2], ["vs BAN", 3], ["vs AUS", 2]],
  }),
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
