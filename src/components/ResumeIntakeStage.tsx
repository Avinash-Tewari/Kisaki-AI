"use client";

import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitBranch,
  Loader2,
  Mic,
  UploadCloud,
} from "lucide-react";
import {
  extractTextFromResumeFile,
  SAMPLE_RESUME_TEXT,
} from "@/lib/resume-parser";

interface ResumeIntakeStageProps {
  onStartInterview: (resumeText: string, targetRole: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

export function ResumeIntakeStage({
  onStartInterview,
  isLoading,
  error,
}: ResumeIntakeStageProps) {
  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const intakeSectionRef = useRef<HTMLElement | null>(null);

  const handleFile = async (file: File) => {
    setParseError(null);
    setIsParsingFile(true);
    try {
      const extracted = await extractTextFromResumeFile(file);
      setResumeText(extracted);
      setFileName(file.name);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Failed to parse resume file."
      );
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeText.trim() || isLoading) return;
    await onStartInterview(resumeText, targetRole);
  };

  const scrollToIntake = () => {
    intakeSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <main className="relative flex-1">
      {/* SECTION 1: Full-Bleed Renaissance Fresco Editorial Hero */}
      <section className="relative flex h-[100dvh] min-h-[640px] w-full flex-col justify-between overflow-hidden">
        {/* Layer 0: Classical Baroque/Renaissance Fresco Backdrop */}
        <div aria-hidden="true" className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/fresco-backdrop.jpg"
            alt=""
            className="h-full w-full object-cover object-center scale-[1.01] select-none"
          />
          {/* Warm chiaroscuro atmospheric glaze for editorial typography legibility */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(28,21,16,0.12)_0%,rgba(28,21,16,0.44)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#1C1510]/55 to-transparent" />
        </div>

        {/* Top Spacer for Fixed Editorial Header */}
        <div className="relative z-10 h-20 shrink-0" />

        {/* Layer 1: Monumental Centered Display Serif (sits behind the z-20 WebGL Marble Bust) */}
        <div className="pointer-events-none relative z-10 mx-auto -mt-10 flex w-full max-w-6xl flex-col items-center justify-center px-4 text-center sm:-mt-14">
          <div className="mb-3 flex items-center gap-3.5 sm:mb-4">
            <span className="h-px w-8 bg-[#EAD7B7]/75 sm:w-12" />
            <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.34em] text-[#F5E6CE] sm:text-[11px]">
              INTERVIEW PROTOCOL
            </span>
            <span className="h-px w-8 bg-[#EAD7B7]/75 sm:w-12" />
          </div>

          <h1 className="font-editorial select-none text-[clamp(4.4rem,13.5vw,11.25rem)] font-normal uppercase leading-[0.83] tracking-[0.04em] text-[#FAF4E8] drop-shadow-[0_14px_38px_rgba(28,21,16,0.42)]">
            <span className="block">SPEAK</span>
            <span className="block opacity-95">ALOUD</span>
          </h1>
        </div>

        {/* Layer 3a: Foreground Volumetric Mist & Clouds wrapping the lower bust */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[36vh] min-h-[210px] overflow-hidden"
        >
          <div className="animate-cloud-slow absolute -bottom-16 -left-16 h-64 w-[58%] rounded-full bg-[radial-gradient(closest-side,rgba(246,240,230,0.92),rgba(220,202,184,0.58),transparent)] blur-2xl" />
          <div className="animate-cloud-reverse absolute -bottom-14 -right-12 h-68 w-[56%] rounded-full bg-[radial-gradient(closest-side,rgba(244,237,227,0.9),rgba(196,172,154,0.56),transparent)] blur-2xl" />
          <div className="animate-cloud-slow absolute -bottom-12 left-[22%] h-52 w-[56%] rounded-full bg-[radial-gradient(closest-side,rgba(250,245,237,0.88),rgba(225,208,192,0.45),transparent)] blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#F6F0E6] via-[#F6F0E6]/75 to-transparent" />
        </div>

        {/* Layer 3b: Minimal Bottom Strip & Primary Hero CTA */}
        <div className="relative z-30 mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 px-5 pb-6 sm:flex-row sm:px-9 sm:pb-8">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#3B2E24] sm:justify-start sm:text-[11px]">
            <span>01 // 10 QUESTIONS ONLY</span>
            <span className="hidden text-[#B8863B] sm:inline">&bull;</span>
            <span>02 // IN-BUDGET FOLLOW-UPS</span>
            <span className="hidden text-[#B8863B] sm:inline">&bull;</span>
            <span>03 // SPEECH-JUDGED</span>
          </div>

          <button
            type="button"
            onClick={scrollToIntake}
            className="group inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-full border border-[#B8863B]/55 bg-[#1C1510] px-6 py-2.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FAF4E8] shadow-[0_12px_32px_rgba(28,21,16,0.28)] transition duration-200 hover:bg-[#31241B] hover:border-[#D4A656]"
          >
            <span>BEGIN INTAKE</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#D4A656] transition-transform duration-200 group-hover:translate-y-0.5" />
          </button>
        </div>
      </section>

      {/* SECTION 2: Classical Parchment Resume Intake & Protocol */}
      <section
        id="resume-intake"
        ref={intakeSectionRef}
        className="relative z-30 border-t border-[#1C1510]/10 bg-[#F6F0E6] bg-parchment-grain py-14 sm:py-20"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Left: 3 Architectural Pillars */}
          <div className="mb-8 space-y-5 lg:col-span-5 lg:mb-0">
            <div className="rounded-3xl border border-[#1C1510]/12 bg-[#FAF6EE]/95 p-7 shadow-[0_14px_40px_rgba(28,21,16,0.06)]">
              <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B4425]">
                <span className="h-px w-5 bg-[#B8863B]" />
                <span>INTERVIEW PROTOCOL</span>
              </div>
              <h2 className="mt-3 font-editorial text-4xl font-semibold leading-[1.06] tracking-tight text-[#1C1510]">
                High-Level Probes.
                <span className="block italic font-normal text-[#8B4425]">
                  Zero Trivia.
                </span>
              </h2>
              <p className="mt-3.5 text-sm leading-relaxed text-[#5A493C]">
                We parse your resume locally and challenge your real
                architecture decisions, failure modes, and leadership impact
                across a strict 10-question voice session.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-3 lg:grid-cols-1">
              <div className="flex items-start gap-4 rounded-2xl border border-[#1C1510]/12 bg-[#FAF6EE]/90 p-4.5 shadow-sm transition hover:border-[#B8863B]/45">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8863B]/35 bg-[#F6F0E6] text-[#8B4425]">
                  <Mic className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-editorial text-lg font-semibold text-[#1C1510]">
                    10 Questions Max
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5A493C]">
                    Every spoken answer is judged on WPM pace, filler words,
                    pauses, vocal energy, and technical depth.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-[#1C1510]/12 bg-[#FAF6EE]/90 p-4.5 shadow-sm transition hover:border-[#B8863B]/45">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#4A5C66]/30 bg-[#F6F0E6] text-[#4A5C66]">
                  <GitBranch className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-editorial text-lg font-semibold text-[#1C1510]">
                    Follow-Ups Inside the 10
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5A493C]">
                    Adaptive follow-ups drill into your last spoken answer
                    inside the 10-question cap—never extra rounds.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-[#1C1510]/12 bg-[#FAF6EE]/90 p-4.5 shadow-sm transition hover:border-[#B8863B]/45">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8863B]/35 bg-[#F6F0E6] text-[#1C1510]">
                  <FileText className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-editorial text-lg font-semibold text-[#1C1510]">
                    Resume-Anchored
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5A493C]">
                    Reads PDF, DOCX, TXT, or Markdown resumes and cites your
                    exact projects and metrics.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Resume Upload & Calibration Console */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl border border-[#1C1510]/14 bg-[#FAF6EE] p-6 shadow-[0_24px_65px_rgba(28,21,16,0.1)] sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C1510]/10 pb-4">
                <div>
                  <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.22em] text-[#8B4425]">
                    BRIEF COMPOSER // STEP 01
                  </span>
                  <h2 className="mt-0.5 font-editorial text-3xl font-semibold text-[#1C1510]">
                    Candidate Resume Intake
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResumeText(SAMPLE_RESUME_TEXT);
                    setFileName("Aarav_Mehta_Senior_Systems_Resume.txt");
                    setTargetRole(
                      "Senior Distributed Systems & Full-Stack Engineer"
                    );
                    setParseError(null);
                  }}
                  className="min-h-[40px] cursor-pointer rounded-full border border-[#B8863B]/50 bg-[#F6F0E6] px-4 py-2 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#1C1510] transition hover:bg-[#EDE3D2]"
                >
                  LOAD SAMPLE RESUME
                </button>
              </div>

              {/* Drag & Drop File Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label="Upload resume file"
                className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-7 text-center transition ${
                  isDragging
                    ? "border-[#8B4425] bg-[#B8863B]/10"
                    : "border-[#1C1510]/20 bg-[#F6F0E6]/70 hover:border-[#B8863B] hover:bg-[#F6F0E6]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />

                {isParsingFile ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-[#8B4425]">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Extracting resume text...</span>
                  </div>
                ) : fileName ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-[#1C1510]">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#8B4425]" />
                    <span className="truncate">{fileName}</span>
                    <span className="text-xs text-[#756355]">
                      (click to replace)
                    </span>
                  </div>
                ) : (
                  <>
                    <UploadCloud
                      className="h-7 w-7 text-[#8B4425]"
                      strokeWidth={1.6}
                    />
                    <p className="mt-2.5 text-sm font-medium text-[#1C1510]">
                      Drop resume file or{" "}
                      <span className="text-[#8B4425] underline decoration-[#B8863B]/60 underline-offset-4">
                        browse archive
                      </span>
                    </p>
                    <p className="mt-1 font-mono-tabular text-[11px] uppercase tracking-wider text-[#756355]">
                      PDF &bull; DOCX &bull; TXT &bull; MD
                    </p>
                  </>
                )}
              </div>

              {parseError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-700/25 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
                >
                  {parseError}
                </p>
              )}

              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="resume-textarea"
                    className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#5A493C]"
                  >
                    Resume Content *
                  </label>
                  <span className="font-mono-tabular text-[11px] text-[#756355]">
                    {resumeText.length} CHARS
                  </span>
                </div>
                <textarea
                  id="resume-textarea"
                  rows={7}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume text here or upload PDF/DOCX above..."
                  className="w-full resize-y rounded-2xl border border-[#1C1510]/15 bg-[#F6F0E6]/65 px-4 py-3 text-sm leading-relaxed text-[#1C1510] placeholder:text-[#8E7D6E] focus:border-[#B8863B] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="mt-4">
                <label
                  htmlFor="target-role-input"
                  className="mb-1.5 block font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#5A493C]"
                >
                  Target Role Calibration (Optional)
                </label>
                <input
                  id="target-role-input"
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g., Staff Backend Engineer, Principal Frontend Architect"
                  className="min-h-[44px] w-full rounded-xl border border-[#1C1510]/15 bg-[#F6F0E6]/65 px-4 py-2.5 text-sm text-[#1C1510] placeholder:text-[#8E7D6E] focus:border-[#B8863B] focus:bg-white focus:outline-none"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-700/25 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading || resumeText.trim().length < 40}
                className="mt-6 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#B8863B]/60 bg-[#1C1510] px-6 py-3.5 font-mono-tabular text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF4E8] shadow-[0_14px_34px_rgba(28,21,16,0.22)] transition hover:bg-[#30231B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#D4A656]" />
                    <span>PARSING RESUME &amp; CALIBRATING Q01/10...</span>
                  </>
                ) : (
                  <>
                    <span>START 10-QUESTION VOICE INTERVIEW</span>
                    <ArrowRight className="h-4 w-4 text-[#D4A656]" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
