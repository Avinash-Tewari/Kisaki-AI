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
      `# Aether Studio Evaluation Report — ${profile.candidateName}`,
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
      color: "from-[#B8863B] to-[#D4A656]",
    },
    {
      label: "Communication Clarity",
      value: report.categoryAverages.communicationClarity,
      color: "from-[#8B4425] to-[#B8863B]",
    },
    {
      label: "Technical Depth",
      value: report.categoryAverages.technicalDepth,
      color: "from-[#1C1510] to-[#5A493C]",
    },
    {
      label: "System Thinking",
      value: report.categoryAverages.systemThinking,
      color: "from-[#4A5C66] to-[#7B8E99]",
    },
    {
      label: "Resume Alignment",
      value: report.categoryAverages.resumeAlignment,
      color: "from-[#B8863B] to-[#8B4425]",
    },
  ];

  const badgeStyles =
    report.hireRecommendation === "Strong Hire" ||
    report.hireRecommendation === "Hire"
      ? "border-[#B8863B] bg-[#B8863B]/15 text-[#1C1510]"
      : report.hireRecommendation === "Lean Hire"
        ? "border-[#4A5C66]/50 bg-[#4A5C66]/12 text-[#3B4C56]"
        : "border-rose-700/35 bg-rose-50 text-rose-900";

  const circumference = 2 * Math.PI * 52;
  const strokeOffset =
    circumference - (report.overallScore / 100) * circumference;

  return (
    <main className="relative z-30 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pb-12 pt-24 sm:px-6 lg:pt-28">
      {/* Executive Scorecard Hero */}
      <section className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-6 shadow-[0_24px_65px_rgba(28,21,16,0.09)] backdrop-blur-xl sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(28,21,16,0.1)"
                  strokeWidth="8"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#classicalGoldGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                />
                <defs>
                  <linearGradient
                    id="classicalGoldGrad"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#B8863B" />
                    <stop offset="100%" stopColor="#8B4425" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-editorial text-4xl font-semibold text-[#1C1510]">
                  {report.overallScore}
                </span>
                <span className="font-mono-tabular text-[10px] uppercase tracking-widest text-[#756355]">
                  / 100
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono-tabular text-xs font-semibold ${badgeStyles}`}
                >
                  <Award className="h-3.5 w-3.5 text-[#8B4425]" />
                  {report.hireRecommendation.toUpperCase()}
                </span>
                <span className="rounded-full border border-[#1C1510]/12 bg-[#F6F0E6] px-3 py-1 font-mono-tabular text-xs text-[#5A493C]">
                  {report.coreQuestionsCount} CORE +{" "}
                  {report.followUpQuestionsCount} FOLLOW-UPS ={" "}
                  {report.turns.length}/10
                </span>
              </div>
              <h1 className="font-editorial text-3xl font-semibold text-[#1C1510] sm:text-4xl">
                {profile.candidateName} {"//"}{" "}
                <span className="italic font-normal text-[#8B4425]">
                  Evaluation Dossier
                </span>
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#5A493C]">
                {report.executiveSummary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 lg:flex-col">
            <button
              type="button"
              onClick={exportMarkdown}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#B8863B]/60 bg-[#1C1510] px-5 py-2.5 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#FAF4E8] transition hover:bg-[#31241B]"
            >
              <Download className="h-4 w-4 text-[#D4A656]" />
              <span>Export Report</span>
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#1C1510]/18 bg-[#F6F0E6] px-5 py-2.5 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#1C1510] transition hover:bg-[#EDE3D2]"
            >
              <RotateCcw className="h-4 w-4 text-[#8B4425]" />
              <span>New Session</span>
            </button>
          </div>
        </div>
      </section>

      {/* Competency Bars + Speech Telemetry */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-6 shadow-sm backdrop-blur-xl lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="h-4 w-4 text-[#8B4425]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#1C1510]">
              Competency &amp; Speech Matrix
            </h2>
          </div>

          <div className="mt-5 space-y-4">
            {categories.map((cat) => (
              <div key={cat.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C1510]">{cat.label}</span>
                  <span className="font-mono-tabular font-semibold text-[#8B4425]">
                    {cat.value} / 100
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#EDE3D2]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${cat.color}`}
                    style={{ width: `${cat.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#B8863B]/35 bg-[#F6F0E6] p-4">
              <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#8B4425]">
                Key Strengths
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#5A493C]">
                {report.topStrengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B8863B]" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#4A5C66]/30 bg-[#F6F0E6] p-4">
              <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#4A5C66]">
                Priority Growth Areas
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#5A493C]">
                {report.priorityGrowthAreas.map((g, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4A5C66]" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-6 shadow-sm backdrop-blur-xl lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Mic className="h-4 w-4 text-[#8B4425]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#1C1510]">
              Vocal Telemetry Profile
            </h2>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#5A493C]">
            {report.speechProfileSummary.deliveryVerdict}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#1C1510]/12 bg-[#F6F0E6] p-4">
              <span className="font-mono-tabular text-[11px] text-[#756355]">
                AVG PACE
              </span>
              <div className="mt-1 font-editorial text-3xl font-semibold text-[#8B4425]">
                {report.speechProfileSummary.avgWpm}{" "}
                <span className="font-mono-tabular text-xs font-normal text-[#756355]">
                  WPM
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-[#1C1510]/12 bg-[#F6F0E6] p-4">
              <span className="font-mono-tabular text-[11px] text-[#756355]">
                VOCAL ENERGY
              </span>
              <div className="mt-1 font-editorial text-3xl font-semibold text-[#B8863B]">
                {report.speechProfileSummary.avgVocalEnergy}
                <span className="font-mono-tabular text-xs font-normal text-[#756355]">
                  /100
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-[#1C1510]/12 bg-[#F6F0E6] p-4">
              <span className="font-mono-tabular text-[11px] text-[#756355]">
                TOTAL FILLERS
              </span>
              <div className="mt-1 font-editorial text-3xl font-semibold text-[#1C1510]">
                {report.speechProfileSummary.totalFillers}
              </div>
            </div>
            <div className="rounded-2xl border border-[#1C1510]/12 bg-[#F6F0E6] p-4">
              <span className="font-mono-tabular text-[11px] text-[#756355]">
                SPEAKING TIME
              </span>
              <div className="mt-1 font-editorial text-3xl font-semibold text-[#1C1510]">
                {report.speechProfileSummary.totalSpeakingSeconds}s
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Full 10-Question Audit Trail */}
      <section className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE]/95 p-6 shadow-sm backdrop-blur-xl">
        <h2 className="font-editorial text-2xl font-semibold text-[#1C1510]">
          10-Question &amp; Follow-Up Audit Trail
        </h2>
        <p className="mt-1 text-xs text-[#5A493C]">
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
                className="overflow-hidden rounded-2xl border border-[#1C1510]/12 bg-[#F6F0E6]/75"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedQuestion(isOpen ? null : q.index)
                  }
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition hover:bg-[#EDE3D2]/60"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full border border-[#1C1510]/15 bg-[#FAF6EE] px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-[#1C1510]">
                      Q{String(q.index).padStart(2, "0")}
                    </span>

                    {q.kind === "FOLLOW_UP" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4A5C66]/40 bg-[#4A5C66]/10 px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#3B4C56]">
                        <CornerDownRight className="h-3 w-3" />
                        FOLLOW-UP TO Q{q.parentIndex}
                      </span>
                    ) : (
                      <span className="rounded-full border border-[#B8863B]/45 bg-[#B8863B]/15 px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#8B4425]">
                        CORE
                      </span>
                    )}

                    <span className="text-sm font-medium text-[#1C1510]">
                      {q.topic}
                    </span>
                    <span className="hidden text-xs text-[#756355] sm:inline">
                      &bull; {q.resumeAnchor}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-[#8B4425]">
                      {turn.evaluation.overallScore}/100
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#5A493C]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#5A493C]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-[#1C1510]/10 bg-[#FAF6EE] px-4 py-4 text-xs">
                    <div>
                      <span className="font-mono-tabular font-semibold uppercase tracking-wider text-[#756355]">
                        Question Asked
                      </span>
                      <p className="mt-1 font-editorial text-lg font-medium leading-snug text-[#1C1510]">
                        {q.prompt}
                      </p>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold uppercase tracking-wider text-[#756355]">
                          Your Spoken Answer
                        </span>
                        <div className="flex flex-wrap gap-2 font-mono-tabular text-[11px] text-[#5A493C]">
                          <span className="rounded-full border border-[#1C1510]/10 bg-[#F6F0E6] px-2.5 py-0.5">
                            {turn.telemetry.wordsPerMinute} WPM (
                            {turn.telemetry.speechPaceRating})
                          </span>
                          <span className="rounded-full border border-[#1C1510]/10 bg-[#F6F0E6] px-2.5 py-0.5">
                            {turn.telemetry.durationSeconds}s
                          </span>
                          <span className="rounded-full border border-[#1C1510]/10 bg-[#F6F0E6] px-2.5 py-0.5">
                            {turn.telemetry.fillerCount} fillers
                          </span>
                          <span className="rounded-full border border-[#1C1510]/10 bg-[#F6F0E6] px-2.5 py-0.5">
                            Clarity {turn.telemetry.clarityIndex}/100
                          </span>
                        </div>
                      </div>
                      <blockquote className="mt-2 rounded-xl border border-[#1C1510]/10 bg-[#F6F0E6] p-3.5 text-sm leading-relaxed text-[#1C1510]">
                        &ldquo;{turn.spokenAnswer}&rdquo;
                      </blockquote>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#B8863B]/35 bg-[#F6F0E6] p-3.5">
                        <span className="font-mono-tabular font-semibold text-[#8B4425]">
                          SPEECH COACHING ({turn.evaluation.speechDelivery}/100)
                        </span>
                        <p className="mt-1 leading-relaxed text-[#5A493C]">
                          {turn.evaluation.speechFeedback}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#4A5C66]/30 bg-[#F6F0E6] p-3.5">
                        <span className="font-mono-tabular font-semibold text-[#4A5C66]">
                          TECHNICAL DEPTH ({turn.evaluation.technicalDepth}/100)
                        </span>
                        <ul className="mt-1 space-y-1 text-[#5A493C]">
                          {turn.evaluation.strengths.map((s, i) => (
                            <li key={i}>+ {s}</li>
                          ))}
                          {turn.evaluation.gaps.map((g, i) => (
                            <li key={i} className="text-[#8B4425]">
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
