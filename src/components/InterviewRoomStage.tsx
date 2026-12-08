"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CornerDownRight,
  Keyboard,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import {
  MAX_INTERVIEW_QUESTIONS,
  type AcousticOrbState,
  type InterviewQuestion,
  type InterviewTurn,
  type ResumeProfile,
} from "@/types/interview";

interface InterviewRoomStageProps {
  profile: ResumeProfile;
  currentQuestion: InterviewQuestion;
  completedTurns: InterviewTurn[];
  orbState: AcousticOrbState;
  isSubmitting: boolean;
  submitError: string | null;
  speechSupported: boolean;
  isListening: boolean;
  isAiSpeaking: boolean;
  micError: string | null;
  finalTranscript: string;
  interimTranscript: string;
  elapsedSeconds: number;
  waveformBars: number[];
  onSetFinalTranscript: (val: string) => void;
  onStartListening: () => Promise<void>;
  onStopListening: () => void;
  onReplayQuestion: () => void;
  onSubmitAnswer: (spokenText: string, isVoiceInput: boolean) => Promise<void>;
}

const ORB_STATUS_LABELS: Record<AcousticOrbState, string> = {
  idle: "POINT BUST READY // PRESS SPEAK",
  ai_speaking: "AI SPEAKING // LILAC WAVE ACTIVE",
  listening: "LISTENING // LIME VOCAL RESONANCE",
  analyzing: "EVALUATING SPEECH & DEPTH...",
  completed: "SESSION COMPLETE",
};

