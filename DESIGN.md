# Wen's Cabs — Design

Status: Phase 2 gray build of chosen pitch A. The full evening is playable in gray; final presentation comes later.

## Current revision: route orders, investments and festival

This section supersedes conflicting details below. Pitch A remains: Wen's human drivers carry groups that leave venues together, while cheaper driverless Sorel cars compete.

- From three cars onward, the bottom panel selects whole routes or garages. Q, W, E and R act on the selection; individual drivers remain available. A route can be told to follow crowds or to move after its venue closes or when the festival starts. Space retains all free-car dispatch, protecting festival cars from being sent away.
- From 3:00, cars can be upgraded without using garage space. Garages are available from 3:40 in the full evening. Announced group outings begin at 3:30 and repeat every 45 seconds, announced 30 seconds ahead.
- From 6:00, spare cash can sponsor a venue's neon, bringing groups and attracting Sorel, or build a workshop that makes a garage's cars 35% faster for extra maintenance. From 11:00, Wen can host festival groups that prefer Wen. Hosting can be repeated after the previous guests arrive, at a higher price; after Festival Square closes it brings returning groups.
- Linked garages lend only cars the player permits. Reassigning a car revokes permission, and the festival starts with all cars keeping their assigned routes.
- The festival score is visible from the beginning and warns two minutes ahead that it starts at 0–0. Up to 60 returning regulars connect the earlier evening to the festival. At 14:00 most festival crowds move to two announced venues; at 15:00 Festival Square closes and most groups head to Station.
- Status and warnings name riders without a suitable car. Uncovered groups are reported immediately in the full evening; other groups warn 30 seconds before leaving. Loss messages name the route with the most lost riders and the main cause there.
- A gray title screen starts the full evening, continues a saved game, or opens a practice shift. The game saves automatically; pause and ending screens return to the title.

## Previous Phase 2 revision after fresh playtests

The first five minutes, including the first venue closings and the first van carrying groups that Sorel's two-seaters cannot, are kept. The full evening now lasts 16 minutes. Where this section differs from the earlier design below, this section is current.

| Time | What happens |
|---|---|
| 0:00–5:30 | First taxi, first closings, first vans; Sorel follows from 3:00 |
| 5:30 | Friends gather at Apartments or, after the canal opens, a train arrives at Station. These groups travel to a named venue. Announced 15 seconds ahead, every 50 seconds, until Bao appears. Send vans with Space or draw a route. |
| 7:00 | Canal bridge, Station and Theater open |
| 9:00 | Garages can share cars. Two venues close together at about 9:30, 10:25 and 12:05; split the fleet or share cars. |
| 10:30–11:00 | Quiet shift; Sorel announces bigger cars at 10:45 |
| 11:00 | Six-seat Sorel cars arrive; eight-seat Wen vans become available. Sorel announces a $1 group discount at one venue 15 seconds ahead. It lasts 40 seconds, then those cars recharge for 30 seconds and take no new riders. Move away during the discount or use eight-seat vans, and compete for groups while Sorel recharges. |
| 13:00–16:00 | Festival. Scoring starts at zero, wages rise by $4 per active driver, and Sorel adds two two-seat and two six-seat cars. Sorel's six-seat cars do not recharge during the festival. Night Market closes at 14:20, Festival Square at 15:00; Bao asks to go home at 15:40. |

Late shows last 45 seconds and start at 7:30, 9:40, 11:18 and 12:20.

- A new route defaults to the fare suitable for its waiting riders, and matches the displayed advice for that route. W opens fare choices without changing anything; W previews, Enter or 1–3 confirms, and Esc cancels. Holding W during Q still sets the draft route's fare.
- Space sends free cars to any open place, including Apartments and Station.
- Q followed by two Garage badges links them; the bottom panel also has Share cars buttons.
- Advice names drivers as "Jun's van", recommends vehicles large enough for waiting groups, stays up for eight seconds unless it becomes invalid or urgent, and lets a parked driver rest for 30 seconds before suggesting a return.
- A warning appears up to 15 seconds before groups walk away. The loss screen gives the actual result and the category that lost the most riders; during the festival this counts festival losses only.
- From the start, the header explains the festival goal, shows the countdown and gives the coming wage increase.
- The map sits between the header and the bottom controls. Queues combine repeated group sizes, and labels are placed without overlap.
- Short bookmarks 3 and 4 start with most new visitors needing other routes, mostly from Station, so buying cars without redrawing routes is no longer enough.

## The game in brief

**Wen's Cabs.** You are Wen, a taxi driver who starts with one car. You grow your human-driven taxi company in a neon city by carrying whole groups home, while the cheap driverless cars of Sorel take single riders.

I draw routes to lit venues and back to homes, again and again, risking drivers' wages and travel time. I trust the venue signs and their countdowns to tell me when visitors will leave together. Sorel, whose two-seat driverless cars charge less, competes for the same riders. At the end I draw one last route to take Bao and the market crew home from the festival.

