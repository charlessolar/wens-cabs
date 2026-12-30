# Offline comparison of TakeTurn player scripts. Usage: python tools/compare_players.py 1,2,3 0 script,screen
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "taketurn"))
import fun

if __name__ == "__main__":
    seeds = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else "1,2,3").split(",")]
    level = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    names = (sys.argv[3] if len(sys.argv) > 3 else "script,person,screen,new,new-plus,lazy,buy-everything").split(",")
    b = fun.Bridge()
    try:
        for name in names:
            out = []
            for seed in seeds:
                r = fun.play(b, name, seed, level)
                out.append(dict(seed=seed, won=r["won"], carried=r["carried"], cash=r["cash"], actions=len(r["actions"]),
                    routes=sum(a["type"] == "route" for a in r["actions"]),
                    teams=sum(a["type"] == "route" and len(a.get("cars", [])) > 1 for a in r["actions"]),
                    investments=sum(a["type"] == "invest" for a in r["actions"]),
                    refused=len(r["refused"]), why=r["why"]))
            print(name, str(sum(x["won"] for x in out)) + "/" + str(len(out)), json.dumps(out, ensure_ascii=False), flush=True)
    finally:
        b.p.stdin.close()
        b.p.wait(timeout=10)
