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
  idle: "SCULPTED ORACLE READY // PRESS SPEAK",
  ai_speaking: "AI SPEAKING // ANTIQUE GOLD RESONANCE",
  listening: "LISTENING // SIENNA VOCAL CAPTURE",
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
    <main className="relative z-30 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 pb-10 pt-22 sm:px-6 lg:pt-24">
      {/* Top 10-Question Budget Progress Rail */}
      <section
        aria-label="10-Question Interview Budget"
        className="rounded-3xl border border-[#1C1510]/12 bg-[#FAF6EE]/92 px-5 py-4 shadow-[0_14px_38px_rgba(28,21,16,0.06)] backdrop-blur-xl"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-editorial text-lg font-semibold tracking-wide text-[#1C1510]">
              {profile.candidateName}
            </span>
            <span className="text-[#B8863B]">{"//"}</span>
            <span className="font-mono-tabular text-[11px] font-medium text-[#8B4425]">
              {profile.headlineRole}
            </span>
            <span className="rounded-full border border-[#B8863B]/45 bg-[#B8863B]/12 px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#1C1510]">
              {profile.seniority} &bull; {profile.yearsOfExperience} YRS
            </span>
          </div>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#5A493C]">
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
                className={`flex flex-col justify-between rounded-xl border px-2.5 py-2 transition ${
                  isCurrent
                    ? kind === "FOLLOW_UP"
                      ? "border-[#8B4425] bg-[#8B4425]/10 shadow-[0_4px_16px_rgba(139,68,37,0.18)]"
                      : "border-[#B8863B] bg-[#B8863B]/15 shadow-[0_4px_16px_rgba(184,134,59,0.2)]"
                    : doneTurn
                      ? doneTurn.question.kind === "FOLLOW_UP"
                        ? "border-[#4A5C66]/35 bg-[#4A5C66]/10"
                        : "border-[#B8863B]/35 bg-[#EDE3D2]/80"
                      : "border-[#1C1510]/10 bg-[#F6F0E6]/60 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                  <span
                    className={
                      isCurrent
                        ? "font-bold text-[#1C1510]"
                        : doneTurn
                          ? "font-semibold text-[#1C1510]"
                          : "text-[#756355]"
                    }
                  >
                    {String(slotNum).padStart(2, "0")}
                  </span>
                  {doneTurn ? (
                    <span className="text-[10px] font-bold text-[#8B4425]">
                      {doneTurn.evaluation.overallScore}
                    </span>
                  ) : isCurrent ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8B4425] animate-pulse" />
                  ) : null}
                </div>
                <div className="mt-0.5 truncate font-mono-tabular text-[9px] uppercase tracking-wider text-[#5A493C]">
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

      {/* Main Split Stage leaving upper-center clear for the Marble WebGL Bust */}
      <div className="grid flex-1 items-end gap-5 lg:grid-cols-12">
        {/* Left: Sculpted Bust Readout + Question Card */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="flex min-h-[190px] flex-col items-center justify-end pb-2 sm:min-h-[240px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#1C1510]/15 bg-[#FAF6EE]/92 px-4 py-1.5 font-mono-tabular text-[11px] font-medium text-[#1C1510] shadow-sm backdrop-blur-xl">
              <span
                className={`h-2 w-2 rounded-full ${
                  orbState === "listening"
                    ? "bg-[#8B4425] animate-pulse"
                    : orbState === "ai_speaking"
                      ? "bg-[#B8863B] animate-pulse"
                      : orbState === "analyzing"
                        ? "bg-[#4A5C66] animate-pulse"
                        : "bg-[#756355]"
                }`}
              />
              <span>{ORB_STATUS_LABELS[orbState]}</span>
            </div>
          </div>

          <div className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-5 shadow-[0_20px_50px_rgba(28,21,16,0.09)] backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#1C1510]/15 bg-[#F6F0E6] px-3 py-1 font-mono-tabular text-xs font-bold text-[#1C1510]">
                  Q{String(currentQuestion.index).padStart(2, "0")} /{" "}
                  {MAX_INTERVIEW_QUESTIONS}
                </span>

                {currentQuestion.kind === "FOLLOW_UP" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#4A5C66]/40 bg-[#4A5C66]/10 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#3B4C56]">
                    <CornerDownRight className="h-3.5 w-3.5" />
                    FOLLOW-UP TO Q{currentQuestion.parentIndex} (IN-BUDGET)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#B8863B]/45 bg-[#B8863B]/12 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#8B4425]">
                    <Sparkles className="h-3.5 w-3.5" />
                    CORE RESUME PROBE
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onReplayQuestion}
                aria-label="Read question aloud"
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#1C1510]/15 bg-[#F6F0E6] px-3.5 py-1.5 font-mono-tabular text-[11px] font-medium text-[#1C1510] transition hover:border-[#B8863B] hover:bg-[#EDE3D2]"
              >
                <Volume2
                  className={`h-3.5 w-3.5 ${
                    isAiSpeaking ? "text-[#B8863B]" : "text-[#8B4425]"
                  }`}
                />
                <span>{isAiSpeaking ? "SPEAKING" : "REPLAY"}</span>
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 font-mono-tabular text-[11px]">
              <span className="rounded-md border border-[#1C1510]/12 bg-[#F6F0E6] px-2.5 py-1 text-[#5A493C]">
                TOPIC: {currentQuestion.topic}
              </span>
              <span className="rounded-md border border-[#B8863B]/35 bg-[#B8863B]/10 px-2.5 py-1 text-[#7B4B20]">
                ANCHOR: {currentQuestion.resumeAnchor}
              </span>
            </div>

            <h2 className="mt-4 font-editorial text-2xl font-semibold leading-snug text-[#1C1510] sm:text-[1.65rem]">
              {currentQuestion.prompt}
            </h2>

            <p className="mt-3 border-t border-[#1C1510]/10 pt-3 text-xs text-[#5A493C]">
              <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#8B4425]">
                Judging Focus:
              </span>{" "}
              {currentQuestion.evaluationFocus}
            </p>
          </div>
        </div>

        {/* Right: Speech Telemetry & Live Voice Console */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          {lastTurn && (
            <div className="rounded-2xl border border-[#B8863B]/40 bg-[#FAF6EE]/95 p-4 shadow-sm backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono-tabular text-xs font-semibold text-[#8B4425]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Q{lastTurn.question.index} SPEECH ASSESSED</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono-tabular text-[11px]">
                  <span className="rounded-full bg-[#1C1510] px-2.5 py-0.5 font-semibold text-[#FAF4E8]">
                    {lastTurn.evaluation.overallScore}/100
                  </span>
                  <span className="rounded-full border border-[#B8863B]/40 bg-[#B8863B]/15 px-2.5 py-0.5 font-medium text-[#1C1510]">
                    SPEECH {lastTurn.evaluation.speechDelivery}
                  </span>
                  <span className="rounded-full border border-[#4A5C66]/35 bg-[#4A5C66]/10 px-2.5 py-0.5 font-medium text-[#3B4C56]">
                    DEPTH {lastTurn.evaluation.technicalDepth}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5A493C]">
                {lastTurn.evaluation.speechFeedback}
              </p>
              {currentQuestion.kind === "FOLLOW_UP" &&
                lastTurn.evaluation.followUpTriggerReason && (
                  <p className="mt-1.5 font-mono-tabular text-[11px] text-[#4A5C66]">
                    BRANCH REASON: {lastTurn.evaluation.followUpTriggerReason}
                  </p>
                )}
            </div>
          )}

          <div className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-5 shadow-[0_20px_50px_rgba(28,21,16,0.09)] backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-editorial text-2xl font-semibold text-[#1C1510]">
                  Spoken Response
                </span>
                {isListening && (
                  <span className="rounded-full border border-[#8B4425]/45 bg-[#8B4425]/12 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#8B4425]">
                    REC &bull; {formatTimer(elapsedSeconds)}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFallbackMode((v) => !v)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#1C1510]/15 bg-[#F6F0E6] px-3.5 py-1.5 font-mono-tabular text-[11px] font-medium text-[#1C1510] transition hover:border-[#B8863B] hover:bg-[#EDE3D2]"
              >
                <Keyboard className="h-3.5 w-3.5 text-[#8B4425]" />
                <span>{fallbackMode ? "VOICE MIC" : "TEXT FALLBACK"}</span>
              </button>
            </div>

            {/* Live Acoustic Spectrum + Telemetry */}
            <div className="mt-3.5 rounded-2xl border border-[#1C1510]/10 bg-[#F6F0E6] p-3.5">
              <div className="flex h-12 items-end justify-between gap-1">
                {waveformBars.map((bar, idx) => (
                  <div
                    key={idx}
                    className={`w-full rounded-[2px] transition-all duration-100 ${
                      isListening
                        ? idx % 2 === 0
                          ? "bg-[#8B4425]"
                          : "bg-[#B8863B]"
                        : "bg-[#D9CEBE]"
                    }`}
                    style={{
                      height: `${Math.round(Math.max(10, bar * 100))}%`,
                    }}
                  />
                ))}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#1C1510]/10 pt-2.5 font-mono-tabular text-[11px]">
                <div>
                  <span className="block text-[#756355]">DURATION</span>
                  <span className="font-semibold text-[#1C1510]">
                    {formatTimer(elapsedSeconds)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#756355]">WORDS</span>
                  <span className="font-semibold text-[#1C1510]">
                    {liveWordCount}
                  </span>
                </div>
                <div>
                  <span className="block text-[#756355]">LIVE PACE</span>
                  <span className="font-semibold text-[#8B4425]">
                    {liveWpm > 0 ? `${liveWpm} WPM` : "-- WPM"}
                  </span>
                </div>
              </div>
            </div>

            {(micError || !speechSupported) && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-700/25 bg-amber-50 p-3 text-xs text-amber-950"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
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
                  className="w-full resize-y rounded-2xl border border-[#1C1510]/15 bg-[#F6F0E6]/70 px-3.5 py-3 text-sm leading-relaxed text-[#1C1510] placeholder:text-[#8E7D6E] focus:border-[#B8863B] focus:bg-white focus:outline-none"
                />
              ) : (
                <div className="min-h-[126px] max-h-[190px] overflow-y-auto rounded-2xl border border-[#1C1510]/10 bg-[#F6F0E6]/70 p-3.5 text-sm leading-relaxed">
                  {combinedTranscript ? (
                    <p className="text-[#1C1510]">
                      {finalTranscript}{" "}
                      {interimTranscript && (
                        <span className="italic text-[#8B4425]">
                          {interimTranscript}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-[#756355]">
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
                className="mt-3 rounded-xl border border-rose-700/25 bg-rose-50 px-3 py-2 text-xs text-rose-900"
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
                  className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#B8863B] bg-[#F6F0E6] px-4 py-3 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#1C1510] transition hover:bg-[#EDE3D2] disabled:opacity-50"
                >
                  <Mic className="h-4 w-4 text-[#8B4425]" />
                  <span>
                    {combinedTranscript ? "RESUME SPEAKING" : "START SPEAKING"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStopListening}
                  className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#8B4425] bg-[#8B4425]/15 px-4 py-3 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#8B4425] transition hover:bg-[#8B4425]/25"
                >
                  <Square className="h-3.5 w-3.5 fill-[#8B4425] text-[#8B4425]" />
                  <span>PAUSE MIC</span>
                </button>
              )}

              <button
                type="button"
                disabled={isSubmitting || combinedTranscript.trim().length < 5}
                onClick={() => void handleFinishAndSubmit()}
                className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#B8863B]/60 bg-[#1C1510] px-5 py-3 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#FAF4E8] shadow-[0_10px_28px_rgba(28,21,16,0.2)] transition hover:bg-[#31241B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#D4A656]" />
                    <span>
                      {currentQuestion.index === MAX_INTERVIEW_QUESTIONS
                        ? "FINALIZING..."
                        : "JUDGING SPEECH..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 text-[#D4A656]" />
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
