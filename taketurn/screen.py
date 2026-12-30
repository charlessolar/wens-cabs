from taketurn_host import rule, do

PRICES = {"taxi": 50, "van": 90, "bigvan": 150, "garage": 130}

def distance(a, b):
    return abs(a.x - b.x) + abs(a.z - b.z)

def route_of(s, c):
    rid = c.loan if c.loan >= 0 else c.route
    return next((r for r in s.routes if r.id == rid), None)

def joins(r, a, b):
    return (r.start == a and r.end == b) or (r.start == b and r.end == a)

def quick(s):
    return s.level != 0

def value(s, c, a, b):
    p, q = s.places[a], s.places[b]
    if not p.open or not q.open or a == b:
        return -1
    total = 0.0
    for here, there in ((p, q), (q, p)):
        for party in here.parties:
            if party.dest != there.id or party.size > c.capacity:
                continue
            w = party.size
            if party.size <= 2:
                rival = any(o.riders == 0 and (o.at == here.id or o.target == here.id) for o in s.sorel)
                w *= 0.35 if rival else 0.8
            else:
                w *= 1.35
            total += w
        if not here.home and here.lit:
            near, medium = (3, 7) if quick(s) else (12, 30)
            factor = 1 if here.changesIn <= near else 0.55 if here.changesIn <= medium else 0.15
            share = (0.8 if there.id == 0 else 0.7) if there.home else 0.15
            total += here.inside * factor * share * (1.1 if c.capacity >= 6 else 0.75)
    r = next((r for r in s.routes if joins(r, a, b)), None)
    assigned = 0
    if r:
        assigned = sum(1 for o in s.cars if o.id != c.id and not o.parked and (o.loan if o.loan >= 0 else o.route) == r.id)
    outing = s.outing
    if outing and ((p.id == outing.home and q.id == outing.dest) or (q.id == outing.home and p.id == outing.dest)):
        total += 14 if c.capacity >= 6 else 3
    sweep = s.sweep
    if sweep and s.clock < sweep.end and sweep.place in (p.id, q.id) and c.capacity <= 6:
        total *= 0.55
    total /= 1 + assigned * 0.65
    total -= min(distance(c, p), distance(c, q)) * 0.12 + distance(p, q) * 0.08
    return total

def fare_for(s, a, b):
    small = medium = large = 0
    for i, j in ((a, b), (b, a)):
        for q in s.places[i].parties:
            if q.dest == j:
                if q.size <= 2:
                    small += q.size
                elif q.size == 3:
                    medium += q.size
                else:
                    large += q.size
    for i in (a, b):
        p = s.places[i]
        if small + medium + large < 3 and not p.home and p.lit and p.inside >= 4 and p.changesIn < (4 if quick(s) else 15):
            if s.crowd == "large groups":
                large += 5
            else:
                medium += 3
    if s.cash < s.bill * 2 + 10:
        return 6 if large > 0 and large >= (small + medium) * 2 else 4
    sweep = s.sweep
    if sweep and sweep.end <= s.clock < sweep.chargeEnd and large + medium >= 5 and large + medium > small:
        return 6
    if large > 0 and large >= 2 * (small + medium):
        return 6
    places = [s.places[a], s.places[b]]
    rival = min(p.sorelFare for p in places)
    if small >= 3 and small > large + medium and rival >= 2:
        return 2
    return 4

def best_route(s, c):
    best = None
    for i, a in enumerate(s.places):
        for j in range(i + 1, len(s.places)):
            b = s.places[j]
            if not a.open or not b.open:
                continue
            if not a.home and not b.home and s.clock < 420:
                continue
            v = value(s, c, i, j)
            if best is None or v > best[2]:
                best = (i, j, v)
    return best

