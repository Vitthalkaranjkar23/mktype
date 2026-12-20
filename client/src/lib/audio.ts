export type SoundProfile = "off" | "click" | "mechanical" | "soft" | "typewriter";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {
      // Ignore autoplay errors until user gesture
    });
  }
  return audioCtx;
}

/**
 * Plays a lightweight synthesized keypress sound via Web Audio API.
 * Uses zero external or copyrighted audio files.
 */
export function playKeySound(profile: SoundProfile, isError = false, volume = 0.4): void {
  if (profile === "off") return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gainLevel = Math.max(0.02, Math.min(1, volume)) * 0.25;

  if (isError) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    gain.gain.setValueAtTime(gainLevel * 0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
    return;
  }

  switch (profile) {
    case "click": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(920 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
      gain.gain.setValueAtTime(gainLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
      break;
    }
    case "mechanical": {
      // Short filtered noise burst + crisp body thump
      const bufferSize = Math.floor(ctx.sampleRate * 0.025);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2400 + Math.random() * 500, now);
      filter.Q.setValueAtTime(1.8, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(gainLevel * 1.15, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);

      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = "triangle";
      body.frequency.setValueAtTime(190 + Math.random() * 35, now);
      body.frequency.exponentialRampToValueAtTime(75, now + 0.045);
      bGain.gain.setValueAtTime(gainLevel * 0.7, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      body.connect(bGain);
      bGain.connect(ctx.destination);
      body.start(now);
      body.stop(now + 0.055);
      break;
    }
    case "soft": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(320 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.05);
      gain.gain.setValueAtTime(gainLevel * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
      break;
    }
    case "typewriter": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(680 + Math.random() * 120, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.032);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1900, now);
      gain.gain.setValueAtTime(gainLevel * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
      break;
    }
  }
}