Every time a sign changes or a queue grows, choose a route, a fare, a purchase, or a car to park. Each choice uses cash, seats, or driving time. Routes, fares and purchases change which company each rider chooses. When several cars arrive together, resolve them in the fixed order below.

A new player should see Wen's single taxi and one-bay garage grow into a fleet of about 10–15 cars working from several garages, with tangerine route patterns painted into the streets. One camera: a fixed angled orthographic view. Two shapes nobody confuses: Wen's tall, round tangerine taxi with a roof lamp and a human driver, and Sorel's low, flat warm-white wedge with a deep-blue band and no driver. The street surface keeps a trace of the player's rides: each completed ride adds tangerine tile marks along the route. Recent marks glow more brightly for 3 minutes, then settle into faint marks that remain until the ending.

Proof by ordinary play: win the festival by carrying more festival riders than Sorel; lose by failing to pay drivers or by letting Sorel carry as many or more; restart to the exact initial state.

## Goal, choice and cost

- **Goal:** grow a taxi company that can pay its drivers and carry more festival riders than Sorel. The top-right display always shows both companies' delivered riders and, during the festival, festival riders only.
- **Repeated choice:** which lit venue to serve now, knowing who will leave it later, and whether to buy a cheaper fast taxi, a larger van, or a garage, or keep the cash for wages.
- **Cost:** purchases are paid immediately. Every car costs wages every 20 seconds, including cars that drive empty. A van pays back only if enough whole groups leave during the following minutes. Every car sent to one venue is unavailable at another.
- **Fares:** $2 wins single riders but earns little; $4 is the usual fare; $6 earns most from large groups and loses single riders and small groups.

## Genres

Wen's Cabs is a **transport tycoon** and a **systems simulation**. The transport tycoon frames the whole game as shifts toward one contract: one evening leading to the festival. The systems simulation changes the decisions inside it. The player most often asks which car or garage will pay for itself; each answer depends on predicting where crowds will form.

- From transport tycoon: homes and venues produce riders with visible destinations and timetables. Riders are sorted into waiting parties by destination. Cars already on the way reserve curb bays. Fare is per rider and does not change with distance; distance changes travel time, and travel time costs wages because wages are paid by the clock. Growth goes from driving one car, through assigning cars to routes, to garage pools that share cars. The end tests both service and money.
- From systems simulation: riders are conserved people. They wait at home, ride to a venue, stay inside it, leave as groups, and ride home. Cars on the way are shown beside those already waiting. Sorel reacts after a delay. The player can inspect a venue, pause, and replay the same seed.
- The blend: buying a van spends the cash reserved for wages. Its return depends on the number of groups that form when the venue closes, which depends on visitors both companies delivered earlier.

## Closest games