def routing(s):
    if s.over or s.mode == "fleet":
        return None
    if not quick(s) and len(s.cars) >= 5:
        m = s.places[1]
        groups = [q for q in m.parties if q.size >= 3 and q.size <= 6]
        waiting = sum(q.size for q in groups)
        upcoming = m.lit and m.changesIn <= 20 and m.inside >= 12
        if upcoming or (not m.lit and waiting >= 8):
            vans = [c for c in s.cars if c.capacity >= 6 and not c.parked]
            serving = []
            for c in vans:
                r = route_of(s, c)
                if c.dispatch == 1 or (r and (r.start == 1 or r.end == 1)):
                    serving.append(c.id)
            if len(serving) < 3:
                home = 0 if upcoming or not groups else groups[0].dest
                c = next((c for c in vans if c.id not in serving and not c.riders and c.dispatch < 0), None)
                if c and home != 1:
                    return do.route(start=home, end=1, fare=4, car=c.id)
        if 900 <= s.clock < 920:
            station = sum(q.size for q in s.places[6].parties if q.dest == 4)
            on = [c for c in s.cars if not c.parked and route_of(s, c) and joins(route_of(s, c), 4, 6)]
            if station >= 8 and len(on) < 6:
                c = next((c for c in s.cars if not c.parked and not c.riders and c.capacity >= 6 and c.dispatch < 0 and c not in on), None)
                if c:
                    return do.route(start=4, end=6, fare=4, car=c.id)
    if s.bao == 1:
        c = next((c for c in s.cars if c.riders == 0 and c.capacity >= 4), s.cars[0])
        if c.parked:
            return None
        return do.route(start=1, end=0, fare=4, car=c.id)
    for c in s.cars:
        if c.parked:
            continue
        r = route_of(s, c)
        if r is None:
            b = best_route(s, c)
            if b:
                return do.route(start=b[0], end=b[1], fare=fare_for(s, b[0], b[1]), car=c.id)
    for c in s.cars:
        if c.parked or c.riders or c.dispatch >= 0 or c.loan >= 0:
            continue
        b = best_route(s, c)
        r = route_of(s, c)
        if b and r:
            now = value(s, c, r.start, r.end)
            if b[2] > now + 7 and b[2] > now * 1.6:
                existing = next((x for x in s.routes if joins(x, b[0], b[1])), None)
                f = existing.fare if existing else fare_for(s, b[0], b[1])
                return do.route(start=b[0], end=b[1], fare=f, car=c.id)
    return None

def fares(s):
    if s.over or s.mode == "fleet":
        return None
    for r in s.routes:
        if any(not c.parked and (c.loan if c.loan >= 0 else c.route) == r.id for c in s.cars):
            f = fare_for(s, r.start, r.end)
            if r.fareAge < 4:
                continue
            if f != r.fare:
                return do.fare(route=r.id, fare=f)
    return None

def buying(s, reserve_bills=1):
    if s.over or s.mode == "routes" or not s.routes:
        return None
    if s.remaining <= (6 if quick(s) else 40):
        return None
    places = [p for p in s.places if p.open]
    venues = [p for p in places if not p.home]
    def demand(p):
        soon = p.lit and p.changesIn <= (5 if quick(s) else 20)
        return p.groups + (p.inside * 0.7 if soon else p.inside * 0.15)
    top = max(venues, key=demand)
    groups = sum(p.groups for p in places)
    expected = groups + sum(p.inside * 0.5 for p in venues if p.lit and p.changesIn <= (5 if quick(s) else 20))
    singles = sum(p.singles for p in places)
    reserve = max(4, s.bill * (0.5 if quick(s) else 3) + (5 if quick(s) else 35))
    if not quick(s) and s.clock >= 660:
        big = sum(1 for c in s.cars if c.kind == "bigvan")
        if big < 6 and s.cash >= 150 + s.bill * 2:
            if s.garageSpaces > 0:
                return do.buy(kind="bigvan", place=6 if s.places[6].open else 5)
            taxi = next((c for c in reversed(s.cars[1:]) if c.kind == "taxi" and not c.riders), None)
            if taxi:
                return do.sell(car=taxi.id)
    if s.garageSpaces <= 0:
        if sum(1 for p in s.places if p.garage) < 4 and s.clock >= 300 and (groups + singles) >= 8 and s.cash >= 130 + 50 + reserve:
            place = next((p.id for p in [top] + places if p.open and not p.garage), None)
            if place is not None:
                return do.buy(kind="garage", place=place)
        return None
    vans = [c for c in s.cars if c.capacity >= 6 and not c.parked]
    if s.clock >= 660 and any(q.size > 6 for p in places for q in p.parties) and s.cash >= 150 + reserve:
        kind = "bigvan"
    elif s.crowd == "large groups":
        kind = "van"
    else:
        # On small-party nights, use vans only for a visible backlog of large groups.
        kind = "van" if sum(1 for p in places for q in p.parties if q.size >= 5) >= 2 else "taxi"
    if s.cash < PRICES[kind] + reserve:
        if kind != "taxi" and s.cash >= 50 + reserve and singles + groups >= 5:
            kind = "taxi"
        else:
            return None
    # A fleet already covering the visible queue should save its wages.
    capacity = sum(c.capacity for c in s.cars if not c.parked)
    if len(s.cars) >= 3 and groups + singles + expected * 0.3 < capacity * 0.45:
        return None
    if s.cash >= PRICES[kind] + reserve:
        place = top.id if kind != "taxi" else 0
        return do.buy(kind=kind, place=place)
    return None

