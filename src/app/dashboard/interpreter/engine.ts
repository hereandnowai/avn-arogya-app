// Live interpreting session: microphone in, Gemini Live in the middle, speaker out.
// Kept outside React; the screen subscribes to it with useSyncExternalStore.

import {
  EndSensitivity,
  GoogleGenAI,
  Modality,
  StartSensitivity,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import { dominantScript, interpreterInstructions, type InterpreterLanguage } from "@/lib/interpreter";

export type Role = "patient" | "therapist" | "unknown";
export type StatusKind = "connecting" | "listening" | "speaking" | "paused" | "error";

export type Exchange = {
  kind: "exchange";
  id: number;
  role: Role;
  original: string;
  translation: string;
  typed: boolean;
  done: boolean;
};
export type Note = { kind: "note"; id: number; text: string; error: boolean };
export type LogItem = Exchange | Note;

// What people see when something goes wrong. Never name the services or technology behind the app.
export const INTERPRETER_ERRORS = {
  busy: "The interpreter is busy right now. Please wait a minute and try again.",
  unavailable: "The interpreter is not available right now. Please try again in a few minutes.",
  limit: "Too many sessions were started from this network. Please wait a minute and try again.",
  signedOut: "Your session has ended. Please sign in again.",
  offline: "Could not connect. Please check the internet connection and try again.",
  mic: "The microphone could not be turned on. Please allow microphone access in your browser, then try again.",
  dropped: "The connection was lost. Press End, then start again.",
} as const;

/** An error whose message is already safe to show. */
class InterpreterError extends Error {}

/** A message safe to show for any error. Technical details go to the console only. */
function friendlyError(err: unknown): string {
  if (err instanceof InterpreterError) return err.message;
  console.warn("Interpreter error", err);
  return looksBusy(err instanceof Error ? err.message : String(err)) ? INTERPRETER_ERRORS.busy : INTERPRETER_ERRORS.unavailable;
}

function looksBusy(text: string) {
  return /quota|exhaust|rate.?limit|too many|overload|busy|unavailable|\b(429|503)\b/i.test(text);
}

export type Snapshot = {
  status: StatusKind;
  paused: boolean;
  items: LogItem[];
};

// ---------- audio helpers ----------

function bytesToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToInt16(b64: string) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
}

/** Plays Gemini's 24 kHz PCM chunks back to back. */
class Player {
  readonly ctx = new AudioContext({ sampleRate: 24000 });
  private nextTime = 0;
  private sources = new Set<AudioBufferSourceNode>();

  play(b64: string) {
    const pcm = base64ToInt16(b64);
    if (!pcm.length) return;
    const buffer = this.ctx.createBuffer(1, pcm.length, 24000);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.ctx.destination);
    this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + 0.05);
    src.start(this.nextTime);
    this.nextTime += buffer.duration;
    this.sources.add(src);
    src.onended = () => this.sources.delete(src);
  }

  stop() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {}
    }
    this.sources.clear();
    this.nextTime = 0;
  }

  /** True while a translation plays, plus a short tail so the mic doesn't catch the end of it. */
  get busy() {
    return this.ctx.currentTime < this.nextTime + 0.35;
  }

  close() {
    this.stop();
    void this.ctx.close();
  }
}

/** Captures the mic and posts 16 kHz PCM chunks (see public/interpreter-worklet.js). */
class Mic {
  readonly ctx = new AudioContext();
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private levelData = new Uint8Array(512);

  async start(onChunk: (pcm: ArrayBuffer) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    await this.ctx.audioWorklet.addModule("/interpreter-worklet.js");
    const source = this.ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(this.ctx, "mic-processor");
    node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => onChunk(e.data);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    source.connect(node);
    source.connect(this.analyser);
  }

  level() {
    if (!this.analyser) return 0;
    this.analyser.getByteTimeDomainData(this.levelData);
    let sum = 0;
    for (const v of this.levelData) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.levelData.length) * 4);
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.analyser = null;
    void this.ctx.close();
  }
}

// ---------- the session ----------

type Current = { id: number; original: string; translation: string; langCode: string | null; typed: boolean };

