import json, subprocess, pathlib, sys, types, concurrent.futures, os

ROOT=pathlib.Path(__file__).resolve().parent.parent

class Obj(dict):
    def __getattr__(self,k):
        try: return self[k]
        except KeyError: raise AttributeError(k)

def wrap(x):
    if isinstance(x,dict): return Obj({k:wrap(v) for k,v in x.items()})
    if isinstance(x,list): return [wrap(v) for v in x]
    return x

class Do:
    def __getattr__(self,name):
        def f(*args,**kw):
            return {"name":name,**kw}
        return f

def convert(a):
    n=a["name"]
    if n=="route":
        out={"type":"route","from":a["start"],"to":a["end"],"car":a.get("car",1)}
        if a.get("fare"): out["fare"]=a["fare"]
        return out
    if n=="team":
        cars=[int(x) for x in str(a["cars"]).split(",") if x]
        base={"car":cars[0],"cars":cars}
        order=a.get("order","route")
        if order=="park": return {"type":"park",**base}
        if order=="upgrade": return {"type":"upgrade",**base}
        if order=="follow": return {"type":"follow",**base,"allow":True}
        if order in ("festival","dark"): return {"type":"prepare",**base,"from":a["start"],"to":a["end"],"when":order}
        out={"type":"route",**base,"from":a["start"],"to":a["end"]}
        if a.get("fare"): out["fare"]=a["fare"]
        return out
    if n=="link": return {"type":"link","from":a["start"],"to":a["end"]}
    return {"type":n,**{k:v for k,v in a.items() if k!="name"}}

