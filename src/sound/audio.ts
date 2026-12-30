import * as Tone from "tone";

let synth: Tone.Synth | null = null;
let starting = false;
let lastSound = -1;
export async function unlockAudio() {
  if (synth || starting) return;
  starting = true;
  try {
    await Tone.start();
    synth = new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: 0.01, decay: 0.15, sustain: 0.05, release: 0.1 } }).toDestination();
    synth.volume.value = -18;
  } finally { starting = false; }
}
export function sound(kind: "move" | "honk" | "win") {
  if (!synth) return;
  // Several actions can sound in one frame; the synth needs increasing start times.
  const at = Math.max(Tone.immediate(), lastSound + 0.025);
  try {
    synth.triggerAttackRelease(kind === "win" ? "E5" : kind === "honk" ? "A3" : "C5", kind === "honk" ? "8n" : "16n", at);
    lastSound = at;
  } catch {
    // A sound error must not stop the game loop.
  }
}
