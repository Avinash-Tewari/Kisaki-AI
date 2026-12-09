"use client";

import React, { useMemo, useRef, useState } from "react";
import { ApiSettingsModal } from "@/components/ApiSettingsModal";
import { FinalReportStage } from "@/components/FinalReportStage";
import { HeaderBar } from "@/components/HeaderBar";
import { InterviewRoomStage } from "@/components/InterviewRoomStage";
import { ResumeIntakeStage } from "@/components/ResumeIntakeStage";
import {
  AcousticWebGLScene,
  type LiveAudioBands,
} from "@/components/webgl/AcousticWebGLScene";
import { useVoiceInterview } from "@/hooks/useVoiceInterview";
import type {
  AcousticOrbState,
  ApiKeysConfig,
  EngineProvider,
  FinalReport,
  InterviewQuestion,
  InterviewStage,
  InterviewTurn,
  ResumeProfile,
} from "@/types/interview";

export default function HomePage() {
  const audioBandsRef = useRef<LiveAudioBands>({
    level: 0,
    bass: 0,
    treble: 0,
  });

  const [stage, setStage] = useState<InterviewStage>("intake");
  const [apiConfig, setApiConfig] = useState<ApiKeysConfig>({
    provider: "auto",
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [providerUsed, setProviderUsed] =
    useState<EngineProvider>("local-adaptive");

  const [resumeText, setResumeText] = useState("");
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [currentQuestion, setCurrentQuestion] =
    useState<InterviewQuestion | null>(null);
  const [completedTurns, setCompletedTurns] = useState<InterviewTurn[]>([]);
  const [finalReport, setFinalReport] = useState<FinalReport | null>(null);

  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const voice = useVoiceInterview(audioBandsRef);

  const orbState: AcousticOrbState = useMemo(() => {
    if (stage === "report") return "completed";
    if (isStarting || isSubmittingAnswer) return "analyzing";
    if (voice.isListening) return "listening";
    if (voice.isAiSpeaking) return "ai_speaking";
    return "idle";
  }, [
    stage,
    isStarting,
    isSubmittingAnswer,
    voice.isListening,
    voice.isAiSpeaking,
  ]);

  const sceneVariant =
    stage === "intake" ? "hero" : stage === "interview" ? "stage" : "ambient";

  const handleStartInterview = async (
    rawResume: string,
    targetRole: string
  ) => {
    setStartError(null);
    setIsStarting(true);

    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: rawResume,
          targetRole,
          apiConfig,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to start interview.");
      }

      setResumeText(rawResume);
      setProfile(data.profile);
      setCurrentQuestion(data.firstQuestion);
      setCompletedTurns([]);
      setFinalReport(null);
      setProviderUsed(data.providerUsed);
      voice.resetTranscript();
      setStage("interview");

      // Speak Question 1 aloud
      voice.speakQuestion(data.firstQuestion.prompt);
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "Could not initialize interview."
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleSubmitAnswer = async (
    spokenText: string,
    isVoiceInput: boolean
  ) => {
    if (!profile || !currentQuestion) return;

    setAnswerError(null);
    setIsSubmittingAnswer(true);
    voice.stopTts();

    try {
      const telemetry = voice.buildCurrentTelemetry(spokenText, isVoiceInput);

      const res = await fetch("/api/interview/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          profile,
          previousTurns: completedTurns,
          currentQuestion,
          spokenAnswer: spokenText,
          telemetry,
          apiConfig,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to evaluate spoken answer.");
      }

      const nextTurns = [...completedTurns, data.completedTurn as InterviewTurn];
      setCompletedTurns(nextTurns);
      setProviderUsed(data.providerUsed);
      voice.resetTranscript();

      if (data.finalReport) {
        setFinalReport(data.finalReport);
        setCurrentQuestion(null);
        setStage("report");
      } else if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        voice.speakQuestion(data.nextQuestion.prompt);
      }
    } catch (err) {
      setAnswerError(
        err instanceof Error ? err.message : "Unable to submit response."
      );
    } finally {
      setIsSubmittingAnswer(false);
    }
  };

  const handleReset = () => {
    voice.stopListening();
    voice.stopTts();
    voice.resetTranscript();
    setStage("intake");
    setProfile(null);
    setCurrentQuestion(null);
    setCompletedTurns([]);
    setFinalReport(null);
    setStartError(null);
    setAnswerError(null);
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-[#F6F0E6] bg-parchment-grain text-[#1C1510]">
      {/* Subtle warm sepia & antique gold atmospheric wash for inner stages */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_50%_20%,rgba(212,166,86,0.12),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(139,68,37,0.06),transparent_55%)]"
      />

      {/* Interactive 3D Sculpted Marble & Gold WebGL Bust */}
      <AcousticWebGLScene
        orbState={orbState}
        audioBandsRef={audioBandsRef}
        variant={sceneVariant}
      />

      <HeaderBar
        stage={stage}
        currentQuestionNumber={currentQuestion?.index ?? 1}
        providerUsed={providerUsed}
        ttsMuted={voice.ttsMuted}
        onToggleMute={() => {
          const nextMuted = !voice.ttsMuted;
          voice.setTtsMuted(nextMuted);
          if (nextMuted) voice.stopTts();
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onReset={handleReset}
      />

      {stage === "intake" && (
        <ResumeIntakeStage
          onStartInterview={handleStartInterview}
          isLoading={isStarting}
          error={startError}
        />
      )}

      {stage === "interview" && profile && currentQuestion && (
        <InterviewRoomStage
          profile={profile}
          currentQuestion={currentQuestion}
          completedTurns={completedTurns}
          orbState={orbState}
          isSubmitting={isSubmittingAnswer}
          submitError={answerError}
          speechSupported={voice.speechSupported}
          isListening={voice.isListening}
          isAiSpeaking={voice.isAiSpeaking}
          micError={voice.micError}
          finalTranscript={voice.finalTranscript}
          interimTranscript={voice.interimTranscript}
          elapsedSeconds={voice.elapsedSeconds}
          waveformBars={voice.waveformBars}
          onSetFinalTranscript={voice.setFinalTranscript}
          onStartListening={voice.startListening}
          onStopListening={voice.stopListening}
          onReplayQuestion={() => voice.speakQuestion(currentQuestion.prompt)}
          onSubmitAnswer={handleSubmitAnswer}
        />
      )}

      {stage === "report" && profile && finalReport && (
        <FinalReportStage
          profile={profile}
          report={finalReport}
          onStartNew={handleReset}
        />
      )}

      <ApiSettingsModal
        open={settingsOpen}
        config={apiConfig}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => setApiConfig(next)}
      />
    </div>
  );
}
