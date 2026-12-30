export const STEP = 1 / 20;
export const FARES = [2, 4, 6];

export const PLACES = [
  { id: 0, name: "Apartments", x: -12, z: 6, home: true, opens: 0 },
  { id: 1, name: "Night Market", x: 0, z: 0, home: false, opens: 0 },
  { id: 2, name: "Noodle Hall", x: -12, z: -6, home: false, opens: 0 },
  { id: 3, name: "Club", x: -6, z: -6, home: false, opens: 0 },
  { id: 4, name: "Station", x: 12, z: 6, home: true, opens: 420 },
  { id: 5, name: "Theater", x: 12, z: -6, home: false, opens: 420 },
  { id: 6, name: "Festival Square", x: 6, z: 0, home: false, opens: 780 },
];

export const VEHICLES = {
  taxi: { name: "Taxi", seats: 4, price: 50, wage: 4, speed: 8.0, opens: 0 },
  van: { name: "Van", seats: 6, price: 90, wage: 10, speed: 5.6, opens: 0 },
  bigvan: { name: "Big van", seats: 8, price: 150, wage: 12, speed: 5.0, opens: 660 },
  garage: { name: "Garage", seats: 0, price: 130, wage: 4, speed: 0, opens: 300 },
} as const;
export type BuyKind = keyof typeof VEHICLES;
export type CarKind = "taxi" | "van" | "bigvan" | "sorel" | "sorelvan";

export const TIMES = {
  follow: 180, outings: 330, canal: 420, share: 540, quiet: 630, quietEnd: 660,
  announceBig: 645, big: 660, festival: 780, festivalClose: 900, bao: 940, end: 960,
  marketClose: 860,
};

export const RULES = {
  startCash: 120,
  earlyGarage: 220,
  garageSpaces: 4,
  maxGarages: 4,
  parkedWage: 1,
  curbBays: 3,
  dispatchCooldown: 40,
  patience: 75,
  routeCash: 165,
};

export const DRIVERS = ["Wen", "Mara", "Jun", "Inez", "Tomas", "Sal", "Priya", "Omar", "Lena", "Bo", "Yara", "Eli", "Nia", "Gus", "Rosa", "Ken"];

export type RouteRule = "closing" | "early" | "curb" | "dull";
export type FleetRule = "wages" | "trips" | "commission" | "dull";

export type Level = {
  name: string;
  mode: "full" | "routes" | "fleet" | "both";
  begin: number;
  duration: number;
  routeRule: RouteRule;
  fleetRule: FleetRule;
  luck?: boolean;
};

const room = (name: string, mode: Level["mode"], routeRule: RouteRule = "closing", fleetRule: FleetRule = "wages", begin = 180, duration = 20): Level =>
  ({ name, mode, begin, duration, routeRule, fleetRule });

export const LEVELS: Record<number, Level> = {
  0: room("Full evening", "both", "closing", "wages", 0, TIMES.end),
  1: room("First taxi", "both", "closing", "wages", 0, 24),
  2: room("Vans and followers", "both", "closing", "wages", 180, 28),
  3: room("Shared garages", "both", "closing", "wages", TIMES.share, 28),
  4: room("Bigger driverless cars", "both", "closing", "wages", TIMES.big, 28),
  5: room("Festival", "both", "closing", "wages", TIMES.festivalClose - 20, 28),
  90: room("Routes A1: groups leave when signs go dark", "routes", "closing"),
  91: room("Fleet B1: drivers paid on the clock", "fleet", "closing", "wages"),
  92: room("Routes A2: groups leave as soon as four meet", "routes", "early"),
  93: room("Routes A3: visitors group at the curb after closing", "routes", "curb"),
  94: room("Fleet B2: drivers paid for every trip", "fleet", "closing", "trips"),
  95: room("Fleet B3: drivers take a share of each fare", "fleet", "closing", "commission"),
  96: room("Control: dull routing", "routes", "dull", "dull"),
  97: { ...room("Control: hidden luck", "both"), luck: true },
  98: room("Combined evening", "both", "closing", "wages", 300, 30),
};
export const QUICK = (level: number) => level !== 0;

export type DriverTrait = "local" | "quick" | "steady" | "groups";
export type DriverProfile = { trait: DriverTrait; favorite: number; title: string; description: string };
const TRAITS: DriverTrait[] = ["local", "quick", "steady", "groups"];
const FAVORITES = [1, 2, 3, 1, 5, 2, 3, 6, 1, 5, 2, 3, 6, 5, 1, 3];
export function driverProfile(driver: string): DriverProfile {
  const i = Math.max(0, DRIVERS.indexOf(driver));
  const trait = TRAITS[i % TRAITS.length];
  const favorite = FAVORITES[i % FAVORITES.length];
  const place = PLACES[favorite].name;
  switch (trait) {
    case "local": return { trait, favorite, title: "Local friend", description: "Riders at " + place + " know this driver and accept one fare step more." };
    case "quick": return { trait, favorite, title: "Quick starter", description: "Leaves each curb sooner. Favorite venue: " + place + "." };
    case "steady": return { trait, favorite, title: "Steady", description: "Tires half as fast. Favorite venue: " + place + "." };
    case "groups": return { trait, favorite, title: "Group driver", description: "Drives 15% faster with a group aboard. Favorite venue: " + place + "." };
  }
}