class Bridge:
    def __init__(self):
        self.p=subprocess.Popen(["node",str(ROOT/"tools"/"bridge.mjs")],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8",bufsize=1)
    def call(self,**m):
        self.p.stdin.write(json.dumps(m)+"\n"); self.p.stdin.flush()
        line=self.p.stdout.readline()
        d=json.loads(line)
        if "error" in d: raise RuntimeError(d["error"])
        return d

def load(name):
    rules=[]
    mod=types.ModuleType("taketurn_host")
    def rule(label,every=0,late=0,miss=0,first=False):
        def deco(fn):
            rules.append({"label":label,"fn":fn,"every":every,"late":late,"last":-999})
            return fn
        return deco
    mod.rule=rule;mod.do=Do()
    sys.modules["taketurn_host"]=mod
    path=ROOT/"taketurn"/(name+".py")
    env={"__name__":"__main__","__file__":str(path)}
    exec(compile(path.read_text(encoding="utf-8"),str(path),"exec"),env)
    return rules

def play(b,name,seed,level):
    rules=load(name)
   
    s=b.call(op="start",seed=seed,level=level)["s"]
    refused=[]
    actions=[]
    stalled=0
    while not s["over"] and s["time"]<1500:
        used=set()
        state=wrap(s)
        for r in rules:
            if s["time"]+1e-6 < r["last"]+max(r["every"],r["late"]): continue
            a=r["fn"](state)
            if a and a["name"] not in used:
                used.add(a["name"])
                r["last"]=s["time"]
                act=convert(a)
                d=b.call(op="act",a=act)
                if "refused" in d: refused.append(d["refused"])
                actions.append(act)
                s=d["s"]
                state=wrap(s)
        s=b.call(op="step",n=5)["s"]
        # Bao waits until a route is drawn; a player that never draws one has failed.
        if s.get("bao")==1:
            stalled+=1
            if stalled>=40:
                s=dict(s,over=True,won=False,killedBy="Bao and the market crew were left behind.")
        else:
            stalled=0
    return {"won":s["won"],"carried":s["carried"],"rival":s["rivalCarried"],"cash":s["cash"],"score":s["score"],"time":s["time"],"actions":actions,"refused":refused,"why":s["killedBy"]}


from collections import defaultdict
import argparse

def job(a):
    level,name,seeds=a
    b=Bridge()
    try:
        rs=[play(b,name,s,level) for s in seeds]
    finally:
        b.p.stdin.close()
        b.p.wait(timeout=10)
    return level,name,dict(wins=sum(r["won"] for r in rs),n=len(rs),
        carried=round(sum(r["carried"] for r in rs)/len(rs),1),
        cash=round(sum(r["cash"] for r in rs)/len(rs),1),
        refused=sum(len(r["refused"]) for r in rs),
        unknown=sum(1 for r in rs for x in r["refused"] if not x))

def read_json(p):
    try:return json.loads(p.read_text(encoding="utf-8-sig"))
    except (OSError,ValueError):return None

def recorded():
    groups=defaultdict(list)
    base=ROOT/".taketurn"
    for p in sorted((base/"attempts").glob("*.json")):
        if not p.stem.isdigit():continue
        d=read_json(p)
        if not d:continue
        key=(d.get("level"),pathlib.PurePath(d.get("scriptFile") or "?").name,"attempts")
        groups[key].append(dict(won=d.get("result")=="won",carried=(d.get("values") or {}).get("carried"),
            rules=list((d.get("acted") or {}).keys()),why=d.get("killedBy")))
    for p in sorted((base/"soaks").glob("*/runs.jsonl")):
        meta=read_json(p.parent/"soak.json") or {}
        key=(meta.get("level"),pathlib.PurePath(meta.get("script") or "?").name,"soak "+p.parent.name)
        for line in p.read_text(encoding="utf-8-sig").splitlines():
            try:d=json.loads(line)
            except ValueError:continue
            groups[key].append(dict(won=bool(d.get("won")),carried=None,rules=[],why=d.get("killedBy")))
    print("TakeTurn saved runs (all builds)")
    for key,rs in sorted(groups.items(),key=lambda x:(str(x[0][0]),x[0][1],x[0][2])):
        carried=[r["carried"] for r in rs if r["carried"] is not None]
        rules=sorted({x for r in rs for x in r["rules"]})
        losses=sorted({r["why"] for r in rs if r["why"]})
        print("  level",key[0],key[1],key[2],": won",str(sum(r["won"] for r in rs))+"/"+str(len(rs)),
              ("| average carried %.1f"%(sum(carried)/len(carried))) if carried else "",
              ("| rules: "+", ".join(rules)) if rules else "",
              ("| loss: "+losses[0]) if losses else "")

def score(r):return (r["wins"],r["carried"])

def fixed(level):
    if level in (90,92,93):return ["always-fare-2","always-fare-4","always-fare-6","always-venue-1","always-venue-2"]
    if level in (91,94,95):return ["always-taxi","always-van","always-save","buy-everything"]
    return ["always-fare-2","always-fare-4","always-fare-6","always-taxi","always-van"]

def main():
    ap=argparse.ArgumentParser(description="Measure fun from TakeTurn records and the game rules.")
    ap.add_argument("--full",action="store_true")
    ap.add_argument("--recorded",action="store_true")
    ap.add_argument("--seeds",type=int,default=8)
    ap.add_argument("--levels",default="96,97,90,92,93,91,94,95,98")
    ap.add_argument("--json",default="")
    args=ap.parse_args()
    recorded()
    if args.recorded:return 0
    levels=[int(x) for x in args.levels.split(",")]
    seeds=list(range(1,args.seeds+1))
    jobs=[(l,p,seeds) for l in levels for p in ["script","new","new-plus","lazy"]+fixed(l)]
    data=defaultdict(dict)
    with concurrent.futures.ProcessPoolExecutor(max_workers=max(1,min(8,os.cpu_count() or 2))) as ex:
        for l,p,r in ex.map(job,jobs):data[l][p]=r
    cmd=["node",str(ROOT/"tools"/"analysis.mjs"),"--levels="+",".join(map(str,levels))]
    if args.full:cmd.append("--full")
    proc=subprocess.run(cmd,cwd=ROOT,text=True,encoding="utf-8",capture_output=True)
    if proc.returncode:
        print(proc.stderr,file=sys.stderr);return 2
    an=json.loads(proc.stdout)
    verdict={}
    for l in levels:
        d=data[l];m=an["moments"][str(l)]
        good,new,plus,lazy=d["script"],d["new"],d["new-plus"],d["lazy"]
        print("\nLevel",l)
        for p,r in d.items():
            print("  %(name)s: won %(wins)d/%(n)d, carried %(carried)s, cash %(cash)s, refused %(refused)d"%dict(r,name=p))
        beats=sum(score(good)>score(d[p]) for p in fixed(l))
        s1=m["altered"]>m["paused"] and m["originalBetter"]>0 and m["alternateBetter"]>0 and beats>=len(fixed(l))-1
        s2=good["wins"]>new["wins"] and score(new)>score(lazy) and new["carried"]>=10 and score(plus)>score(new) and plus["wins"]>=new["wins"] and not good["unknown"]
        verdict[l]=bool(s1 and s2)
        print("  Sign 1", "PASS" if s1 else "FAIL", ": situational play beats",str(beats)+"/"+str(len(fixed(l))),
              "fixed players;",m["moments"],"moments; other choice changed",m["altered"],"endings; tiny pause",m["paused"],
              "; original better",m["originalBetter"],"; other better",m["alternateBetter"])
        print("  Sign 2","PASS" if s2 else "FAIL",": good",good["wins"],"new",new["wins"],"new plus",plus["wins"],"lazy",lazy["wins"])
        print("  Verdict:","accepted" if verdict[l] else "rejected")
    c=an["combined"]
    print("\nCombined level 98")
    print("  Sign 3: middling player won",c["middleWins"],"/",c["count"],"; ahead halfway and won",str(c["halfAheadWins"])+"/"+str(c["halfAhead"]),
          "; behind halfway and won",str(c["halfBehindWins"])+"/"+str(c["halfBehind"]),"; runs with reversals",c["reversals"],"; close finishes",c["close"])
    print("  Sign 4: longest stretch without a decision",c["longestGap"],"s; average decisions",c["averageDecisions"])
    print("  Sign 5:",c["distinctTapes"],"/",c["count"],"distinct sequences; recorded moves won",c["sameSeedWins"],"on original seeds and",c["otherSeedWins"],"on other seeds")
    f=c["bestFixed"]
    print("  Sign 6: best searched fixed pattern won",f["wins"],"/",c["count"],"(venue",f["venue"],", fare",f["fare"],")")
    if "full" in an:
        for mode in ("adaptive","early","middle"):
            rs=[r[mode] for r in an["full"]]
            print("  Sign 7:",mode,"won",sum(r["won"] for r in rs),"/",len(rs),
                  "; walked home: first third",sum(r["earlyMissed"] for r in rs),"last third",sum(r["lateMissed"] for r in rs))
        print("  Best moment in normal full evenings:",sum(r["adaptive"]["bestMoments"]>0 for r in an["full"]),"/",len(an["full"]))
        print("  Permanent network with festival fare cut: won",sum(r["network"]["won"] for r in an["full"]),"/",len(an["full"]))
    else:
        print("  Sign 7: use --full to run full evenings")
    controls=all(not verdict[l] for l in (96,97) if l in verdict)
    print("\nControls:", "rejected" if controls else "one control was accepted")
    if args.json:pathlib.Path(args.json).write_text(json.dumps(dict(players=data,analysis=an,verdicts=verdict),indent=2),encoding="utf-8")
    return 0 if controls else 1

if __name__=="__main__":
    sys.exit(main())