export function InterviewRoomStage({
  profile,
  currentQuestion,
  completedTurns,
  orbState,
  isSubmitting,
  submitError,
  speechSupported,
  isListening,
  isAiSpeaking,
  micError,
  finalTranscript,
  interimTranscript,
  elapsedSeconds,
  waveformBars,
  onSetFinalTranscript,
  onStartListening,
  onStopListening,
  onReplayQuestion,
  onSubmitAnswer,
}: InterviewRoomStageProps) {
  const [fallbackMode, setFallbackMode] = useState(false);

  const combinedTranscript = useMemo(() => {
    const f = finalTranscript.trim();
    const i = interimTranscript.trim();
    if (f && i) return `${f} ${i}`;
    return f || i;
  }, [finalTranscript, interimTranscript]);

  const liveWordCount = useMemo(() => {
    return combinedTranscript ? combinedTranscript.split(/\s+/).length : 0;
  }, [combinedTranscript]);

  const liveWpm = useMemo(() => {
    if (elapsedSeconds < 2 || liveWordCount === 0) return 0;
    return Math.round((liveWordCount / elapsedSeconds) * 60);
  }, [elapsedSeconds, liveWordCount]);

  const lastTurn =
    completedTurns.length > 0
      ? completedTurns[completedTurns.length - 1]
      : null;

  const handleFinishAndSubmit = async () => {
    if (isListening) {
      onStopListening();
    }
    const textToSubmit = combinedTranscript.trim();
    if (!textToSubmit || isSubmitting) return;
    await onSubmitAnswer(
      textToSubmit,
      !fallbackMode && speechSupported && !micError
    );
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 lg:py-6">
      {/* Top 10-Question Budget Progress Rail */}
      <section
        aria-label="10-Question Interview Budget"
        className="rounded-3xl border border-white/12 bg-[#0a0c10]/75 px-4 py-3.5 backdrop-blur-2xl"
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-zinc-300">
            <span className="font-pixel text-sm font-bold text-white">
              {profile.candidateName.toUpperCase()}
            </span>
            <span className="text-zinc-600">{"//"}</span>
            <span className="font-mono-tabular text-[11px] text-[#c8ff3d]">
              {profile.headlineRole}
            </span>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#c4b5fd]">
            FOLLOW-UPS COUNT INSIDE THE {MAX_INTERVIEW_QUESTIONS}-QUESTION CAP
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {Array.from({ length: MAX_INTERVIEW_QUESTIONS }, (_, i) => {
            const slotNum = i + 1;
            const doneTurn = completedTurns.find(
              (t) => t.question.index === slotNum
            );
            const isCurrent = currentQuestion.index === slotNum;
            const kind =
              doneTurn?.question.kind ??
              (isCurrent ? currentQuestion.kind : null);
            const parentIdx =
              doneTurn?.question.parentIndex ??
              (isCurrent ? currentQuestion.parentIndex : undefined);

            return (
              <div
                key={slotNum}
                className={`flex flex-col justify-between rounded-xl border px-2 py-1.5 transition ${
                  isCurrent
                    ? kind === "FOLLOW_UP"
                      ? "border-[#c4b5fd]/80 bg-[#c4b5fd]/20 shadow-[0_0_20px_rgba(196,181,253,0.28)]"
                      : "border-[#c8ff3d]/80 bg-[#c8ff3d]/15 shadow-[0_0_20px_rgba(200,255,61,0.25)]"
                    : doneTurn
                      ? doneTurn.question.kind === "FOLLOW_UP"
                        ? "border-[#c4b5fd]/35 bg-[#c4b5fd]/10"
                        : "border-[#c8ff3d]/30 bg-[#c8ff3d]/5"
                      : "border-white/10 bg-[#060709]/50 opacity-50"
                }`}
              >
                <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                  <span
                    className={
                      isCurrent
                        ? "font-bold text-white"
                        : doneTurn
                          ? "text-zinc-200"
                          : "text-zinc-500"
                    }
                  >
                    {String(slotNum).padStart(2, "0")}
                  </span>
                  {doneTurn ? (
                    <span className="text-[10px] font-bold text-[#c8ff3d]">
                      {doneTurn.evaluation.overallScore}
                    </span>
                  ) : isCurrent ? (
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-[#c8ff3d] animate-pulse" />
                  ) : null}
                </div>
                <div className="mt-0.5 truncate font-mono-tabular text-[9px] uppercase tracking-wider text-zinc-400">
                  {kind === "FOLLOW_UP"
                    ? `↳ Q${parentIdx ?? slotNum - 1}`
                    : kind === "CORE"
                      ? "CORE"
                      : "LOCKED"}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Split Stage leaving central viewport clear for the Sculpted 3D Point Bust */}
      <div className="grid flex-1 items-end gap-5 lg:grid-cols-12">
        {/* Left: Point-Bust Readout + Question Card */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="flex min-h-[195px] flex-col items-center justify-end pb-2 sm:min-h-[245px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#060709]/80 px-4 py-1.5 font-mono-tabular text-[11px] font-medium text-zinc-200 backdrop-blur-xl">
              <span
                className={`h-2 w-2 rounded-[2px] ${
                  orbState === "listening"
                    ? "bg-[#c8ff3d] animate-pulse"
                    : orbState === "ai_speaking"
                      ? "bg-[#c4b5fd] animate-pulse"
                      : orbState === "analyzing"
                        ? "bg-amber-300 animate-pulse"
                        : "bg-zinc-400"
                }`}
              />
              <span>{ORB_STATUS_LABELS[orbState]}</span>
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-5 shadow-2xl backdrop-blur-2xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-pixel text-xs font-bold text-white">
                  Q{String(currentQuestion.index).padStart(2, "0")} /{" "}
                  {MAX_INTERVIEW_QUESTIONS}
                </span>

                {currentQuestion.kind === "FOLLOW_UP" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#c4b5fd]/45 bg-[#c4b5fd]/15 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#c4b5fd]">
                    <CornerDownRight className="h-3.5 w-3.5" />
                    FOLLOW-UP TO Q{currentQuestion.parentIndex} (IN-BUDGET)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#c8ff3d]/40 bg-[#c8ff3d]/10 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#c8ff3d]">
                    <Sparkles className="h-3.5 w-3.5" />
                    CORE RESUME PROBE
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onReplayQuestion}
                aria-label="Read question aloud"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono-tabular text-[11px] text-zinc-300 transition hover:border-[#c4b5fd]/60 hover:text-white"
              >
                <Volume2
                  className={`h-3.5 w-3.5 ${
                    isAiSpeaking ? "text-[#c4b5fd]" : "text-[#c8ff3d]"
                  }`}
                />
                <span>{isAiSpeaking ? "SPEAKING" : "REPLAY"}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono-tabular text-[11px]">
              <span className="rounded-md border border-white/10 bg-[#060709] px-2.5 py-0.5 text-zinc-300">
                TOPIC: {currentQuestion.topic}
              </span>
              <span className="rounded-md border border-[#c8ff3d]/25 bg-[#c8ff3d]/5 px-2.5 py-0.5 text-[#c8ff3d]">
                ANCHOR: {currentQuestion.resumeAnchor}
              </span>
            </div>

            <h2 className="mt-4 text-lg font-medium leading-relaxed text-white sm:text-xl">
              {currentQuestion.prompt}
            </h2>

            <p className="mt-3 text-xs text-zinc-400">
              <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#c4b5fd]">
                Judging Focus:
              </span>{" "}
              {currentQuestion.evaluationFocus}
            </p>
          </div>
        </div>

        {/* Right: Speech Telemetry & Live Voice Console */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          {lastTurn && (
            <div className="rounded-2xl border border-[#c8ff3d]/30 bg-[#0a0c10]/85 p-4 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono-tabular text-xs font-semibold text-[#c8ff3d]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Q{lastTurn.question.index} SPEECH ASSESSED</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white">
                    {lastTurn.evaluation.overallScore}/100
                  </span>
                  <span className="rounded-full bg-[#c8ff3d]/15 px-2.5 py-0.5 text-[#c8ff3d]">
                    SPEECH {lastTurn.evaluation.speechDelivery}
                  </span>
                  <span className="rounded-full bg-[#c4b5fd]/15 px-2.5 py-0.5 text-[#c4b5fd]">
                    DEPTH {lastTurn.evaluation.technicalDepth}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                {lastTurn.evaluation.speechFeedback}
              </p>
              {currentQuestion.kind === "FOLLOW_UP" &&
                lastTurn.evaluation.followUpTriggerReason && (
                  <p className="mt-1.5 font-mono-tabular text-[11px] text-[#c4b5fd]">
                    BRANCH REASON: {lastTurn.evaluation.followUpTriggerReason}
                  </p>
                )}
            </div>
          )}

          <div className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-5 shadow-2xl backdrop-blur-2xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-pixel text-base font-bold text-white">
                  SPOKEN RESPONSE
                </span>
                {isListening && (
                  <span className="rounded-full border border-[#c8ff3d]/40 bg-[#c8ff3d]/15 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#c8ff3d]">
                    REC &bull; {formatTimer(elapsedSeconds)}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFallbackMode((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono-tabular text-[11px] text-zinc-300 transition hover:border-[#c4b5fd]/50 hover:text-white"
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span>{fallbackMode ? "VOICE MIC" : "TEXT FALLBACK"}</span>
              </button>
            </div>

            {/* Live Acoustic Spectrum + Telemetry */}
            <div className="mt-3.5 rounded-2xl border border-white/10 bg-[#060709]/85 p-3.5">
              <div className="flex h-12 items-end justify-between gap-1">
                {waveformBars.map((bar, idx) => (
                  <div
                    key={idx}
                    className={`w-full rounded-[2px] transition-all duration-100 ${
                      isListening
                        ? idx % 2 === 0
                          ? "bg-[#c8ff3d]"
                          : "bg-[#c4b5fd]"
                        : "bg-zinc-800"
                    }`}
                    style={{
                      height: `${Math.round(Math.max(10, bar * 100))}%`,
                    }}
                  />
                ))}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 font-mono-tabular text-[11px]">
                <div>
                  <span className="block text-zinc-500">DURATION</span>
                  <span className="font-semibold text-zinc-100">
                    {formatTimer(elapsedSeconds)}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">WORDS</span>
                  <span className="font-semibold text-zinc-100">
                    {liveWordCount}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">LIVE PACE</span>
                  <span className="font-semibold text-[#c8ff3d]">
                    {liveWpm > 0 ? `${liveWpm} WPM` : "-- WPM"}
                  </span>
                </div>
              </div>
            </div>

            {(micError || !speechSupported) && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  {micError ||
                    "Speech Recognition API is unavailable in this browser. Use TEXT FALLBACK above or open in Chrome/Edge."}
                </span>
              </div>
            )}

            <div className="mt-3.5">
              {fallbackMode ? (
                <textarea
                  rows={5}
                  value={finalTranscript}
                  onChange={(e) => onSetFinalTranscript(e.target.value)}
                  placeholder="Type or edit your spoken response..."
                  className="w-full resize-y rounded-2xl border border-white/15 bg-[#060709]/85 px-3.5 py-3 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-[#c8ff3d] focus:outline-none"
                />
              ) : (
                <div className="min-h-[126px] max-h-[190px] overflow-y-auto rounded-2xl border border-white/10 bg-[#060709]/75 p-3.5 text-sm leading-relaxed">
                  {combinedTranscript ? (
                    <p className="text-zinc-100">
                      {finalTranscript}{" "}
                      {interimTranscript && (
                        <span className="italic text-[#c4b5fd]">
                          {interimTranscript}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-zinc-500">
                      {isListening
                        ? "Listening... speak clearly about architecture, bottlenecks, and trade-offs."
                        : 'Click "START SPEAKING" to answer aloud. Your pace, filler words, pauses, and technical depth are scored automatically.'}
                    </p>
                  )}
                </div>
              )}
            </div>

            {submitError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {submitError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!isListening ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void onStartListening()}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#c8ff3d]/50 bg-[#c8ff3d]/15 px-4 py-3.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#c8ff3d] transition hover:bg-[#c8ff3d]/25 disabled:opacity-50"
                >
                  <Mic className="h-4 w-4" />
                  <span>
                    {combinedTranscript ? "RESUME SPEAKING" : "START SPEAKING"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStopListening}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-400/60 bg-rose-500/20 px-4 py-3.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/30"
                >
                  <Square className="h-3.5 w-3.5 fill-rose-300 text-rose-300" />
                  <span>PAUSE MIC</span>
                </button>
              )}

              <button
                type="button"
                disabled={isSubmitting || combinedTranscript.trim().length < 5}
                onClick={() => void handleFinishAndSubmit()}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#c8ff3d] to-[#c4b5fd] px-5 py-3.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#060709] shadow-[0_8px_30px_rgba(200,255,61,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {currentQuestion.index === MAX_INTERVIEW_QUESTIONS
                        ? "FINALIZING..."
                        : "JUDGING SPEECH..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {currentQuestion.index === MAX_INTERVIEW_QUESTIONS
                        ? "FINISH Q10 & REPORT"
                        : "SUBMIT SPEECH"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
