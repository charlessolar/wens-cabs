from taketurn_host import rule, do


def demand(place):
    return place.groups * 2 + place.inside


@rule("Split your cars between the busiest venues", every=1)
def draw_routes(s):
    if s.over or not s.cars:
        return
    venues = sorted(s.places[1:], key=demand, reverse=True)
    # Assign unrouted cars first; otherwise review one car at a time.
    for i, car in enumerate(s.cars):
        venue = venues[i % len(venues)]
        route = next((r for r in s.routes if r.id == car.route), None)
        if route is None:
            return do.route(start=0, end=venue.id, fare=4, car=car.id)
        if car.riders == 0 and venue.id not in (route.start, route.end):
            current = s.places[route.end if route.start == 0 else route.start]
            if demand(venue) > demand(current) + 2:
                return do.route(start=0, end=venue.id, fare=4, car=car.id)


@rule("Buy a van when wages are still covered", every=3)
def buy_vans(s):
    if not s.over and s.routes and len(s.cars) < 3 and s.cash >= 115:
        venues = sorted(s.places[1:], key=demand, reverse=True)
        return do.buy(kind="van", place=venues[0].id)