export class InterpreterEngine {
  private snapshot: Snapshot = { status: "connecting", paused: false, items: [] };
  private listeners = new Set<() => void>();
  private player: Player;
  private mic: Mic;
  private session: Session | null = null;
  private gen = 0; // bumps on every connection so callbacks from old ones are ignored
  private ready = false;
  private ended = false;
  private resumeHandle: string | null = null;
  private reconnects = 0;
  private current: Current | null = null;
  private nextId = 1;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    readonly patient: InterpreterLanguage,
    readonly therapist: InterpreterLanguage,
  ) {
    // Created synchronously inside the Start click, which phones and tablets require for audio.
    this.player = new Player();
    this.mic = new Mic();
  }

  // --- store API for React ---
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snapshot;
  private update(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  level() {
    return this.snapshot.paused || this.player.busy ? 0 : this.mic.level();
  }

  /** Throws if the mic or the first connection fails. */
  async start() {
    void this.player.ctx.resume();
    void this.mic.ctx.resume();
    try {
      await this.mic.start((pcm) => this.onMicChunk(pcm));
    } catch (err) {
      console.warn("Microphone error", err);
      throw new InterpreterError(INTERPRETER_ERRORS.mic);
    }
    this.note(
      `Patient speaks ${this.patient.name}. Therapist speaks ${this.therapist.name}. Speak one at a time and wait for the translation to finish.`,
    );
    try {
      await this.connect();
    } catch (err) {
      throw new InterpreterError(friendlyError(err));
    }
    // Status follows playback: "speaking" while the translation plays, else "listening".
    this.timer = setInterval(() => {
      if (!this.ready || this.ended) return;
      const status: StatusKind = this.snapshot.paused ? "paused" : this.player.busy ? "speaking" : "listening";
      if (status !== this.snapshot.status) this.update({ status });
    }, 150);
  }

  setPaused(paused: boolean) {
    this.update({ paused, status: this.ready ? (paused ? "paused" : "listening") : this.snapshot.status });
  }

  sendText(text: string) {
    if (!this.session || !this.ready) return;
    const cur = this.currentExchange();
    cur.original = text;
    cur.typed = true;
    this.render(false);
    this.session.sendRealtimeInput({ text });
  }

  stop() {
    this.ended = true;
    this.gen++;
    if (this.timer) clearInterval(this.timer);
    try {
      this.session?.close();
    } catch {}
    this.session = null;
    this.mic.stop();
    this.player.close();
  }

  // --- connection ---

  private async connect() {
    const myGen = ++this.gen;
    this.ready = false;

    const res = await fetch("/api/interpreter/token", { method: "POST" }).catch(() => {
      throw new InterpreterError(INTERPRETER_ERRORS.offline);
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string; model?: string; voice?: string; error?: string };
    if (!res.ok || !body.token || !body.model) {
      // The server sends a short code ("busy", "unavailable", ...), never text to show as is.
      const e = INTERPRETER_ERRORS;
      throw new InterpreterError(
        res.status === 401 ? e.signedOut : res.status === 429 ? e.limit : body.error === "busy" ? e.busy : e.unavailable,
      );
    }

    const ai = new GoogleGenAI({ apiKey: body.token });
    const session = await ai.live.connect({
      model: body.model,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: interpreterInstructions(this.patient, this.therapist),
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: body.voice } } },
        // Hint both languages so speech-to-text writes e.g. Tamil in Tamil script, not English letters.
        inputAudioTranscription: { languageCodes: this.transcriptionHints() },
        outputAudioTranscription: {},
        // Therapy sessions run long: keep the context small and allow reconnecting.
        contextWindowCompression: { slidingWindow: {} },
        sessionResumption: this.resumeHandle ? { handle: this.resumeHandle } : {},
        realtimeInputConfig: {
          automaticActivityDetection: {
            startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_LOW,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
            silenceDurationMs: 1200, // let people pause mid-sentence without splitting it in two
            prefixPaddingMs: 200,
          },
        },
      },
      callbacks: {
        onmessage: (msg) => myGen === this.gen && this.onMessage(msg),
        onerror: (e) => myGen === this.gen && console.warn("Interpreter connection error", e),
        onclose: (e) => myGen === this.gen && this.onClose(e),
      },
    });

    if (myGen !== this.gen) {
      session.close();
      return;
    }
    this.session = session;
    this.ready = true;
    this.update({ status: this.snapshot.paused ? "paused" : "listening" });
  }

  private onMessage(msg: LiveServerMessage) {
    if (msg.setupComplete) this.reconnects = 0;

    const resumption = msg.sessionResumptionUpdate;
    if (resumption?.resumable && resumption.newHandle) this.resumeHandle = resumption.newHandle;

    if (msg.goAway) {
      // The server closes connections after a while; move to a fresh one with the same context.
      void this.reconnect();
      return;
    }

    const sc = msg.serverContent;
    if (!sc) return;

    if (sc.interrupted) this.player.stop();

    if (sc.inputTranscription?.text) {
      const cur = this.currentExchange();
      cur.original += sc.inputTranscription.text;
      if (sc.inputTranscription.languageCode) cur.langCode = sc.inputTranscription.languageCode;
      this.render(false);
    }

    if (sc.outputTranscription?.text) {
      this.currentExchange().translation += sc.outputTranscription.text;
      this.render(false);
    }

    for (const part of sc.modelTurn?.parts ?? []) {
      if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/")) {
        this.player.play(part.inlineData.data);
      }
    }

    if (sc.turnComplete && this.current) {
      this.render(true);
      this.current = null;
    }
  }

  private onClose(e: CloseEvent) {
    this.ready = false;
    this.session = null;
    if (this.ended) return;
    if (this.resumeHandle && this.reconnects < 5) {
      void this.reconnect();
      return;
    }
    if (e?.reason) console.warn("Interpreter connection closed", e.code, e.reason);
    this.update({ status: "error" });
    this.note(looksBusy(e?.reason ?? "") ? `${INTERPRETER_ERRORS.busy} Press End, then start again.` : INTERPRETER_ERRORS.dropped, true);
  }

  private async reconnect(): Promise<void> {
    if (this.ended) return;
    this.reconnects++;
    this.update({ status: "connecting" });
    const old = this.session;
    this.session = null;
    this.ready = false;
    this.gen++; // ignore the old connection's close event
    try {
      old?.close();
    } catch {}
    await new Promise((r) => setTimeout(r, Math.min(4000, 400 * this.reconnects)));
    try {
      await this.connect();
    } catch (err) {
      if (this.reconnects < 5) return this.reconnect();
      this.update({ status: "error" });
      this.note(`${friendlyError(err)} Press End, then start again.`, true);
    }
  }

  private onMicChunk(pcm: ArrayBuffer) {
    if (!this.session || !this.ready || this.snapshot.paused) return;
    // Half-duplex: the mic is ignored while the translation plays, so the
    // interpreter doesn't hear and re-translate its own voice.
    if (this.player.busy) return;
    try {
      this.session.sendRealtimeInput({ audio: { data: bytesToBase64(pcm), mimeType: "audio/pcm;rate=16000" } });
    } catch (err) {
      console.warn("Interpreter send failed", err);
    }
  }

  // --- transcript ---

  private currentExchange(): Current {
    this.current ??= { id: this.nextId++, original: "", translation: "", langCode: null, typed: false };
    return this.current;
  }

  private render(done: boolean) {
    const cur = this.current;
    if (!cur) return;
    const item: Exchange = {
      kind: "exchange",
      id: cur.id,
      role: this.roleFor(cur),
      original: cur.original.trim(),
      translation: cur.translation.trim(),
      typed: cur.typed,
      done,
    };
    const items = this.snapshot.items;
    const i = items.findIndex((x) => x.kind === "exchange" && x.id === cur.id);
    this.update({ items: i === -1 ? [...items, item] : items.with(i, item) });
  }

  private note(text: string, error = false) {
    this.update({ items: [...this.snapshot.items, { kind: "note", id: this.nextId++, text, error }] });
  }

  private transcriptionHints(): string[] {
    const codes = [this.patient.locale, this.therapist.locale].filter((c): c is string => Boolean(c));
    return [...new Set(codes)];
  }

  /**
   * Who spoke. The translation is the best signal: Gemini understood the audio well enough to translate
   * it, and the translation is in the listener's language. The speech-to-text of the original is weaker:
   * it often writes spoken Tamil, Hindi etc. in English letters ("apre oru 2 nimisham kudunga"), which
   * looks like English. So: translation's script, then the original's script, then the language code.
   */
  private roleFor(cur: Current): Role {
    const { patient, therapist } = this;
    const fromScript = (text: string): Role | null => {
      const s = text && dominantScript(text);
      if (!s || patient.script === therapist.script) return null;
      if (s === patient.script) return "patient";
      if (s === therapist.script) return "therapist";
      return null;
    };
    const heard = fromScript(cur.translation); // whose language the translation is in
    const spoke = fromScript(cur.original);
    // Same non-English script on both sides means Gemini replied to the speaker (e.g. "please repeat")
    // rather than translating. English letters on both sides is usually romanized speech, so it is skipped.
    if (heard && heard === spoke && dominantScript(cur.original) !== "latin") return spoke;
    if (heard) return heard === "patient" ? "therapist" : "patient";
    if (spoke) return spoke;
    if (cur.langCode) {
      const base = cur.langCode.toLowerCase().split(/[-_]/)[0];
      if (base === patient.code) return "patient";
      if (base === therapist.code) return "therapist";
    }
    return "unknown";
  }
}
