import type { SeniorityLevel, SpeechTelemetry } from "@/types/interview";

const FILLER_PHRASES = [
  "you know",
  "sort of",
  "kind of",
  "i mean",
  "to be honest",
  "so yeah",
  "basically",
  "actually",
  "literally",
  "um",
  "uh",
  "er",
  "ah",
  "like",
];

export interface RawSpeechCaptureStats {
  durationSeconds: number;
  pauseCount: number;
  avgPauseSeconds: number;
  longestPauseSeconds: number;
  energySamples: number[]; // 0..1 RMS samples captured during active speech
  isVoiceInput: boolean;
}

export function analyzeSpeechTelemetry(
  transcript: string,
  capture: RawSpeechCaptureStats
): SpeechTelemetry {
  const cleaned = transcript.trim();
  const words = cleaned.length > 0 ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  const durationSeconds = Math.max(1, Math.round(capture.durationSeconds));
  const minutes = durationSeconds / 60;
  const wordsPerMinute =
    wordCount > 0 ? Math.round(wordCount / Math.max(minutes, 0.08)) : 0;

  // Detect filler words/phrases
  const lower = cleaned.toLowerCase();
  const fillerMatches: string[] = [];
  let fillerCount = 0;

  for (const phrase of FILLER_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const hits = lower.match(regex);
    if (hits && hits.length > 0) {
      // Avoid flagging "like" when used as "such as / would like" by discounting slightly
      const adjustedHits =
        phrase === "like" ? Math.max(0, hits.length - 1) : hits.length;
      if (adjustedHits > 0) {
        fillerCount += adjustedHits;
        fillerMatches.push(`${phrase} (${adjustedHits})`);
      }
    }
  }

  // Classify speaking pace
  let speechPaceRating: SpeechTelemetry["speechPaceRating"] = "Optimal";
  if (wordsPerMinute === 0 || wordsPerMinute < 95) {
    speechPaceRating = "Too Slow";
  } else if (wordsPerMinute < 118) {
    speechPaceRating = "Measured";
  } else if (wordsPerMinute <= 165) {
    speechPaceRating = "Optimal";
  } else if (wordsPerMinute <= 190) {
    speechPaceRating = "Fast";
  } else {
    speechPaceRating = "Rushed";
  }

  // Vocal energy score from RMS samples (0..1)
  let vocalEnergyScore = 76;
  if (capture.isVoiceInput && capture.energySamples.length > 5) {
    const avg =
      capture.energySamples.reduce((a, b) => a + b, 0) /
      capture.energySamples.length;
    const variance =
      capture.energySamples.reduce((acc, v) => acc + (v - avg) ** 2, 0) /
      capture.energySamples.length;
    const stdDev = Math.sqrt(variance);

    // Reward steady audible volume (0.06..0.35) + natural dynamic range
    const audibility = Math.min(1, avg / 0.14);
    const expressiveness = Math.min(1, stdDev / 0.06);
    vocalEnergyScore = Math.round(
      Math.max(35, Math.min(98, 45 + audibility * 35 + expressiveness * 18))
    );
  } else if (!capture.isVoiceInput) {
    vocalEnergyScore = 70; // Neutral baseline when accessibility text fallback is used
  }

  // Clarity index penalizes excessive fillers, awkward long pauses, or rushed pacing
  const fillerRatio = wordCount > 0 ? fillerCount / wordCount : 0;
  const fillerPenalty = Math.min(30, fillerRatio * 260);
  const pausePenalty =
    capture.longestPauseSeconds > 4.5
      ? Math.min(18, (capture.longestPauseSeconds - 4) * 3.5)
      : 0;
  const pacePenalty =
    speechPaceRating === "Rushed"
      ? 14
      : speechPaceRating === "Too Slow"
        ? 10
        : speechPaceRating === "Fast"
          ? 5
          : 0;

  const clarityIndex = Math.round(
    Math.max(25, Math.min(98, 94 - fillerPenalty - pausePenalty - pacePenalty))
  );

  return {
    durationSeconds,
    wordCount,
    wordsPerMinute,
    fillerCount,
    fillerWordsFound: fillerMatches,
    pauseCount: capture.pauseCount,
    avgPauseSeconds: Number(capture.avgPauseSeconds.toFixed(1)),
    longestPauseSeconds: Number(capture.longestPauseSeconds.toFixed(1)),
    vocalEnergyScore,
    clarityIndex,
    speechPaceRating,
    isVoiceInput: capture.isVoiceInput,
  };
}

export function buildSpeechFeedbackNote(
  t: SpeechTelemetry,
  seniority?: SeniorityLevel
): string {
  const notes: string[] = [];

  if (!t.isVoiceInput) {
    notes.push(
      "Submitted via text fallback (enable microphone for live vocal pace & energy telemetry)."
    );
  } else {
    notes.push(
      `Pace ${t.wordsPerMinute} WPM (${t.speechPaceRating}) across ${t.durationSeconds}s.`
    );
  }

  if (t.fillerCount === 0) {
    notes.push("Clean delivery with zero detected filler words.");
  } else if (t.fillerCount <= 2) {
    notes.push(`Minor filler usage (${t.fillerWordsFound.join(", ")}).`);
  } else {
    notes.push(
      `High filler density (${t.fillerCount}x: ${t.fillerWordsFound.slice(0, 3).join(", ")}); pausing silently instead will sharpen authority.`
    );
  }

  if (t.longestPauseSeconds >= 4.5) {
    notes.push(
      `Detected a ${t.longestPauseSeconds}s hesitation pause—signposting structure upfront helps bridge thinking time.`
    );
  }

  if (t.wordCount < 35) {
    if (seniority === "Junior") {
      notes.push(
        "Response was quite brief; try walking through a concrete step-by-step example and how you handled edge cases."
      );
    } else if (seniority === "Mid-Level") {
      notes.push(
        "Response was quite brief; elaborate on the implementation details, trade-offs, and outcome."
      );
    } else {
      notes.push(
        "Response was quite brief; senior-level answers benefit from explicit architectural trade-offs and concrete outcomes."
      );
    }
  }

  return notes.join(" ");
}
