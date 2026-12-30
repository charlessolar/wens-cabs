import type { BuyKind, CarKind, FleetRule, RouteRule } from "../data/city";

export type InvestKind = "sponsor" | "workshop" | "host";
export type PreparedOrder = { from: number; to: number; when: "dark" | "festival" };
export type Party = {
  loyal?: boolean;
  id: number; size: number; ids: number[]; dest: number; home: number;
  since: number; reason: string; fare: number; onward: boolean; bao?: boolean;
};
export type Visitor = { id: number; home: number; onward: boolean; group?: Party; member?: boolean };
export type Place = {
  id: number; name: string; x: number; z: number; home: boolean; open: boolean;
  lit: boolean; changesAt: number; inside: Visitor[]; queue: Party[];
  garage: boolean; attraction: number; sorelFare: number; priceChangesAt: number;
  sorelNextFare: number;
};
export type Route = { id: number; from: number; to: number; fare: number; keep: boolean; fareSince?: number };
export type Car = {
  lend?: boolean;
  prepared?: PreparedOrder;
  follow?: boolean;
  parkedAt?: number;
  id: number; owner: "wen" | "sorel"; kind: CarKind; x: number; z: number;
  at: number; target: number; capacity: number; route: number; parked: boolean;
  passengers: Party[]; deliver: number; wait: number;
  dispatch: number; garage: number; driver: string; fatigue: number;
  assignedAt?: number; loan: number; price: number; earned: number; trips: number; emptyTrips: number;
  curbWait: number; curb: boolean; homeFamiliar: number[]; visited?: number[]; convoyWait?: boolean;
};
export type Delivery = { time: number; route: number; place: number; size: number };
export type Action =
  | { type: "route"; from: number; to: number; fare?: number; car: number; cars?: number[] }
  | { type: "fare"; route: number; fare: number; routes?: number[] }
  | { type: "buy"; kind: BuyKind; place: number; car?: number; route?: number; garage?: number }
  | { type: "upgrade"; car: number; cars?: number[] }
  | { type: "invest"; kind: InvestKind; place: number }
  | { type: "prepare"; car: number; cars?: number[]; from: number; to: number; when: "dark" | "festival" | "cancel" }
  | { type: "follow"; car: number; cars?: number[]; allow: boolean }
  | { type: "lend"; car: number; cars?: number[]; allow: boolean }
  | { type: "park"; car: number; cars?: number[] }
  | { type: "dispatch"; place: number }
  | { type: "sell"; car: number }
  | { type: "link"; from: number; to: number }
  | { type: "keep"; route: number };

export type LossRecord = { kind: "route" | "seats" | "fare" | "late" | "walked"; place: number; dest: number; count: number; cause?: "route" | "seats" | "fare" | "late" | "walked" };
export type Outing = { home: number; dest: number; at: number };
export type Sweep = { place: number; start: number; end: number; chargeEnd: number };

export type Game = {
  regulars?: number;
  investments?: { kind: InvestKind; place: number; home: number; start: number; waves: number; cost: number }[];
  workshops?: number[];
  lastRouteOrder?: number;
  lastFareAdvice?: number;
  outing?: Outing | null;
  sweep?: Sweep | null;
  losses?: LossRecord[];
  lowFareRiders?: number;
  shownAdvice?: { text: string; action: Action | null; since: number };
  largeGroups: boolean;
  seed: number; rng: number; steps: number; time: number; clock: number;
  level: number; mode: "full" | "routes" | "fleet" | "both";
  quick: boolean; endAt: number; routeRule: RouteRule; fleetRule: FleetRule;
  cash: number; places: Place[]; routes: Route[]; cars: Car[];
  carried: number; rivalCarried: number; groupsCarried: number;
  festival: number; rivalFestival: number;
  income: number; wages: number; spent: number; sold: number; startCash: number;
  nextId: number; nextRider: number; spawned: number; homeCount: number; walked: number;
  missedGroups: number; emptyWages: number;
  over: boolean; won: boolean; killedBy: string | null;
  message: string; lastHonk: number; bestMoments: number;
  sorelTarget: number; sorelRoute: number; followAt: number;
  links: [number, number][]; loans: number;
  dispatchReady: number; spawnDebt: number; wageClock: number;
  deliveries: Delivery[]; milestones: string[];
  bao: number; events: string[]; lastBuy?: number; featured?: number; featuredUntil?: number; featuredOriginal?: number;
};
