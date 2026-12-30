// TakeTurn endpoint helpers 1.0.0. What a game may use beside taketurn-endpoint.js: keys, a tape and a package. MIT license.
// Nothing here runs until your game calls it. More on each: https://taketurn.favur.dev/docs/game
//
//     const keys = holdKeys({ left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS" });
//     const tape = recordTape({ start: (seed) => newGame(seed), input: (name, ...args) => game[name](...args), step, state });
//
//     connectTakeTurn({ name: "My Game", letGo: keys.letGo, staysAwake: true, round: 2, state, actions: {
//       move: { about: "Walk. Holds until changed", args: { x: "number", z: "number" }, run: keys.move },
//       jump: { about: "Jump", run: () => keys.press("Space") },
//       block: { about: "Hold the shield up", args: { seconds: "number" }, run: (a) => keys.hold("KeyB", a.seconds) },
//     } });
//     // Or with the tape: state: tape.state, tools: tape.tools, run: (a) => tape.act("move", a.x, a.z).
//     // Then your loop calls tape.tick() where it called step(), and your own keys call tape.act() too.

const NUMBERS = {
  Backspace: 8, Tab: 9, Enter: 13, Shift: 16, Control: 17, Alt: 18, Escape: 27, " ": 32,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
};

/** What a real press of this key says, for games that read code, key or keyCode. "KeyA" is key "a" and number 65. */
function said(code) {
  const key = code === "Space" ? " " : code.replace(/^(Key|Digit)(?=.$)/, "").replace(/^(Shift|Control|Alt)(Left|Right)$/, "$1");
  const keyCode = NUMBERS[key] ?? (key.length === 1 ? key.charCodeAt(0) : 0);
  return { code, key: /^Key.$/.test(code) ? key.toLowerCase() : key, keyCode, which: keyCode, bubbles: true, cancelable: true };
}

/**
 * Presses the keys a player would press, by their code, such as "KeyA", "Space" or "ArrowLeft".
 * left, right, up and down are the keys for move(). target gets the events: the page, when you leave it out.
 */
export function holdKeys({ left, right, up, down, target = document.body ?? window } = {}) {
  const held = new Map(); // code: the timer that lets go. undefined for a key that move() holds

  const send = (type, code) => target.dispatchEvent(new KeyboardEvent(type, said(code)));
  const release = (code) => {
    if (!held.has(code)) return;
    clearTimeout(held.get(code));
    held.delete(code);
    send("keyup", code);
  };

  /** Hold a key for some seconds. Asked again while it is down, it is the same press. */
  const hold = (code, seconds) => {
    if (held.has(code)) return;
    held.set(code, setTimeout(release, seconds * 1000, code));
    send("keydown", code);
  };
  /** One tap. It lasts 0.1 s, so no frame misses it. */
  const press = (code) => hold(code, 0.1);

  /** Walk. x and z from -1 to 1. Holds until it changes, and 0 stops. A key has no half speed. */
  const move = ({ x = 0, z = 0 }) => {
    const most = Math.max(Math.abs(x), Math.abs(z)); // a small part of a slanted direction is no key
    const keys = [[left, -x], [right, x], [up, -z], [down, z]].filter(([code]) => code);
    const wanted = keys.filter(([, much]) => much > 0 && much >= most / 2).map(([code]) => code);
    for (const [code] of keys) if (!wanted.includes(code)) release(code);
    for (const code of wanted) {
      const pressed = held.has(code);
      clearTimeout(held.get(code));
      held.set(code, undefined);
      if (!pressed) send("keydown", code);
    }
  };

  const letGo = () => { for (const code of [...held.keys()]) release(code); };
  addEventListener("pagehide", letGo);
  return { press, hold, move, letGo };
}

/** A short code made from a value. Two runs that end the same have the same one. */
function hash(value) {
  let code = 0x811c9dc5;
  for (const letter of JSON.stringify(value)) code = Math.imul(code ^ letter.charCodeAt(0), 0x01000193);
  return (code >>> 0).toString(16).padStart(8, "0");
}

/**
 * Records a game with fixed steps: the seed, and every input with the step it landed on. Played again, it is the same run.
 * start(seed, level) begins a run, input(name, ...args) does one input, step() moves the game on by one step,
 * and state() is what you share: only values of the game, so no clock of the computer. The steps after over are not on the
 * tape. When the game has levels, say levels: true. Naming level in start does it too, but not with a default value.
 */
