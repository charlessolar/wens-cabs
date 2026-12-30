# BLEND

## What each genre cannot do without
### Tycoon
- The player owns a business and reinvests its earnings to change what it can do. Start with one taxi; end looking at a large company.
- Deciding choice: which investment removes the real constraint, and can the business survive until it pays back?
- Proof: compare two purchases from the same save across a whole operating cycle: demand, capacity, completed rides, costs and cash.
- Common mistake: buying more always wins. Separate paying demand from capacity and show the cost of idle taxis.
- In a mix: tie spending to throughput, demand and operating costs; show capacity rising while cash falls.
### Simulation
- The player operates, influences or experiments with a working model.
- Deciding choice: what does the model predict if one condition changes?
- Proof: repeat a baseline, change one input, forecast direction and delay; test an extreme value and a reset.
- Common mistake: the cause is hidden. Expose one intermediate quantity and replay a controlled comparison before adding variables.
- In a mix: one causal relationship, instruments, controls and a delayed result.

## What both share
- From the creative element: the same passengers choose between the player's taxis and driverless cabs. A fare is income for one owner and one trip in the movement of people. Both fleets use the same night clock, seats and curbs.
- From the theme: neon signs mark when venues open and close. The same crowd that lights up a district creates paid rides, and the lights warn when that crowd will leave.
- Shared move: placing a taxi, driver or stand spends money now and changes where passengers go later.

## The plain way
You start with one taxi, draw routes between neon-lit places, and spend your fares on more taxis while cheaper driverless cabs compete for the same passengers.

## Ways to join them
### Thrown out
1. **Driving jobs for cash.** Drive individual passengers to earn money, then expand your taxi company between jobs to keep ahead of driverless cabs. Thrown out: driving is a separate minigame or mode.
2. **Shop after the simulation.** Watch residents and driverless cabs move through the city, then use a separate purchasing screen at dawn to grow your taxi company. Thrown out: tycoon is a menu.
3. **Alternate nights.** On odd nights you manage your taxi company's purchases; on even nights you adjust traffic as driverless cabs arrive. Thrown out: the genres take separate turns.
4. **Neon fleet.** Buy more identical taxis that automatically earn money, with a rival driverless company shown only as a story obstacle. Thrown out: simulation is paint.
5. **Traffic forecast panel.** Run a taxi company against driverless cabs and unlock a separate map that displays simulated traffic without changing purchases. Thrown out: simulation is a separate mode.

Together with the retained joins below, there are twelve ways; the plain way is number 6.

### Retained
6. **Plain way, strengthened: groups.** You draw taxi routes between neon-lit venues and spend fares on bigger taxis while cheap two-seat driverless cabs take single riders.
   - Moment: buy a six-seat van or rent a four-seat taxi outside a venue where single riders are joining into groups.
   - Remove tycoon: with free vehicles, always add the largest van. Remove simulation: with fixed queues of individual riders, add the cheapest seats where the current queue is longest.
   - Weaker side, simulation: show who is inside each venue, how groups form, and which driverless cars are approaching. Both fleets' drop-offs feed later groups.
   - Result: **pass**, if the purchase depends on the groups that will leave later. Transport tycoon + systems simulation.
7. **Drivers and regulars.** You hire human taxi drivers whose loyal passengers recruit new drivers and bring friends, keeping those passengers from cheaper driverless cabs.
   - Moment: open a garage near loyal passengers or hire a driver immediately for an existing garage.
   - Remove tycoon: free garages make opening everywhere best. Remove simulation: without friendships and recruitment, hire a driver for today's busiest district.
   - Weaker side, tycoon: drivers cost daily wages, and a driver left without passengers still costs money; promotion to dispatcher changes what a garage can do.
   - Result: **pass**, with the strengthened costs. Management sim + life sim.
8. **Building the night streets.** You build neon taxi stands that draw crowds into quiet districts, while driverless cabs follow those same crowds onto shared streets.
   - Moment: build a large taxi stand on a quiet corner or add another taxi to an existing stand.
   - Remove tycoon: with free construction, build every stand at once. Remove simulation: with fixed pedestrian demand, always add a taxi to the longest current queue.
   - Weaker side, tycoon: stands charge nightly rent; a stand succeeds only if arriving taxis have enough seats, and garages share a limited fleet.
   - Result: **pass**. Transport tycoon + city builder. Could also be an idle tycoon, but transport is clearer.
9. **Price memory.** You expand your taxi company with fares from passengers who remember whether your prices or the driverless cars' prices were cheaper.
   - Moment: buy a new garage in a district during a driverless discount.
   - Remove tycoon: no purchase remains to judge. Remove simulation: if passengers have no memory, the cheapest fare always wins and a fixed-demand district has an obvious fleet size.
   - Weaker side: simulation memory is less visible. Show each district's number of passengers who expect a low fare as a visible queue label.
   - Result: **pass after strengthening**, but overlaps with 6.
10. **Return fares.** You open taxi garages across a neon city so your drivers find return passengers instead of driving empty, while driverless cabs wait at the busiest corners.
    - Moment: open a garage at an outlying station or buy another taxi for downtown.
    - Remove tycoon: free garages mean open all of them. Remove simulation: if cars reset to their origin after every ride, buy another taxi downtown.
    - Weaker side, tycoon: show empty-mile costs and the wages due before the garage pays back.
    - Result: **pass after strengthening**, but overlaps with 6 and 8.
11. **Leading the fleet.** You drive the lead taxi of your growing taxi company through night traffic, and your hired drivers copy your route while driverless cabs take the main roads.
    - Moment: buy a van or hire a driver before choosing the next route.
    - Remove tycoon: if every vehicle is free, there is no investment decision, and steering still decides the route. 
    - Remove simulation: fixed traffic makes the fastest-looking road always best.
    - Problem: buying a vehicle and steering are mostly separate actions, and manual driving does not naturally scale to a large company.
    - Result: **not selected**; driving tends to separate into its own mode. Could be strengthened by making the purchased vehicle's load and stopping distance decide which route the whole fleet can use.
12. **Charging and power.** You run a taxi company against driverless cabs by buying garages and deciding when to use the city's limited night electricity.
    - Moment: buy an electric taxi or a garage generator when the district power meter rises.
    - Remove tycoon: the electricity decision has no investment. If purchases are free, buy both.
    - Remove simulation: fixed electricity makes the cheaper vehicle always best.
    - Weaker side: the connection is understandable but less central to passengers and drivers.
    - Result: **pass after strengthening**, not selected.

## Conflicts and settling rules
- Tycoon wants growth every night; simulation wants some growth to make conditions worse. **Rule:** an investment always adds its stated capacity, and the city then applies traffic, passenger choice and running costs to that capacity.
- Tycoon stops time between shifts to shop; simulation runs continuously. **Rule:** purchases happen in the live city and charge cash immediately; the player may pause, and speed changes use fixed simulation steps.
- Tycoon ends at a money and customer goal; simulation lets the player keep experimenting. **Rule:** the final night ends the main game, and a copy of that city remains available to experiment in.
- Tycoon wants an obvious bottleneck; simulation can give one symptom several causes. **Rule:** each waiting passenger shows the actual reason they are waiting or leaving, and each idle taxi shows its running cost.
- When a ride is shared by both systems: passengers leave the car first, empty seats are then assigned, and the driverless or human car whose passenger confirmed first gets that passenger. Ties go to the closer car.

## Selected joins
- A: join 6, buying vehicles according to how crowds form into groups.
- B: join 7, hiring and assigning drivers according to relationships and fatigue.
- C: join 8, building taxi stands according to moving crowds and traffic.
