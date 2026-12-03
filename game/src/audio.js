// Synthesised WebAudio: engine hum that follows speed, skid hiss, boost whoosh,
// pickup chime, collision thud and countdown beeps. No audio files — everything
// is oscillators and filtered noise, started on the first user gesture.
export function makeAudio() {
  return {
    ctx: null, master: null, engineOsc: null, engineGain: null, skidGain: null,
    muted: false, started: false,
  };
}

/** Create the audio graph on first gesture; safe to call repeatedly. */
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    const engineFilter = audio.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    audio.engineOsc.connect(engineFilter);
    engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    // Skid: looped noise through a bandpass, gain driven by drifting.
    const noiseLen = audio.ctx.sampleRate * 1;
    const noiseBuf = audio.ctx.createBuffer(1, noiseLen, audio.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const skidFilter = audio.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    noise.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.master);
    noise.start();
    audio.started = true;
  } catch (e) {
    audio.started = false;
  }
}

/** Per-frame engine + skid levels from the player's speed and drift state. */
export function updateEngineSound(audio, speed, drifting, racing) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const norm = Math.min(1, Math.abs(speed) / 640);
  audio.engineOsc.frequency.setTargetAtTime(55 + norm * 190, t, 0.06);
  audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + norm * 0.09 : 0, t, 0.1);
  audio.skidGain.gain.setTargetAtTime(drifting && racing ? 0.12 : 0, t, 0.05);
}

/** Short blip: frequency ramp, used for beeps, chimes and thuds. */
export function blip(audio, freqA, freqB, dur, type, vol) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(vol || 0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function beepCountdown(audio, go) {
  blip(audio, go ? 880 : 440, go ? 1320 : 440, go ? 0.5 : 0.18, 'square', 0.22);
}
export function chimePickup(audio) { blip(audio, 660, 1320, 0.25, 'sine', 0.3); }
export function thudCollision(audio) { blip(audio, 160, 50, 0.22, 'triangle', 0.35); }
export function whooshBoost(audio) { blip(audio, 220, 980, 0.4, 'sawtooth', 0.2); }

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}