def parking(s):
    if s.over or s.mode == "routes":
        return None
    if s.cash < s.bill + 2 and s.billIn < 3:
        idle = [c for c in s.cars[1:] if not c.parked and not c.riders]
        if idle:
            return do.park(car=idle[-1].id)
    tired = next((c for c in s.cars[1:] if not c.parked and not c.riders and c.fatigue >= 0.95), None)
    if tired and len(s.cars) >= 4 and s.remaining > (8 if quick(s) else 60):
        return do.park(car=tired.id)
    p = next((c for c in s.cars if c.parked), None)
    if p and s.cash > s.bill * 3 + 35 and p.fatigue < 0.3:
        return do.park(car=p.id)
    return None

def sharing(s):
    if s.over or s.clock < 540 or s.links:
        return None
    gs = [p.id for p in s.places if p.garage]
    if len(gs) >= 2:
        return do.link(start=gs[0], end=gs[-1])
    return None

def dispatching(s):
    if s.over or s.dispatchIn > 0:
        return None
    free = [c for c in s.cars if not c.parked and not c.riders]
    venues = [p for p in s.places if p.open]
    hot = max(venues, key=lambda p: p.groups)
    if len(free) >= 2 and hot.groups >= 10:
        return do.dispatch(place=hot.id)
    return None


import re

def screen_action(s):
    text = s.advice
    if not text:
        return None
    place = {p.name: p.id for p in s.places}
    names = "|".join(re.escape(n) for n in sorted(place, key=len, reverse=True))
    car = r"([A-Z][a-z]+)'s (?:taxi|van|big van)"
    def driver(name):
        return next((c.id for c in s.cars if c.driver == name), None)
    m = re.fullmatch(r"Send " + car + r" between (" + names + r") and (" + names + r")(?: at \$(\d+))?\.", text)
    if m and driver(m[1]) is not None:
        return do.route(start=place[m[2]], end=place[m[3]], fare=int(m[4]) if m[4] else 0, car=driver(m[1]))
    m = re.fullmatch(r"Set (" + names + r")–(" + names + r") fare to \$(\d+)\.", text)
    if m:
        r = next((r for r in s.routes if r.start == place[m[1]] and r.end == place[m[2]]), None)
        if r:
            return do.fare(route=r.id, fare=int(m[3]))
    m = re.fullmatch(r"Buy a (taxi|van|big van|garage) at (" + names + r") for \$(\d+)\.", text)
    if m:
        return do.buy(kind="bigvan" if m[1] == "big van" else m[1], place=place[m[2]])
    m = re.fullmatch(r"(Park|Resume) " + car + r"\.", text)
    if m and driver(m[2]) is not None:
        c = next(c for c in s.cars if c.id == driver(m[2]))
        if (m[1] == "Resume") == c.parked:
            return do.park(car=c.id)
        return None
    m = re.fullmatch(r"Send free cars to (" + names + r")\.", text)
    if m:
        return do.dispatch(place=place[m[1]])
    m = re.fullmatch(r"Link garages: press Q, click (" + names + r") Garage, then (" + names + r") Garage\.", text)
    if m:
        return do.link(start=place[m[1]], end=place[m[2]])
    m = re.fullmatch(r"Sell " + car + r"\.", text)
    if m and driver(m[1]) is not None:
        return do.sell(car=driver(m[1]))
    return None

@rule("Follow the advice on the screen", every=0.25, late=0.25, first=True)
def follow_screen(s):
    if s.over or not s.advice:
        return
    return screen_action(s)

@rule("Send free cars to a crowd of groups", every=1, late=0.25)
def rescue(s):
    if s.advice:
        return None
    return dispatching(s)

@rule("Park drivers when wages are at risk", every=1, late=0.25)
def rest(s):
    if s.advice:
        return None
    return parking(s)

@rule("Send cars where groups are leaving", every=0.5, late=0.25)
def routes(s):
    if s.advice:
        return None
    return routing(s)

@rule("Match fares to riders and Sorel", every=1, late=0.25)
def change_fares(s):
    if s.advice:
        return None
    return fares(s)

@rule("Buy vehicles while keeping wage money", every=1.5, late=0.25)
def purchase(s):
    if s.advice:
        return None
    return buying(s)

@rule("Link garages to share empty cars", every=2, late=0.25)
def link(s):
    if s.advice:
        return None
    return sharing(s)
