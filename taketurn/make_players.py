import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent
helper = (ROOT / "players.py").read_text(encoding="utf-8")

def write(name, rules, prefix="", common=True):
    body = (helper if common else "from taketurn_host import rule, do\n") + "\n" + prefix + "\n" + rules.strip() + "\n"
    (ROOT / (name + ".py")).write_text(body, encoding="utf-8")

def r(label, fn, body, every=1, late=False, first=False):
    args = f"every={every}" + (", late=0.25" if late else "") + (", first=True" if first else "")
    body = "\n".join("    " + line for line in body.strip().splitlines())
    return f'\n@rule("{label}", {args})\ndef {fn}(s):\n{body}\n'

GOOD = [
 ("Send free cars to a crowd of groups", "rescue", "return dispatching(s)", 1),
 ("Park drivers when wages are at risk", "rest", "return parking(s)", 1),
 ("Send cars where groups are leaving", "routes", "return routing(s)", 0.5),
 ("Match fares to riders and Sorel", "change_fares", "return fares(s)", 1),
 ("Buy vehicles while keeping wage money", "purchase", "return buying(s)", 1.5),
 ("Link garages to share empty cars", "link", "return sharing(s)", 2),
 ("Invest spare cash in the right place", "invest", "return investing(s)", 2),
 ("Prepare a team before the festival", "prepare", "return preparing(s)", 2),
]

def good(late=False, changes=None):
    out = ""
    for label, fn, body, every in GOOD:
        if changes and fn in changes:
            item = changes[fn]
            if item is None: continue
            if isinstance(item, tuple):
                label, body = item
            else:
                body = item
        out += r(label, fn, body, every, late)
    return out

write("script", good())
write("person", good(True))


write("lazy", r("Send every car to the Night Market", "fixed", """
if s.over:
    return
c = next((c for c in s.cars if c.route < 0), None)
if c and s.mode != "fleet":
    return do.route(start=0, end=1, fare=4, car=c.id)
""", 1) + r("Send free cars to the Night Market", "idle_rescue", """
if s.over or s.dispatchIn > 0:
    return
if s.mode == "fleet" and s.time >= 2:
    return do.dispatch(place=1)
""", 2))

new_routes = """
if s.over or s.mode == "fleet":
    return
if s.bao == 1:
    return do.route(start=1, end=0, fare=4, car=s.cars[0].id)
for c in s.cars:
    if c.route < 0 and not c.parked:
        homes = [p for p in s.places if p.open and p.home]
        h = homes[0]
        counts = {}
        for q in h.parties:
            counts[q.dest] = counts.get(q.dest, 0) + q.size
        venues = [p for p in s.places if p.open and not p.home and p.lit]
        v = max(venues, key=lambda p: p.groups + p.inside * 0.5 + counts.get(p.id, 0))
        return do.route(start=0, end=v.id, fare=4, car=c.id)
# A newcomer looks only occasionally for a crowded dark venue.
for c in s.cars[:1]:
    venues = [p for p in s.places if p.open and not p.home and p.groups >= 8]
    if venues and not c.riders and not c.parked:
        v = max(venues, key=lambda p: p.groups)
        r0 = route_of(s, c)
        dest = max(set(q.dest for q in v.parties), key=lambda d: sum(q.size for q in v.parties if q.dest == d))
        if not r0 or not joins(r0, v.id, dest):
            return do.route(start=dest, end=v.id, fare=4, car=c.id)
"""
new_buy = """
if s.over or s.mode == "routes" or not s.routes or s.remaining < 5:
    return
if s.garageSpaces > 0 and s.cash >= 115:
    return do.buy(kind="van", place=s.places[0].id)
"""
write("new", r("Go where riders are waiting", "new_routes", new_routes, 2, True) +
      r("Save for a van", "new_buy", new_buy, 3, True))
write("new-plus", r("Go where riders are waiting", "new_routes", new_routes, 2, True) +
      r("Save for a van", "new_buy", new_buy, 3, True) +
      r("Match fares to riders and Sorel", "new_fares", "return fares(s)", 1.5, True) +
      r("Move another car to waiting groups", "new_more", """
if s.over:
    return
if s.mode == "fleet":
    if s.cars and s.garageSpaces > 0 and 75 <= s.cash < 115 and s.remaining > 8:
        return do.buy(kind="taxi", place=0)
    return
cs = [c for c in s.cars[1:] if not c.riders and not c.parked and c.dispatch < 0]
for c in cs:
    b = best_route(s, c)
    current = route_of(s, c)
    if b and current and b[2] > value(s, c, current.start, current.end) + 7:
        return do.route(start=b[0], end=b[1], fare=fare_for(s,b[0],b[1]), car=c.id)
""", 2, True))

