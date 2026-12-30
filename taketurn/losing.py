from taketurn_host import rule, do


@rule("Keep driving between the two outer venues", every=1)
def wrong_route(s):
    if not s.over and not s.routes:
        return do.route(start=2, end=3, fare=6, car=0)


@rule("Park the fleet instead of collecting groups", every=1)
def park_fleet(s):
    if not s.over and s.time >= 3 and s.cars and not any(c.parked for c in s.cars):
        return do.park(car=0)
