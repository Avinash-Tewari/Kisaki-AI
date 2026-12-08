"use client";

import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Download,
  Mic,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { FinalReport, ResumeProfile } from "@/types/interview";

interface FinalReportStageProps {
  profile: ResumeProfile;
  report: FinalReport;
  onStartNew: () => void;
}

export function FinalReportStage({
  profile,
  report,
  onStartNew,
}: FinalReportStageProps) {
  const [expandedQuestion, setExpandedQuestion] = useState<number | null>(1);

  const exportMarkdown = () => {
    const lines: string[] = [
      `# AetherInterview Evaluation Report — ${profile.candidateName}`,
      `**Target Role:** ${profile.headlineRole} (${profile.seniority})`,
      `**Overall Score:** ${report.overallScore}/100 (${report.hireRecommendation})`,
      `**Questions Completed:** ${report.turns.length} (${report.coreQuestionsCount} Core, ${report.followUpQuestionsCount} In-Budget Follow-Ups)`,
      ``,
      `## Executive Summary`,
      report.executiveSummary,
      ``,
      `## Speech & Delivery Telemetry`,
      `- **Average Pace:** ${report.speechProfileSummary.avgWpm} WPM`,
      `- **Total Words Spoken:** ${report.speechProfileSummary.totalWordsSpoken}`,
      `- **Total Speaking Time:** ${report.speechProfileSummary.totalSpeakingSeconds}s`,
      `- **Filler Words Detected:** ${report.speechProfileSummary.totalFillers}`,
      `- **Avg Vocal Energy:** ${report.speechProfileSummary.avgVocalEnergy}/100`,
      `- **Verdict:** ${report.speechProfileSummary.deliveryVerdict}`,
      ``,
      `## 10-Question Audit`,
    ];

    for (const turn of report.turns) {
      const q = turn.question;
      lines.push(
        `### Q${q.index} [${q.kind}${q.parentIndex ? ` -> Q${q.parentIndex}` : ""}] — ${q.topic} (${turn.evaluation.overallScore}/100)`,
        `**Anchor:** ${q.resumeAnchor}`,
        `**Question:** ${q.prompt}`,
        `**Spoken Answer (${turn.telemetry.wordsPerMinute} WPM, ${turn.telemetry.fillerCount} fillers, ${turn.telemetry.durationSeconds}s):**`,
        `> ${turn.spokenAnswer}`,
        `**Speech Feedback:** ${turn.evaluation.speechFeedback}`,
        ``
      );
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.candidateName.replace(/\s+/g, "_")}_Interview_Report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const categories = [
    {
      label: "Speech Delivery",
      value: report.categoryAverages.speechDelivery,
      color: "from-[#c8ff3d] to-[#a3e635]",
    },
    {
      label: "Communication Clarity",
      value: report.categoryAverages.communicationClarity,
      color: "from-[#c8ff3d] to-[#c4b5fd]",
    },
    {
      label: "Technical Depth",
      value: report.categoryAverages.technicalDepth,
      color: "from-[#c4b5fd] to-[#a78bfa]",
    },
    {
      label: "System Thinking",
      value: report.categoryAverages.systemThinking,
      color: "from-[#c4b5fd] to-[#f0abfc]",
    },
    {
      label: "Resume Alignment",
      value: report.categoryAverages.resumeAlignment,
      color: "from-[#a3e635] to-[#c4b5fd]",
    },
  ];

  const badgeStyles =
    report.hireRecommendation === "Strong Hire" ||
    report.hireRecommendation === "Hire"
      ? "border-[#c8ff3d]/45 bg-[#c8ff3d]/15 text-[#c8ff3d]"
      : report.hireRecommendation === "Lean Hire"
        ? "border-[#c4b5fd]/45 bg-[#c4b5fd]/15 text-[#c4b5fd]"
        : "border-rose-400/40 bg-rose-500/20 text-rose-200";

  const circumference = 2 * Math.PI * 52;
  const strokeOffset =
    circumference - (report.overallScore / 100) * circumference;

  return (
    <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      {/* Executive Scorecard Hero */}
      <section className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="8"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#pointBustGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                />
                <defs>
                  <linearGradient
                    id="pointBustGrad"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#c8ff3d" />
                    <stop offset="100%" stopColor="#c4b5fd" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-pixel text-3xl font-bold text-white">
                  {report.overallScore}
                </span>
                <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-400">
                  / 100
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-tabular text-xs font-semibold ${badgeStyles}`}
                >
                  <Award className="h-3.5 w-3.5" />
                  {report.hireRecommendation.toUpperCase()}
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono-tabular text-xs text-zinc-300">
                  {report.coreQuestionsCount} CORE +{" "}
                  {report.followUpQuestionsCount} FOLLOW-UPS ={" "}
                  {report.turns.length}/10
                </span>
              </div>
              <h1 className="font-pixel text-2xl font-bold text-white sm:text-3xl">
                {profile.candidateName.toUpperCase()} {"//"} EVALUATION
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
                {report.executiveSummary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 lg:flex-col">
            <button
              type="button"
              onClick={exportMarkdown}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#c8ff3d] px-5 py-2.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#060709] transition hover:brightness-110"
            >
              <Download className="h-4 w-4" />
              <span>Export Report</span>
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-zinc-200 transition hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" />
              <span>New Session</span>
            </button>
          </div>
        </div>
      </section>

      {/* Competency Bars + Speech Telemetry */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-6 backdrop-blur-2xl lg:col-span-7">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#c8ff3d]" />
            <h2 className="font-pixel text-lg font-bold text-white">
              COMPETENCY &amp; SPEECH MATRIX
            </h2>
          </div>

          <div className="mt-5 space-y-4">
            {categories.map((cat) => (
              <div key={cat.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">{cat.label}</span>
                  <span className="font-mono-tabular font-semibold text-white">
                    {cat.value} / 100
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#060709]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${cat.color}`}
                    style={{ width: `${cat.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#c8ff3d]/25 bg-[#c8ff3d]/5 p-4">
              <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#c8ff3d]">
                Key Strengths
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-300">
                {report.topStrengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c8ff3d]" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#c4b5fd]/25 bg-[#c4b5fd]/5 p-4">
              <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#c4b5fd]">
                Priority Growth Areas
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-300">
                {report.priorityGrowthAreas.map((g, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c4b5fd]" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-6 backdrop-blur-2xl lg:col-span-5">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-[#c4b5fd]" />
            <h2 className="font-pixel text-lg font-bold text-white">
              VOCAL TELEMETRY PROFILE
            </h2>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-zinc-300">
            {report.speechProfileSummary.deliveryVerdict}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#060709]/80 p-4">
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                AVG PACE
              </span>
              <div className="mt-1 font-pixel text-2xl font-bold text-[#c8ff3d]">
                {report.speechProfileSummary.avgWpm}{" "}
                <span className="font-mono-tabular text-xs font-normal text-zinc-400">
                  WPM
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#060709]/80 p-4">
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                VOCAL ENERGY
              </span>
              <div className="mt-1 font-pixel text-2xl font-bold text-[#c4b5fd]">
                {report.speechProfileSummary.avgVocalEnergy}
                <span className="font-mono-tabular text-xs font-normal text-zinc-400">
                  /100
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#060709]/80 p-4">
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                TOTAL FILLERS
              </span>
              <div className="mt-1 font-pixel text-2xl font-bold text-white">
                {report.speechProfileSummary.totalFillers}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#060709]/80 p-4">
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                SPEAKING TIME
              </span>
              <div className="mt-1 font-pixel text-2xl font-bold text-white">
                {report.speechProfileSummary.totalSpeakingSeconds}s
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Full 10-Question Audit Trail */}
      <section className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-6 backdrop-blur-2xl">
        <h2 className="font-pixel text-lg font-bold text-white">
          10-QUESTION &amp; FOLLOW-UP AUDIT TRAIL
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Review each question, spoken transcript, speech metrics, and
          in-budget follow-up branching.
        </p>

        <div className="mt-4 space-y-3">
          {report.turns.map((turn) => {
            const q = turn.question;
            const isOpen = expandedQuestion === q.index;

            return (
              <div
                key={q.index}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#060709]/75"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedQuestion(isOpen ? null : q.index)
                  }
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition hover:bg-white/5"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-white">
                      Q{String(q.index).padStart(2, "0")}
                    </span>

                    {q.kind === "FOLLOW_UP" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#c4b5fd]/40 bg-[#c4b5fd]/15 px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#c4b5fd]">
                        <CornerDownRight className="h-3 w-3" />
                        FOLLOW-UP TO Q{q.parentIndex}
                      </span>
                    ) : (
                      <span className="rounded-full border border-[#c8ff3d]/35 bg-[#c8ff3d]/10 px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#c8ff3d]">
                        CORE
                      </span>
                    )}

                    <span className="text-sm font-medium text-zinc-100">
                      {q.topic}
                    </span>
                    <span className="hidden text-xs text-zinc-500 sm:inline">
                      &bull; {q.resumeAnchor}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-[#c8ff3d]">
                      {turn.evaluation.overallScore}/100
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-white/10 px-4 py-4 text-xs">
                    <div>
                      <span className="font-mono-tabular font-semibold uppercase tracking-wider text-zinc-400">
                        Question Asked
                      </span>
                      <p className="mt-1 text-sm leading-relaxed text-white">
                        {q.prompt}
                      </p>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold uppercase tracking-wider text-zinc-400">
                          Your Spoken Answer
                        </span>
                        <div className="flex flex-wrap gap-2 font-mono-tabular text-[11px] text-zinc-300">
                          <span className="rounded-full bg-white/5 px-2.5 py-0.5">
                            {turn.telemetry.wordsPerMinute} WPM (
                            {turn.telemetry.speechPaceRating})
                          </span>
                          <span className="rounded-full bg-white/5 px-2.5 py-0.5">
                            {turn.telemetry.durationSeconds}s
                          </span>
                          <span className="rounded-full bg-white/5 px-2.5 py-0.5">
                            {turn.telemetry.fillerCount} fillers
                          </span>
                          <span className="rounded-full bg-white/5 px-2.5 py-0.5">
                            Clarity {turn.telemetry.clarityIndex}/100
                          </span>
                        </div>
                      </div>
                      <blockquote className="mt-1.5 rounded-xl border border-white/10 bg-black/50 p-3 text-sm leading-relaxed text-zinc-200">
                        &ldquo;{turn.spokenAnswer}&rdquo;
                      </blockquote>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#c8ff3d]/25 bg-[#c8ff3d]/5 p-3">
                        <span className="font-mono-tabular font-semibold text-[#c8ff3d]">
                          SPEECH COACHING ({turn.evaluation.speechDelivery}/100)
                        </span>
                        <p className="mt-1 leading-relaxed text-zinc-300">
                          {turn.evaluation.speechFeedback}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#c4b5fd]/25 bg-[#c4b5fd]/5 p-3">
                        <span className="font-mono-tabular font-semibold text-[#c4b5fd]">
                          TECHNICAL DEPTH ({turn.evaluation.technicalDepth}/100)
                        </span>
                        <ul className="mt-1 space-y-1 text-zinc-300">
                          {turn.evaluation.strengths.map((s, i) => (
                            <li key={i}>+ {s}</li>
                          ))}
                          {turn.evaluation.gaps.map((g, i) => (
                            <li key={i} className="text-amber-200/90">
                              - {g}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
