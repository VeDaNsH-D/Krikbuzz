export interface TeamPreset {
  id: string;
  name: string;
  shortName: string;
  batters: string[];
  bowlers: string[];
}

export const TEAM_PRESETS: Record<string, TeamPreset> = {
  IND: {
    id: "IND",
    name: "India",
    shortName: "IND",
    batters: [
      "Rohit Sharma",
      "Yashasvi Jaiswal",
      "Virat Kohli",
      "Suryakumar Yadav",
      "Rishabh Pant",
      "Hardik Pandya",
      "Ravindra Jadeja",
      "Axar Patel",
      "Kuldeep Yadav",
      "Jasprit Bumrah",
      "Arshdeep Singh",
    ],
    bowlers: [
      "Jasprit Bumrah",
      "Arshdeep Singh",
      "Hardik Pandya",
      "Ravindra Jadeja",
      "Kuldeep Yadav",
      "Axar Patel",
    ],
  },
  AUS: {
    id: "AUS",
    name: "Australia",
    shortName: "AUS",
    batters: [
      "Travis Head",
      "Mitchell Marsh",
      "Steve Smith",
      "Glenn Maxwell",
      "Marcus Stoinis",
      "Josh Inglis",
      "Tim David",
      "Pat Cummins",
      "Mitchell Starc",
      "Adam Zampa",
      "Josh Hazlewood",
    ],
    bowlers: [
      "Mitchell Starc",
      "Pat Cummins",
      "Josh Hazlewood",
      "Adam Zampa",
      "Glenn Maxwell",
      "Marcus Stoinis",
    ],
  },
  ENG: {
    id: "ENG",
    name: "England",
    shortName: "ENG",
    batters: [
      "Phil Salt",
      "Jos Buttler",
      "Will Jacks",
      "Harry Brook",
      "Jonny Bairstow",
      "Liam Livingstone",
      "Moeen Ali",
      "Sam Curran",
      "Jofra Archer",
      "Adil Rashid",
      "Mark Wood",
    ],
    bowlers: [
      "Jofra Archer",
      "Mark Wood",
      "Sam Curran",
      "Adil Rashid",
      "Moeen Ali",
      "Liam Livingstone",
    ],
  },
  SA: {
    id: "SA",
    name: "South Africa",
    shortName: "SA",
    batters: [
      "Quinton de Kock",
      "Reeza Hendricks",
      "Aiden Markram",
      "Heinrich Klaasen",
      "David Miller",
      "Tristan Stubbs",
      "Marco Jansen",
      "Keshav Maharaj",
      "Kagiso Rabada",
      "Anrich Nortje",
      "Tabraiz Shamsi",
    ],
    bowlers: [
      "Kagiso Rabada",
      "Anrich Nortje",
      "Marco Jansen",
      "Keshav Maharaj",
      "Tabraiz Shamsi",
      "Aiden Markram",
    ],
  },
  MI: {
    id: "MI",
    name: "Mumbai Indians",
    shortName: "MI",
    batters: [
      "Rohit Sharma",
      "Ishan Kishan",
      "Suryakumar Yadav",
      "Tilak Varma",
      "Hardik Pandya",
      "Tim David",
      "Nehal Wadhera",
      "Gerald Coetzee",
      "Piyush Chawla",
      "Jasprit Bumrah",
      "Trent Boult",
    ],
    bowlers: [
      "Jasprit Bumrah",
      "Trent Boult",
      "Hardik Pandya",
      "Gerald Coetzee",
      "Piyush Chawla",
    ],
  },
  CSK: {
    id: "CSK",
    name: "Chennai Super Kings",
    shortName: "CSK",
    batters: [
      "Ruturaj Gaikwad",
      "Devon Conway",
      "Rachin Ravindra",
      "Shivam Dube",
      "MS Dhoni",
      "Ravindra Jadeja",
      "Daryl Mitchell",
      "Shardul Thakur",
      "Deepak Chahar",
      "Matheesha Pathirana",
      "Maheesh Theekshana",
    ],
    bowlers: [
      "Deepak Chahar",
      "Matheesha Pathirana",
      "Ravindra Jadeja",
      "Shardul Thakur",
      "Maheesh Theekshana",
    ],
  },
};

export const TEAM_LIST: TeamPreset[] = Object.values(TEAM_PRESETS);

export const VENUES = [
  "Wankhede Stadium, Mumbai",
  "Narendra Modi Stadium, Ahmedabad",
  "M. Chinnaswamy Stadium, Bengaluru",
  "Eden Gardens, Kolkata",
  "M. A. Chidambaram Stadium, Chennai",
  "Melbourne Cricket Ground, Melbourne",
];

export function getTeamByNameOrShort(nameOrShort: string): TeamPreset {
  const upper = nameOrShort.trim().toUpperCase();
  const byKey = TEAM_PRESETS[upper];
  if (byKey) return byKey;
  const byName = TEAM_LIST.find(
    (t) => t.name.toLowerCase() === nameOrShort.trim().toLowerCase()
  );
  if (byName) return byName;
  return {
    id: upper.slice(0, 4) || "TM",
    name: nameOrShort,
    shortName: upper.slice(0, 3) || "TM",
    batters: TEAM_PRESETS.IND.batters.map((p, i) => `${nameOrShort} Batter ${i + 1} (${p.split(" ").pop()})`),
    bowlers: TEAM_PRESETS.IND.bowlers.map((p, i) => `${nameOrShort} Bowler ${i + 1} (${p.split(" ").pop()})`),
  };
}
