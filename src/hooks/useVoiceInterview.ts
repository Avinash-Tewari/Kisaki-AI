"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveAudioBands } from "@/components/webgl/AcousticWebGLScene";
import { analyzeSpeechTelemetry } from "@/lib/speech-metrics";
import type { SpeechTelemetry } from "@/types/interview";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const emptySubscribe = () => () => {};

export function useVoiceInterview(
  audioBandsRef: React.MutableRefObject<LiveAudioBands>
) {
  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    () => getSpeechRecognitionCtor() !== null,
    () => true
  );
  const [isListening, setIsListening] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [ttsMuted, setTtsMuted] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[]>(
    () => new Array(28).fill(0.08)
  );

  // Refs for stable access inside callbacks/timers
  const listeningIntentRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafAudioRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);

  // Pause & energy telemetry trackers
  const energySamplesRef = useRef<number[]>([]);
  const pauseCountRef = useRef<number>(0);
  const pauseDurationsRef = useRef<number[]>([]);
  const silentSinceRef = useRef<number | null>(null);
  const hasSpokenOnceRef = useRef<boolean>(false);

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsAiSpeaking(false);
  }, []);

  const speakQuestion = useCallback(
    (text: string) => {
      if (ttsMuted || typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            /natural|neural|google|samantha|daniel|aria/i.test(v.name)
        ) || voices.find((v) => v.lang.startsWith("en"));

      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onstart = () => setIsAiSpeaking(true);
      utterance.onend = () => setIsAiSpeaking(false);
      utterance.onerror = () => setIsAiSpeaking(false);

      setIsAiSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [ttsMuted]
  );

  const cleanupAudioPipeline = useCallback(() => {
    if (rafAudioRef.current) {
      cancelAnimationFrame(rafAudioRef.current);
      rafAudioRef.current = 0;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    audioBandsRef.current = { level: 0, bass: 0, treble: 0 };
    setWaveformBars(new Array(28).fill(0.08));
  }, [audioBandsRef]);

  const stopListening = useCallback(() => {
    listeningIntentRef.current = false;
    setIsListening(false);
    setInterimTranscript("");

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }

    // Close out any active silence segment
    if (silentSinceRef.current !== null && hasSpokenOnceRef.current) {
      const pauseSec = (performance.now() - silentSinceRef.current) / 1000;
      if (pauseSec >= 1.1) {
        pauseCountRef.current += 1;
        pauseDurationsRef.current.push(pauseSec);
      }
      silentSinceRef.current = null;
    }

    cleanupAudioPipeline();
  }, [cleanupAudioPipeline]);

  const startListening = useCallback(async () => {
    setMicError(null);
    stopTts();

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setMicError(
        "Live browser Speech Recognition is unavailable in this browser (try Chrome or Edge), or use the Transcript Input fallback below."
      );
      return;
    }

    // Reset session telemetry for this question
    energySamplesRef.current = [];
    pauseCountRef.current = 0;
    pauseDurationsRef.current = [];
    silentSinceRef.current = null;
    hasSpokenOnceRef.current = false;
    setElapsedSeconds(0);
    startedAtRef.current = performance.now();
    listeningIntentRef.current = true;

    // 1. Initialize Web Audio AnalyserNode for WebGL + Speech Energy
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyserRef.current = analyser;

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const timeData = new Uint8Array(analyser.fftSize);
      let uiTick = 0;

      const sampleAudio = () => {
        if (!listeningIntentRef.current || !analyserRef.current) return;
        rafAudioRef.current = requestAnimationFrame(sampleAudio);

        analyserRef.current.getByteFrequencyData(freqData);
        analyserRef.current.getByteTimeDomainData(timeData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const centered = (timeData[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const normalizedLevel = Math.min(1, rms * 4.5);

        let bassSum = 0;
        for (let i = 0; i < 8; i++) bassSum += freqData[i];
        const bass = Math.min(1, bassSum / (8 * 220));

        let trebleSum = 0;
        for (let i = 16; i < Math.min(44, freqData.length); i++) {
          trebleSum += freqData[i];
        }
        const treble = Math.min(1, trebleSum / (28 * 180));

        audioBandsRef.current = {
          level: normalizedLevel,
          bass,
          treble,
        };

        // Track speech pauses & energy samples
        const now = performance.now();
        if (normalizedLevel > 0.08) {
          hasSpokenOnceRef.current = true;
          energySamplesRef.current.push(normalizedLevel);
          if (silentSinceRef.current !== null) {
            const pauseSec = (now - silentSinceRef.current) / 1000;
            if (pauseSec >= 1.15) {
              pauseCountRef.current += 1;
              pauseDurationsRef.current.push(pauseSec);
            }
            silentSinceRef.current = null;
          }
        } else if (hasSpokenOnceRef.current && silentSinceRef.current === null) {
          silentSinceRef.current = now;
        }

        // Throttle React waveform bar updates to ~15fps to avoid unnecessary re-renders
        uiTick++;
        if (uiTick % 4 === 0) {
          const bars: number[] = [];
          const step = Math.max(1, Math.floor(freqData.length / 28));
          for (let b = 0; b < 28; b++) {
            const val = freqData[Math.min(freqData.length - 1, b * step)] / 255;
            bars.push(Math.max(0.08, Math.min(1, val * 1.25)));
          }
          setWaveformBars(bars);
        }
      };

      sampleAudio();
    } catch {
      setMicError(
        "Microphone access was denied or unavailable. Please allow mic permissions to record speech, or use the Transcript Fallback."
      );
      listeningIntentRef.current = false;
      cleanupAudioPipeline();
      return;
    }

    // 2. Start elapsed timer
    timerRef.current = setInterval(() => {
      setElapsedSeconds(
        Math.floor((performance.now() - startedAtRef.current) / 1000)
      );
    }, 250);

    // 3. Start Web Speech Recognition
    const startRecognitionInstance = () => {
      if (!listeningIntentRef.current) return;
      const rec = new SpeechCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        let newFinals = "";
        let newInterim = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) {
            newFinals += text + " ";
          } else {
            newInterim += text;
          }
        }

        if (newFinals.trim()) {
          setFinalTranscript((prev) =>
            prev ? `${prev.trim()} ${newFinals.trim()}` : newFinals.trim()
          );
        }
        setInterimTranscript(newInterim);
      };

      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setMicError(
            "Speech recognition permission blocked. Check browser microphone settings."
          );
          stopListening();
        }
      };

      rec.onend = () => {
        // Chrome automatically ends SpeechRecognition after ~60s or long silence; seamlessly restart while user hasn't stopped
        if (listeningIntentRef.current) {
          try {
            startRecognitionInstance();
          } catch {
            // ignore restart race
          }
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        // ignore if already started
      }
    };

    startRecognitionInstance();
    setIsListening(true);
  }, [audioBandsRef, cleanupAudioPipeline, stopListening, stopTts]);

  const resetTranscript = useCallback(() => {
    setFinalTranscript("");
    setInterimTranscript("");
    setElapsedSeconds(0);
    energySamplesRef.current = [];
    pauseCountRef.current = 0;
    pauseDurationsRef.current = [];
    silentSinceRef.current = null;
    hasSpokenOnceRef.current = false;
  }, []);

  const buildCurrentTelemetry = useCallback(
    (transcriptOverride: string, isVoiceInput: boolean): SpeechTelemetry => {
      const durationSeconds = Math.max(
        elapsedSeconds,
        startedAtRef.current > 0
          ? Math.round((performance.now() - startedAtRef.current) / 1000)
          : Math.round((transcriptOverride.split(/\s+/).length / 135) * 60)
      );

      const pauses = pauseDurationsRef.current;
      const pauseCount = pauseCountRef.current;
      const avgPauseSeconds =
        pauses.length > 0
          ? pauses.reduce((a, b) => a + b, 0) / pauses.length
          : 0;
      const longestPauseSeconds =
        pauses.length > 0 ? Math.max(...pauses) : 0;

      return analyzeSpeechTelemetry(transcriptOverride, {
        durationSeconds: Math.max(2, durationSeconds),
        pauseCount,
        avgPauseSeconds,
        longestPauseSeconds,
        energySamples: energySamplesRef.current,
        isVoiceInput,
      });
    },
    [elapsedSeconds]
  );

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      listeningIntentRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopTts();
      cleanupAudioPipeline();
    };
  }, [cleanupAudioPipeline, stopTts]);

  return {
    speechSupported,
    isListening,
    isAiSpeaking,
    ttsMuted,
    setTtsMuted,
    micError,
    finalTranscript,
    setFinalTranscript,
    interimTranscript,
    elapsedSeconds,
    waveformBars,
    startListening,
    stopListening,
    speakQuestion,
    stopTts,
    resetTranscript,
    buildCurrentTelemetry,
  };
}