- [Mini Metro](https://en.wikipedia.org/wiki/Mini_Metro_%28game%29): draw transport lines between stations for passengers marked by their destination shapes.
- [OpenTTD](https://wiki.openttd.org/en/Manual/Base%20Set/Cargos/Passengers): buy vehicles, set orders, and grow a transport company against competitors; towns generate and accept passengers.
- [Transport Fever 2](https://wiki.transportfever2.com/doku.php?id=gamemanual:towns): residents travel between homes, jobs and shops, and the player connects towns.

**The one thing ours does that they do not:** visitors who arrived separately at a venue, carried by either your company or the driverless rival, leave together as groups when the venue's neon goes dark. The rival's cheap deliveries therefore create the groups your larger cars can carry.

## Places and world

One ceramic city on a street grid, divided into a west side and an east side by a narrow canal. Width and depth are about 36 by 28 units. Cars drive only on streets by the shortest grid path.

| Place | Position on screen | Landmark | Role |
|---|---|---|---|
| Apartments | lower left | stepped white apartment tower with a domed roof and laundry lines | Home; starting garage beside it |
| Night Market | center | five stalls under curved awnings around a square, each with a tangerine neon bowl sign | First venue; later the largest closing |
| Noodle Hall | upper left | wide single-story hall, lime neon noodle-bowl sign, chimney | Venue |
| Club | upper center-left | tall cylindrical tower with a lime neon ring | Venue |
| Station | lower right | long arched train shed with a clock | Second home; opens at 8:00 with the canal bridge |
| Theater | upper right | wide hall with twin arch towers and tangerine neon star | Venue; opens at 8:00 |
| Festival Square | center right | large round plaza with an arched stage | Opens at 19:00; attracts festival visitors |

- **Law:** when a venue's neon is lit, visitors go there; when it goes dark, everyone inside leaves for home, and most leave in groups. Every venue follows this law, including Festival Square. Safe first showing: the Noodle Hall's first closing at 1:30. Useful use: send a van before a crowded venue closes. Side effect: a dark venue attracts nobody, so cars left there earn nothing. The closing is warned about 20 seconds ahead.
- **People live from:** the market, food, music and night shifts. Riders want to go out and later get home with their friends.
- **What happened before:** Sorel opened a depot on the east side last month. Its traces: a white service kiosk with a row of empty charging pads at the right edge, deep-blue wheel marks leading to the Apartments, and a stack of boxed human-driver roof lamps outside Wen's starting garage. Wen's first taxi is still running, and the driver waves, showing that Wen has not given up.
- **Without me:** Sorel carries single riders to lit venues; venues open and close; Bao walks between market stalls; visitors who wait too long walk home.
- **It remembers me by:** permanent garage buildings, tangerine tile traces on streets, and a small tangerine ceramic tile added to the market's central arch for every 20 riders Wen delivers home from the market. These remain in the ending.
- **The city changes twice:** at 8:00 the canal bridge lowers and the east side opens; at 19:00 Festival Square opens and every venue's signs extend onto ropes across the streets. A third smaller change, Bao's reopening after the festival ending, appears only in the final picture.

## The whole game, in order

One continuous evening. A new player sees everything in **about 18 minutes (estimate)**: 16 minutes of normal-speed play plus about 2 minutes to read the opening, pause, and watch the ending. The game starts paused on the map; the first route starts the clock.

| Part / TakeTurn level | Time | What I know | New or newly combined | Where | What I decide | What it leaves behind |
|---|---|---|---|---|---|---|
| 1. First taxi | 0:00–3:00 | One sentence on the title screen | Q draws a route; first closing shows groups forming; W changes fare | Apartments, Night Market, Noodle Hall, Club | Which lit venue to serve, and whether to charge less to win single riders | First earnings, cash reserve, and riders inside venues for later closings |
| 2. Vans and followers (also level 2) | 3:00–7:00 | Routes, fares, lights | Vans are affordable; E buys; Sorel follows busy routes; R parks; Space dispatches; garages can be bought from 5:00 | West side | Buy a taxi or a van, or keep cash for wages; stay on a route Sorel follows or move | Fleet, garage locations and wage bill carried into the middle and festival |
| 3. Across the canal | 7:00–9:00 | Serving one home | First city change: Station and Theater open; groups go to two different homes, and some go on to another lit venue | Whole west side and east side | Which home each returning group needs, whether to connect two venues, and where to put a second garage | Two groups of cars on opposite sides of the canal |
| 4. Shared garages (level 3) | 9:00–10:30 | Routes assigned to cars | Q between two garage badges links garages so they share cars | Whole city | Which garages to link, and which route still needs its own cars | Shared network used during later overlapping closings |
| 5. Quiet shift | 10:30–11:00 | Everything so far | Calm: Sorel makes no new moves; closings are spaced out; riders still travel | Whole city | Watch the network run; optionally rearrange before the announced next change | Prepared positions for the larger rival cars |
| 6. Bigger driverless cars (level 4) | 11:00–13:00 | Groups of 3–5 have been mostly mine | Sorel brings 6-seat driverless cars; some groups now have 7–8 people; Wen can buy 8-seat big vans | Whole city | Lower fares to compete, move to venues Sorel has not reached, or buy big vans for the largest groups | Fleet mix and fares for the festival |
| 7. Festival (level 5) | 13:00–16:00 | All controls | Second city change: Festival Square opens; only festival deliveries decide the result; last route for Bao | Whole city | How to divide cars between bringing festival visitors in and taking groups home; where to send the last car | Final picture of the company |

Before this plan, the rough version had only a 30-second night and ended as soon as 30 riders were delivered. The full game continues until the festival.

Test bookmarks are the five numbered levels above. They are saved moments from legal full runs, and the person playing sees no break between them. The two Phase 2 mechanic rooms use separate test-only levels 90 and 91 and are removed or kept out of the player's menu afterward.

### Riding and buying in detail

**Start:** $120 cash, one 4-seat taxi at the Apartments garage. Sorel starts with two 2-seat cars at Apartments. Both a taxi and a van are affordable at the start, but buying a van immediately leaves only $30.

| Purchase | Seats | Price | Wages or rent per 20 s | Speed | Available |
|---|---:|---:|---:|---:|---|
| Taxi | 4 | $50 | $3 | 8 units/s | Start |
| Van | 6 | $90 | $5 | 5.6 units/s | Start; pointed out by 3:00 |
| Big van | 8 | $150 | $8 | 5 units/s | 15:45 |
| Garage | houses 4 more cars | $130 | $4 rent | — | 5:00 |

- The starting garage houses 4 cars and charges no rent. At most one garage per place, up to 4 garages total (16 cars). A new garage cannot be built at a place that is not yet open.
- A purchased car appears at the garage nearest the chosen place and joins the selected route if that route touches the chosen place; otherwise it joins the newest route touching that place. If there is none, it waits at the garage as a free car.
- Parked cars finish delivering riders aboard, then wait where they are and cost $1 per 20 seconds from the moment they are parked. They keep their garage space.
- Selling is in the E tray for a selected car and returns half its purchase price, rounded down. A car with riders aboard cannot be sold until it delivers them. Wen's original taxi can never be sold.
- Wages and rent are due every 20 seconds. The cash panel shows the next bill and a countdown from the start. The purchase tray shows cash after purchase and cash after the next two bills, assuming no further income.
- No money is earned while the game is closed or paused.

**Riders:**
1. Individual visitors appear at homes. Each chooses a lit open venue, weighted by that venue's attraction (0.7–1.5, set by seed) and divided by distance plus 4. The visitor is one person.
2. Visitor rate: 0.5 per second at 0:00, 0.9 at 3:00, 1.4 at 8:00, 1.8 at 11:00, 1.0 during the quiet shift, 2.2 at 15:45, and 2.8 during the festival. From 8:00, visitors split evenly between Apartments and Station on average.
3. A delivered visitor enters the venue and stays there until it closes, whichever company brought them.
4. When a venue goes dark, visitors inside are sorted by destination. Before 8:00 every visitor goes home; afterward, one in four goes to another lit venue and the rest go home. About five of every six visitors leave in groups. Form groups of 3–6 for the same destination; from 15:45, form some groups of 7–8. The remaining visitors leave singly. If fewer than 3 remain for a destination, they leave as a single or a pair. Groups never split when boarding.
5. A group delivered to a second venue goes home as the same group when that venue next closes; it does not split or visit a third venue. Groups that arrived together from another venue leave again as the same groups when their second venue closes; only the remaining visitors form new groups. A visitor delivered to an already dark venue joins a waiting group for the same home if that group has room under the current maximum size; otherwise that visitor waits as a single.
6. A waiting party walks home after 75 seconds. Its patience is shown by a shrinking ring under it. Walkers earn nothing for either company.
7. Riders delivered home leave the simulation. Every rider has a unique id, and the game tracks whether that rider is waiting, riding, inside a venue, home, or gone.

**Venue schedules:** a venue stays lit for 70–110 seconds and dark for 30–40 seconds. For the last 20 seconds before closing, its signs fade to half brightness and a ring around the venue drains. The Night Market's five stall signs and the sign on its central arch always switch together. The seed sets the order, opening times, durations and attractions. At least two west-side venues are lit during the opening, and at least one venue is always lit. The first Noodle Hall closing is at 1:30 on every seed; the first full Night Market closing occurs between 4:00 and 5:00, and another is scheduled for 20:30 during the festival.

**Choice of car:** each party stays whole and boards only a car with enough free seats that is going to its destination.
- When a party is waiting, it compares available offers from Wen and Sorel. An offer is a car at that curb, or arriving within 12 seconds, that can carry the whole party to its destination.
- A single rider or pair accepts Wen at $2 or $4 and refuses $6. A single takes the cheaper acceptable offer. If fares are equal, the rider takes the car that can pick them up first.
- A group of 3 accepts Wen at $2 or $4. A group of 4 or more accepts $2, $4 or $6. Groups also take the cheaper acceptable offer; if equal, the earlier car.
- If the only cheaper offer arrives later than 12 seconds, the party ignores it and boards the car that is present.
- If a cheaper car is due within 12 seconds, the party waits for it and shows that company's small mark above its head. Fare is locked when the party boards and paid when it is delivered.
- Wen's fare is per rider. Sorel's fare is shown at each place and changes between $2 and $3 every 30 seconds, after a 10-second warning. If Wen charges $2 on an active route touching that place, Sorel answers with $1 there and sends more empty cars toward it. During the festival, Wen drivers on $2 routes miss their usual tips and tire faster.
- A driver who has delivered twice to a venue is familiar to its riders; those riders accept one fare step more from that driver. Riders who have waited more than about two thirds of their patience also accept up to $6.

**Sorel:**
- Sorel cars never park and never pay wages. Each empty Sorel car goes to the place with the most riders it can carry, counting cars already heading there.
- From 3:00, every 30 seconds Sorel looks at the Wen route that completed the most rider deliveries in the previous 60 seconds. It marks that route with dashed deep-blue and white arrows for 15 seconds, then sends up to two empty Sorel cars to its busier end. Sorel does not abandon riders already aboard.
- Sorel adds cars on a fixed schedule: 2 two-seaters at the start, 4 at 3:00, 6 at 8:00 and 8 at 11:00. Larger cars are added to these later. Sorel's growth does not depend on the player's money.
- At 15:30 Sorel announces larger cars. At 15:45, two 6-seat driverless cars arrive, and two more arrive at 19:00, for a final total of 12 Sorel cars. They use the local Sorel fare and take whole groups that fit.
- The player can turn Sorel's habit to use: let cheap Sorel cars fill a venue, then collect the groups that leave it. A busy low-fare route also draws Sorel toward it, leaving another venue's groups more willing to pay Wen $6.

**Routes and curbs:**
- A route is a two-way trip between two different open places. Cars shuttle between its ends, picking up parties going to the other end. A route between two venues carries riders only when those riders want to travel between them; normally, routes should connect a home and a venue.
- From 8:00, one in four groups leaving a closed venue wants to go to another lit venue instead of home. The venue label shows these parties with a separate destination mark. This makes venue-to-venue routes useful and prevents one home route from serving every group.
- Cars load the longest-waiting party they can fit, all going to one destination. A car leaves after 1 second of loading if it has riders, or after 2 seconds if empty.
- If a car is empty at a venue that will close within 10 seconds, it waits there until closing.
- Each place has 3 curb bays. Incoming cars reserve a bay; others wait in the approach lane and enter in arrival order. Congestion delays boarding but never blocks other cars permanently; waiting cars use the outer lane.
- If the player changes a route, cars with riders first deliver them at the fare locked on boarding. Empty cars drive to the new route.

**Sharing between garages:** available from 11:00. Linking two garage badges puts them in one pool; linking the same pair again removes that link. Every 10 seconds, a pool finds routes whose waiting and incoming riders exceed the free seats assigned to them by at least 4. It lends an empty, unparked car from another garage in the pool if that car's own route has enough other cars for its waiting riders. The last active car on a route is never lent. The lent car makes one pickup and delivery, then returns to its original route. A selected route has a **Keep my cars** toggle in its small panel, which prevents lending from that route. The toggle previews how many cars it affects. Sharing saves the player from repeatedly moving cars, but linking every garage can send cars across the canal just before the sending side's venue closes.

**Human drivers:** each named driver has a favorite venue and reaches it 10% faster. In the full evening, drivers are local friends (riders at their favorite venue pay one fare step more), quick starters (leave curbs sooner), steady drivers (tire half as fast), or group drivers (drive 15% faster with a group). Selecting a car shows that driver's habit. Drivers become tired and slow down after long work; parking rests them.

**Late shows:** at 12:00, 13:30, 17:00 and 18:00, a seeded venue starts a 75-second late show and draws many visitors, usually a quieter venue. The player decides whether to move cars there, share cars from linked garages, or keep existing routes.

**Festival wages:** from 19:00, each active driver's wage rises by $4 per bill.

**Tick order:** 20 fixed steps per second. (1) Apply inputs in recorded order. (2) Spawn visitors. (3) Change venue lights and release groups. (4) Make Sorel and garage-sharing decisions. (5) Move cars. (6) Unload all arriving cars and pay fares. (7) Board in ascending car-id order. (8) Remove riders whose patience ran out. (9) Pay wages if due. (10) Check for an ending. One seed controls all randomness.

## Controls

| Key | Move | How it works |
|---|---|---|
| Q | **Draw route** | Drag from one place to another, or click two places. The nearest place within a generous radius highlights; ties keep the current highlight. The draft is dashed and can be cancelled with Esc. Releasing on a valid second place commits it. Drawing an existing route moves the selected cars onto it and keeps its fare. From 11:00, drawing between two garage badges links or unlinks those garages. |
| W | **Set fare** | Tap to cycle the selected route through $2, $4 and $6. The change applies to the next riders who board. |
| Hold W during Q | **Draw route with fare** | While drawing, hold W: a three-part fare dial appears beside the draft. Press Q again or turn the mouse wheel to cycle the draft fare. Releasing the route commits that fare only to this route. Either key may be pressed first; releasing W afterward does not change another route. |
| E | **Buy** | Opens the purchase tray at the hovered place, otherwise at the selected place. Click Taxi, Van, Garage or Big van, or press 1–4. Shows price, wages, seats and cash left. The same tray sells a selected car. Esc or E closes it. |
| R | **Park / resume** | Parks the selected car or cars; if all are parked, resumes them. Riders aboard are always delivered first. |
| Space | **Send free cars** | Hover a venue and press Space, or press Space and then click a venue. Every unparked empty car honks and drives straight to that venue. Each picks up parties for one destination, favoring whole groups, delivers them, then returns to its route. A car with no route returns to its garage. Space therefore rescues one closing; it cannot serve two simultaneous closings in different places. They charge the fare of a route connecting that venue to the destination, or otherwise $4. Loaded cars finish their current ride. Cooldown is 40 seconds, shown as a ring on the Space button. |

- **Selection:** at the start, Wen's first taxi is selected. Click a car to select that car; click a route's fare tag to select all cars on that route; click a garage badge to select that garage's cars. Tab cycles through routes. There is no accidental whole-fleet reassignment after the first purchase.
- **Keyboard alternatives:** while Q is active, arrow keys move the highlighted place and Enter chooses it. Pointer and keyboard produce the same actions.
- **Time:** P pauses and resumes; the player can still give orders while paused. F switches between normal speed and 2×. Esc cancels the current draft.
- An invalid move changes nothing and shows the reason beside the place, for example "Need $20 more for a van."
- Rule names for scripts, 45 characters or less: "Send vans where the signs are going dark", "Match Sorel to keep the single riders", "Park cars before the next wage bill", "Lend cars across the canal", "Charge more when Sorel cannot fit them".

## Win, loss, restart and replay

- **Festival:** from 19:00 to 23:00, every completed delivery counts as festival riders. Earlier deliveries earn money and build the fleet but do not decide the final count.
- The festival itself changes halfway. From 19:00 to 20:30 most festival visitors travel into Festival Square. At 20:30 the Night Market closes completely. At 21:30 Festival Square announces its closing for 22:00; from 22:00, most festival riders are groups leaving, and most of those groups head to Station rather than Apartments. The player needs to move cars onto Festival Square–Station routes, because the two-way routes used to bring visitors from Apartments no longer serve most of them.
- A player who runs only a small fleet should miss the earlier income needed to buy a large fleet at 19:00. Test this with the saving-until-festival player in F09.
- **Last move:** at 22:40 the clock pauses if Wen is still in business. Bao and three market workers wait at the Night Market. Bao says, "Whole crew. Take us home?" The player draws a route with Q from the Night Market to Apartments, optionally holding W to set the fare. The nearest empty car that fits, or the next suitable car to become empty, takes them. The original taxi always fits this group. Bao's group accepts any of the three fares, because Bao asked Wen directly, and pays the chosen fare. After that delivery, resolve all other deliveries and costs already due in that step, then count.
- **Win:** Wen delivered strictly more festival riders than Sorel and has paid its drivers. The camera pulls back to show every garage and car. Bao switches the market signs back on, and the drivers climb out and wave.
- **Loss:** if a wage bill takes cash below $0, the player has 20 seconds to recover. If cash is still below $0 at the next wage bill, Wen loses immediately. At the end, if Sorel carried as many or more festival riders, Wen also loses. A tie has its own message: "Same number of riders. Sorel keeps the festival contract." If bankruptcy and the final delivery happen in the same step, bankruptcy takes priority.
- **Cause:** the loss screen names the largest contributing mistake, using recorded history: for example, "Your cars drove empty for $180 in wages," or "At 20:30, 24 market groups walked home before your vans arrived."
- **Warnings:** the cash panel warns when cash cannot cover the next two bills; waiting groups shrink their patience rings; dashed white-and-deep-blue arrows show where Sorel will go.
- **After an ending:** the state freezes. Offer **New night** (new seed), **Retry this night** (same seed), **Retry from last save** (the autosave at the start of the part), and **Keep experimenting** (a copy of the final city without a time limit).
- **Saving:** autosave at the start of each part and on pause. The title screen offers **Continue** when a save exists.
- **Replay:** a new seed changes which venue opens busiest, each venue's closing times, the size and home of groups, and the order in which venues overlap. The structural milestones stay at the times above. Nothing carries over that gives an advantage.

## Depth

- **Shape:** begin as one driver choosing a venue and fare; in the middle, buy vehicles and share cars among garages; at the end, compete with larger driverless cars for festival riders. The same route-drawing move first carries people to one venue, then has to avoid or redirect Sorel, then carries festival crowds home. The quiet shift at 15:00 is the calm moment.
- **World:** the canal city described above changes at 8:00 and 19:00. Bao lives and works there without the player. Garages and tangerine tiles show what the player built.
- **Story:** Bao, the Night Market sign maker, is a tall figure in a wide apron with a round bun, carrying a long hooked pole and a toolbox. Bao walks along the market and lifts the pole to each sign. Occasionally Bao waves the pole at a passing Sorel car that stopped in front of a stall. At stake is Wen's company and its drivers, plus the festival riders who need a way home. Lines: start, Wen's driver: "Where to tonight?" At 3:00, Bao: "Your driverless friends bring me customers. Can you take them home?" At 15:30, Bao: "Sorel's got bigger cars." At 22:40, Bao: "Whole crew. Take us home?" Win: "We all made it home." Loss: "Next festival, then." The player's last move draws Bao's route home.
- **Rewards:** vans (6 seats), garages (more cars and shared fleets), and big vans (8 seats). Each opens a different decision.
- **Movement and cast:** Wen's taxi is short and tall with a round roof lamp; Wen's van is twice as long with a curved roof; the big van has three axles and a higher roof. They bounce slightly when starting and stop with a small forward dip. Sorel cars are low wedges with two seats visible through a clear roof; larger Sorel cars are long wedges with six visible seats. Sorel moves smoothly and opens butterfly doors. Single visitors walk alone in quick steps; groups walk shoulder to shoulder with linked arms. Bao is recognizable by the pole.
- **Music:** one original tune in D major, 104 BPM, eight bars, played by a marimba-like synth and a soft bass: D–F#–A–B, A–F#–E, D–E–F#–A, G–E–D. Title: solo marimba, slower feel. Play: add bass and brushed percussion. Danger: add a repeating low pulse and lower the melody's second phrase. Quiet shift: marimba only. Win ending: resolve on a full D major chord with two taxi honks. Loss ending: the same melody ends unresolved on A.

## Look and sound

**Five colors:** cobalt **#1746B5** for tiled streets and route-free road surfaces; warm white **#F7F5EC** for building walls, sidewalks, Sorel bodies and interface panels; tangerine **#FF7A1A** for Wen's vehicles, routes and Night Market signs; lime **#B7F23A** for other venue signs and visitor clothing; deep blue **#10245C** for text, tires, windows, dark signs and deep recesses. Use only these colors and shades created by lighting. Sorel's bodies are warm white with a deep-blue band; routes of Sorel are dashed deep-blue and white.

**Light:** one warm directional light (#FFF4DC) from the upper left of the screen, 50° above the ground, casting soft shadows toward the lower right. A weak cobalt hemisphere fill keeps shadows blue. Lit glass tubes cast small colored pools onto the sidewalk. Light fog, colored cobalt, softens only the far edge of the city.

**Shape family:** thick, hand-built glazed ceramic pieces with rounded edges, arched doors and windows, barrel-vaulted roofs and domes. Walls have a glossy clear coat with slight unevenness. Signs are actual bent glass tubes forming a bowl, a ring, or a star, mounted on deep-blue backing plates. The repeated motif is a scalloped arch, used on garage doors, the market entrance, venue curbs and interface panels. People are small rounded ceramic figures with separate heads and hats.

**Camera:** orthographic, looking from the southeast, 55° above the ground and turned 20° clockwise, so the streets run slightly diagonally. At the start it frames the west side. It eases outward over 2 seconds when the east side and the festival open. In a wide window the whole active city remains visible. In a tall window, rotate the framing so the long axis runs top to bottom and keep all active places in view. No free camera rotation.

**Type:** **Paytone One** for the title, place names and large numbers; **Atkinson Hyperlegible** for controls and advice. Bundle both fonts. Interface text is deep blue on warm-white panels with a scalloped lower edge, at least 16 px at 1080p.

**Movement:** cars accelerate over 0.3 seconds and follow street center lines. A newly drawn route grows from its start to its end in 0.25 seconds as a row of tangerine tiles. Riders hop into cars one after another, 0.08 seconds apart. On delivery, a small tangerine coin tag (+$12) rises for 0.8 seconds. When signs close, the roof signs fade first, then doorway signs 0.3 seconds later; stalls pull in their awnings, and visitors emerge in groups. Parked cars fold down their roof lamps. Purchased cars roll out of a garage with a 0.15-second squash and settle. No large area flashes more than three times per second.

**Sound:** all made in code with Tone.js. Wen's cars make a low, warm engine hum and a two-note horn, D5 then A5 (587 and 880 Hz), for 0.12 seconds each. Sorel makes a quiet high electric whine and a soft single chime. Drawing a route: a ceramic tile click rising in pitch. Changing fare: three ticks of a mechanical meter. Buying: a cash register bell and a garage shutter. Parking: an engine winding down. Neon: a faint buzz while signs are lit, stopping when they go dark. Groups leaving: several footsteps and a murmur. Payday: coins counted in a short descending pattern. Low cash: two low wooden knocks. Invalid move: a soft dull tap. The market has quiet frying and chatter; the club has a muffled beat.

## Screenshot to draw

Draw the moment 3 seconds after the Night Market closes during the festival, in a wide 1920×1080 view.

- The city sits on a white-edged ceramic tray surrounded by cobalt fog. Deep cobalt tiled streets form a diagonal grid. White glazed buildings with arched windows cast soft shadows down and to the right.
- The Night Market square occupies the center of the view, west of the canal. Its five curved awnings are half folded, and all five tangerine bowl-shaped signs are unlit deep-blue tubes. A sixth tangerine sign, on the market's central arch, is also dark.
- In front of the market, about 18 small lime and white figures stand in four groups, holding hands. Each group has a small white tag showing 4, 5, 6 or 8 and a home arrow.
- Two full tangerine vans are pulling away from the market curb toward the lower left. Through their open side windows, four and six riders wave. Each van has a small white burst with a double-note horn mark. A tangerine tile route leads back to the Apartments at the lower left.
- Behind the vans, three low white Sorel two-seaters wait at adjacent curbs, their butterfly doors open, with deep-blue tags reading "$2 · 2 seats". One group stands between them and refuses to board.
- Wen's garages stand at the Apartments, the Club and the Station. They are wide white buildings with three scalloped tangerine arches and a tangerine taxi-lamp sign on the roof. More tangerine cars drive on other streets.
- At the Noodle Hall in the upper left and the Club in the upper center-left, to the right of Noodle Hall, lime signs remain lit, and single visitors walk toward their doors. Bao stands beside the market arch, holding the hooked pole.
- The canal runs vertically on the right third. Beyond it are the Station at lower right, the Theater at upper right, and Festival Square at center right, with lit ropes of lime and tangerine tubes.
- Interface: upper right, a white panel reads **$486**, **Next wages $61 in 12 s**, **Festival riders: Wen 86 · Sorel 71**, and **Festival 2:27**. Just below that panel, a small advice strip appears only when there is advice. Bottom right, five white buttons read **Q Draw route**, **W Fare**, **E Buy**, **R Park**, **Space Send free cars**. Route fare tags sit beside routes on the map.
- Street marks: recent tangerine tile marks are bright and older marks are faint, but both remain visible through the ending.
- Leave the top-left and bottom-left corners free of text, controls and important action, because exported videos put labels there. Keep the city itself within the central area; in a two-run video, check the wider corner areas measured in setup.md.

## Settled decisions

| Decision | Reason | Revisit only if |
|---|---|---|
| Wen's human cars carry groups; Sorel is the cheap driverless rival | Charles chose pitch A; this is the core of the game | Never during this build |
| Only one new mechanic: separate visitors leave venues as groups | The prompt asks for one new thing | A test shows the mechanic is not understood or not fun |
| Original rival name Sorel; no Tesla branding | THEME.md and the prompt require original names | Never during this build |
| Win by festival riders alone | The result stays open until the final part | Tests show early play no longer matters |
| Space has a 40-second cooldown | Unlimited dispatch would replace route planning | Both fun tests and casual tests show the cooldown frustrates players |

## Changes from the rough version

The rough version remains the starting code. Keep its fixed-step loop, seed, input tape and TakeTurn connection. Replace the 30-second early win with the festival, replace default whole-fleet orders with route and car selection, and move cars onto streets. No decision here removes a promise of pitch A.

## Review of the plan

This review was done as a separate critical pass by the planning agent; no fresh subagent was available for this planning handoff.

- **Laziest way to win:** keep one route between Apartments and the busiest venue, buy vans whenever affordable while keeping a wage reserve, and press Space at closings. Other low-effort plans: never carry single riders and only collect Sorel's groups, or save cash and buy a large fleet just before the festival. Fixes: Sorel follows the busiest route; later groups travel to two homes and between venues; larger Sorel cars compete for groups; Space cannot cover simultaneous closings; the festival changes direction halfway. F09 tests each of these plans.
- **Five ways it could be dull:**
  1. Waiting for venues to close. Outbound riders, fare choices and Sorel warnings give decisions while venues are open (F04).
  2. Repeating the same van purchase. Taxis are faster and cheaper, garages expand sharing, and idle cars cost wages (G01, G02).
  3. Managing too many cars late in the game. Select whole routes or garages, and use sharing (P14, E05).
  4. Watching a rich company grow without risk. Wages, rent, changing destinations and larger rival cars keep spending consequential (F03, F07).
  5. Being unable to read complicated passenger preferences. Every waiting party shows its size, destination and the company it is waiting for; introduce one rule at a time (E05, E08).
- **Where new things could run out:** the middle, between buying vans and sharing garages, and the four-minute festival. Added venue-to-venue group trips at 8:00 and a reversal of festival travel at 21:30. S01 and F07 check that these change decisions.
- **Promises that needed tests:** genre depth, story and music, and the two city changes now have E11 and E12. Every phrase of the chosen pitch is mapped in P01–P20.

## Phase 2 review

The following review was applied without changing pitch A.

| Finding | Change |
|---|---|
| A permanent network covering homes and busy venues could cut every fare to $2 at the festival. | Added this exact combination to F09 and saved tests. Festival wages are higher, and Sorel answers $2 with a warned $1 and more cars. The fixed network loses; cutting prices after building a rich adaptive company also loses a large share of its cash. |
| Fixed Sorel prices could reduce fares to a formula by group size. | Sorel now changes displayed prices by place over time and reacts to low fares; familiar drivers change what riders accept. |
| Decisions could run out after garages link; the festival reversal might need no change. | Added late shows at 12:00, 13:30, 17:00 and 18:00, and sent most groups leaving the festival at 22:00 to Station. |
| Drivers differed mainly by seat count. | Named drivers have favorite venues, four habits, individual familiarity and fatigue. |
| P19 used only a prepared bookmark. | P19 now also requires the market moment during normal full-evening play. |
| DESIGN.md contradicted itself. | Unified Night Market and Club positions, Sorel's warm-white and deep-blue colors, and street marks. Recent street marks settle to faint marks that remain in the ending. |
