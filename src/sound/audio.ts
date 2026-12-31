import * as Tone from "tone";

export type SoundKind = "move" | "buy" | "honk" | "win" | "lose" | "close" | "open" | "celebrate";
type Settings = { music: boolean; effects: boolean };
let settings: Settings = { music: true, effects: true };
try {
  const saved = JSON.parse(localStorage.getItem("wens-cabs-audio") ?? "null");
  if (saved && typeof saved.music === "boolean" && typeof saved.effects === "boolean") settings = saved;
} catch { /* Use defaults when storage is unavailable. */ }

let synth: Tone.PolySynth | null = null;
let music: Tone.PolySynth | null = null;
let bass: Tone.Synth | null = null;
let starting = false;
let lastSound = -1;
let timer: number | undefined;
let beat = 0;
let mood: "title" | "city" | "festival" = "title";
const recent = new Map<SoundKind, number>();

export function audioSettings(): Settings { return { ...settings }; }
export async function unlockAudio() {
  if (synth) {
    if (Tone.getContext().state !== "running") await Tone.start().catch(() => {});
    return;
  }
  if (starting) return;
  starting = true;
  try {
    await Tone.start();
    const limiter = new Tone.Limiter(-6).toDestination();
    const fx = new Tone.Gain(.8).connect(limiter);
    synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "triangle" }, envelope: { attack: .008, decay: .16, sustain: .04, release: .15 } }).connect(fx);
    synth.volume.value = -18;
    const delay = new Tone.FeedbackDelay(.24, .18).connect(limiter);
    delay.wet.value = .18;
    music = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: .015, decay: .35, sustain: .1, release: .4 } }).connect(delay);
    music.volume.value = -23;
    bass = new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: .01, decay: .3, sustain: .1, release: .2 } }).connect(limiter);
    bass.volume.value = -25;
    timer = window.setInterval(playBeat, 300);
  } catch {
    // The game remains playable when audio is unavailable.
  } finally { starting = false; }
}

// One original eight-bar tune, with a busier bass and extra melody at the festival.
const melody = [
  76, 0, 79, 81, 79, 0, 76, 74,
  72, 0, 74, 76, 79, 0, 0, 0,
  77, 0, 81, 84, 81, 0, 79, 77,
  76, 0, 74, 72, 74, 0, 0, 0,
  72, 0, 76, 79, 84, 0, 81, 79,
  77, 0, 76, 74, 72, 0, 0, 0,
  69, 0, 72, 74, 77, 0, 76, 74,
  71, 0, 74, 79, 76, 0, 72, 0,
];
const roots = [48, 45, 53, 48, 48, 53, 45, 43];
function playBeat() {
  if (!music || !bass || !settings.music || document.hidden) return;
  try {
    const i = beat++ % melody.length;
    const at = Tone.immediate() + .02;
    if (melody[i]) music.triggerAttackRelease(Tone.Frequency(melody[i], "midi").toFrequency(), .22, at, .7);
    if (i % 8 === 0 || (mood === "festival" && i % 4 === 0)) {
      bass.triggerAttackRelease(Tone.Frequency(roots[Math.floor(i / 8)], "midi").toFrequency(), .35, at, .7);
    }
    if (mood === "festival" && i % 8 === 4) {
      const chord = [0, 4, 7].map((n) => Tone.Frequency(roots[Math.floor(i / 8)] + 12 + n, "midi").toFrequency());
      music.triggerAttackRelease(chord, .18, at, .3);
    }
  } catch { /* Ignore audio scheduling errors. */ }
}
export function setMood(next: typeof mood, paused = false) {
  mood = next;
  if (paused !== isPaused && synth) {
    isPaused = paused;
    window.clearInterval(timer);
    timer = paused ? undefined : window.setInterval(playBeat, 300);
  }
}
let isPaused = false;

export function toggleAudio(kind: keyof Settings) {
  settings = { ...settings, [kind]: !settings[kind] };
  try { localStorage.setItem("wens-cabs-audio", JSON.stringify(settings)); } catch { /* Optional storage. */ }
  if (kind === "music" && !settings.music) {
    music?.releaseAll();
    bass?.triggerRelease();
  }
  syncButtons();
}
export function syncButtons() {
  document.querySelectorAll<HTMLElement>("[data-audio]").forEach((b) => {
    const k = b.dataset.audio as keyof Settings;
    b.textContent = (k === "music" ? "Music" : "Sound") + ": " + (settings[k] ? "on" : "off");
    b.setAttribute("aria-pressed", String(settings[k]));
  });
}

export function sound(kind: SoundKind) {
  if (!synth || !settings.effects) return;
  const now = Tone.immediate();
  const gap = kind === "honk" ? 1.2 : kind === "move" ? .12 : .25;
  if (now - (recent.get(kind) ?? -100) < gap) return;
  recent.set(kind, now);
  const notes: Record<SoundKind, string[]> = {
    move: ["C5"],
    buy: ["E5", "G5", "C6"],
    honk: ["A3", "A3"],
    win: ["C5", "E5", "G5", "C6", "G5", "C6"],
    lose: ["G4", "E4", "D4", "C4"],
    close: ["G4", "E4"],
    open: ["C5", "G5"],
    celebrate: ["A4", "C5", "E5", "A5"],
  };
  try {
    let at = Math.max(now, lastSound + .025);
    notes[kind].forEach((note, i) => {
      synth!.triggerAttackRelease(note, kind === "win" || kind === "lose" ? .22 : .12, at + i * (kind === "honk" ? .17 : .085), .8);
    });
    lastSound = at;
  } catch {
    // A sound error must not stop the game loop.
  }
}