for fare in (2, 4, 6):
    write(f"always-fare-{fare}", good(changes={
        "routes": f"""
action = routing(s)
if action is not None:
    return fixed_routing(s, {fare})
""",
        "change_fares": f"""
if s.over or s.mode == "fleet":
    return
if any(r.fare != {fare} for r in s.routes):
    return do.fare(route=0, fare={fare})
"""
    }), prefix="""
def fixed_routing(s, fixed):
    for c in s.cars:
        if c.parked:
            continue
        r = route_of(s, c)
        if r is None:
            b = best_route(s, c)
            if b:
                return do.route(start=b[0], end=b[1], fare=fixed, car=c.id)
    for c in s.cars:
        if c.parked or c.riders or c.dispatch >= 0 or c.loan >= 0:
            continue
        b = best_route(s, c)
        r = route_of(s, c)
        if b and r:
            now = value(s, c, r.start, r.end)
            if b[2] > now + 7 and b[2] > now * 1.6:
                return do.route(start=b[0], end=b[1], fare=fixed, car=c.id)
""")

for kind in ("taxi", "van"):
    write("always-" + kind, good(changes={"purchase": f"""
if s.over or s.mode == "routes" or not s.routes or s.remaining <= 7:
    return
if s.garageSpaces > 0 and s.cash >= PRICES["{kind}"] + s.bill:
    return do.buy(kind="{kind}", place=0 if "{kind}" == "taxi" else max((p for p in s.places if p.open and not p.home), key=lambda p: p.groups+p.inside).id)
"""}))
write("always-save", good(changes={"purchase": None}))
write("buy-everything", good(changes={"purchase": """
if not s.over and s.level == 0 and s.investments.available:
    option = s.investments.available[0]
    return do.invest(kind=option.kind, place=option.place)

if s.over or s.mode == "routes" or not s.routes:
    return
if s.garageSpaces <= 0:
    p = next((p for p in s.places if p.open and not p.garage), None)
    if p and s.clock >= 300 and s.cash >= 130:
        return do.buy(kind="garage", place=p.id)
elif s.cash >= 90:
    return do.buy(kind="van", place=1)
elif s.cash >= 50:
    return do.buy(kind="taxi", place=0)
""", "rest": None}))

for venue in (1, 2):
    write(f"always-venue-{venue}", good(changes={"routes": f"""
if s.over or s.mode == "fleet":
    return
c = next((c for c in s.cars if c.route < 0 and not c.parked), None)
if c:
    return do.route(start=0, end={venue}, fare=4, car=c.id)
""", "change_fares": None}))


# Screen follows the exact sentence displayed by the game and otherwise plays like person.py.
SCREEN = r"""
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
    highlighted = [c for c in s.cars if c.id in s.adviceCars]
    m = re.fullmatch(r"Move \d+ cars(?: from (?:" + names + r")–(?:" + names + r"))?(?: \(\d+ vans?\))? to (" + names + r")–(" + names + r")(?: at \$(\d+))?\.", text)
    if m and highlighted:
        return do.team(cars=ids_text(highlighted), order="route", start=place[m[1]], end=place[m[2]], fare=int(m[3]) if m[3] else 0)
    m = re.fullmatch(r"Plan for .+ to move to (" + names + r")–(" + names + r") (when the festival starts|after closing)\.", text)
    if m and highlighted:
        return do.team(cars=ids_text(highlighted), order="festival" if m[3] == "when the festival starts" else "dark", start=place[m[1]], end=place[m[2]], fare=0)
    if text.startswith("Upgrade ") and highlighted:
        return do.team(cars=ids_text(highlighted), order="upgrade", start=0, end=1, fare=0)
    m = re.match(r"Sponsor (" + names + r") for \$", text)
    if m:
        return do.invest(kind="sponsor", place=place[m[1]])
    m = re.match(r"Build a workshop at (" + names + r") garage for \$", text)
    if m:
        return do.invest(kind="workshop", place=place[m[1]])
    if text.startswith("Host the festival for $"):
        return do.invest(kind="host", place=s.festivalPlan.home)
    m = re.fullmatch(r"(Park|Resume) \d+ cars, including " + car + r"\.", text)
    if m and highlighted:
        return do.team(cars=ids_text(highlighted), order="park", start=0, end=1, fare=0)
    m = re.fullmatch(r"Send free cars to (" + names + r"); keep other festival cars where they are\.", text)
    if m:
        return do.dispatch(place=place[m[1]])
    return None
"""

screen = r("Follow the advice on the screen", "follow_screen", """
if s.over or not s.advice:
    return
return screen_action(s)
""", 0.25, True, True)
for label, fn, body, every in GOOD:
    screen += r(label, fn, "if s.advice:\n    return None\n" + body, every, True)
write("screen", screen, prefix=SCREEN)

write("four-taxis", r("Buy four taxis and do nothing else", "four_taxis", """
if s.over:
    return
if not s.routes:
    return do.route(start=0, end=1, fare=4, car=s.cars[0].id)
initial = 6 if s.level in (3, 4, 5) else 1
if len(s.cars) < initial + 4 and s.time < 3 and s.garageSpaces > 0 and s.cash >= 50:
    return do.buy(kind="taxi", place=0)
c = next((c for c in s.cars if c.route < 0), None)
if c:
    return do.route(start=0, end=1, fare=4, car=c.id)
""", 0.25))

# The first plan differs from the winning plan only in its fare rule.
first = (ROOT / "script.py").read_text(encoding="utf8")
fare_line = "            f = fare_for(s, r.start, r.end)" + chr(10)
assert first.count(fare_line) == 1
(ROOT / "first.py").write_text(first.replace(fare_line, "            f = 6" + chr(10)), encoding="utf8", newline=chr(10))