export function recordTape({ version = "0", stepsPerSecond = 60, start, input, step, state, levels = start.length > 1 }) {
  let run, tape, waiting, moved, ended, due, every;

  const reset = ({ seed = 1, level = 1 } = {}, playing = null) => {
    start(seed, level);
    run = { build: version, seed, level, steps: 0, stepsPerSecond, firstStepAt: null, inputs: [] };
    [tape, waiting, moved, ended, due] = [playing, [], "", null, 0];
    run.marks = playing?.marks ? [] : null;
    every = playing?.states || 0; // the tape is gone after until, and the states go on
    run.states = every ? [] : null;
  };

  const result = (now = state()) => ended ?? {
    done: Boolean(now.over),
    hash: hash(now),
    summary: { won: now.won ?? null, seconds: now.time ?? run.steps / stepsPerSecond, killedBy: now.killedBy ?? null },
    ...(run.marks && { marks: run.marks }), ...(run.states && { states: run.states }),
  };

  /** An action, from the host or from the player's own keys. It waits for the next step. */
  const act = (name, ...args) => {
    if (tape || ended) return;
    if (name === "move") {
      args = args.map((one) => Math.round(one * 1000) / 1000);
      if (args.join() === moved) return; // the same move again changes nothing
      moved = args.join();
    }
    waiting.push([run.steps, name, args]);
  };

  /** Call this once for every step of your game. It is the one place that calls step(). */
  const tick = () => {
    if (ended) return ended.over ? step() : undefined;
    if (tape && !tape.fast && tape.speed < 1) { // slower: some calls make no step
      due += tape.speed;
      if (due < 1) return;
      due -= 1;
    }
    run.firstStepAt ??= Date.now();
    const now = tape ? [] : waiting;
    while (tape?.inputs[run.inputs.length + now.length]?.[0] <= run.steps) now.push(tape.inputs[run.inputs.length + now.length]);
    waiting = [];
    run.inputs.push(...now);
    run.steps++; // first, so that a step that throws stays on the tape, and a replay breaks the same way
    try {
      for (const [, name, args] of now) {
        if (tape && name === "move") moved = args.join();
        input(name, ...args);
      }
      step();
    } catch (error) {
      let last = {};
      try { last = state(); } catch {}
      ended = { ...result(last), done: true };
      throw error;
    }
    const seen = state();
    run.marks?.push(hash(seen));
    if (run.states && run.steps % every === 0) run.states.push([run.steps, JSON.parse(JSON.stringify(seen))]);
    if (seen.over || run.steps === tape?.steps) ended = { ...result(seen), done: true, over: Boolean(seen.over) };
    else if (tape && run.steps === tape.until) tape = null; // from here on, live inputs again
  };

  const play = async (asked) => {
    reset(asked, asked);
    if (!asked.steps) ended = { ...result(), done: true };
    if (!asked.fast) return { started: true };
    for (let since = Date.now(); tape && !ended;) {
      try { tick(); } catch (error) { reportError(error); } // the page hears of it, as of any error in a step
      if (Date.now() - since < 20) continue;
      await new Promise((go) => setTimeout(go)); // the page breathes
      since = Date.now();
    }
    return told();
  };
  const told = () => {
    const { over, ...answer } = result();
    return answer;
  };
  const get = () => {
    const { marks, states, ...rest } = run;
    return rest;
  };

  const number = (value) => ({ type: "number", default: value }), no = { type: "boolean", default: false };
  const from = { seed: number(1), ...(levels && { level: number(1) }) };
  reset();
  return {
    act, tick, reset,
    /** Your state, and the two values that the host reads for a tape. */
    state: () => ({ ...state(), step: run.steps, control: tape ? "tape" : "script" }),
    /** Put these in the tools you give connectTakeTurn. */
    tools: {
      reset: { about: "Restart and go straight into play", args: from, run: (args) => reset(args) },
      get_tape: { about: "The inputs of this run", run: get },
      play_tape: {
        about: "Play a tape again",
        args: {
          seed: number(1), level: number(1), steps: "number", inputs: { type: "array" },
          fast: no, until: number(0), speed: number(1), marks: no, states: number(0),
        },
        run: play,
      },
      tape_result: { about: "How the run ended", run: told },
    },
  };
}

/**
 * Offers a package that fits taketurn-host to this game: connectTakeTurn({ ..., resources: gamePackage("./taketurn-package.zip") }).
 * from: its address beside your game, or its bytes. An address is loaded only when the host asks, so a player never loads it.
 * Make the file with: taketurn-host package build <folder>
 */
export function gamePackage(from) {
  let found;
  const load = async () => {
    if (from instanceof Uint8Array) return from;
    const answer = await fetch(from);
    if (!answer.ok) throw new Error(`no package at ${from}: ${answer.status}`);
    return new Uint8Array(await answer.arrayBuffer());
  };
  const bytes = () => (found ??= load().catch((error) => { found = null; throw error; }));
  const place = "taketurn://package/v1/";
  return [
    { uri: `${place}manifest`, name: "Package for taketurn-host", mimeType: "application/json", read: async () => {
      const data = await bytes(), hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
      return JSON.stringify({ size: data.length, sha256: Array.from(hash, (one) => one.toString(16).padStart(2, "0")).join("") });
    } },
    { uri: `${place}archive`, name: "The package, a ZIP in base64", mimeType: "text/plain", read: async () => {
      let text = "";
      for (const one of await bytes()) text += String.fromCharCode(one);
      return btoa(text);
    } },
  ];
}
