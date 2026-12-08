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
    <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6">
      {/* HERO: Giant Pixel Headline Parting Around the 3D Sculpted Point Bust */}
      <section className="relative flex min-h-[calc(100dvh-5.5rem)] flex-col justify-between py-8 sm:py-12">
        <div className="flex items-center justify-between font-mono-tabular text-[11px] uppercase tracking-widest text-zinc-400">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-[1px] bg-[#c8ff3d]" />
            MOVE CURSOR TO RIPPLE POINT CLOUD
          </span>
          <span className="hidden text-[#c4b5fd] sm:inline">
            SCULPTED ACOUSTIC MATRIX // 28K POINTS
          </span>
        </div>

        {/* Split Giant Pixel Headline framing the central WebGL Bust */}
        <div className="pointer-events-none my-auto grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h1 className="font-pixel text-5xl font-bold leading-[0.92] tracking-tight text-white sm:text-7xl xl:text-8xl">
              <span className="block text-[#c8ff3d]">SPEAK</span>
              <span className="block text-white">YOUR</span>
            </h1>
          </div>

          {/* Open central window for the 3D Sculpted Bust */}
          <div className="hidden h-72 lg:col-span-2 lg:block" />

          <div className="text-left lg:col-span-5 lg:text-right">
            <p className="font-pixel text-5xl font-bold leading-[0.92] tracking-tight sm:text-7xl xl:text-8xl">
              <span className="block text-[#c4b5fd]">CRAFT</span>
              <span className="block text-white">ALOUD</span>
            </p>
          </div>
        </div>

        {/* Bottom Hero Strip */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-zinc-300">
            <span className="rounded-full border border-[#c8ff3d]/35 bg-[#c8ff3d]/10 px-3 py-1 text-[#c8ff3d]">
              01 // 10 QUESTIONS ONLY
            </span>
            <span className="rounded-full border border-[#c4b5fd]/35 bg-[#c4b5fd]/10 px-3 py-1 text-[#c4b5fd]">
              02 // IN-BUDGET FOLLOW-UPS
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-zinc-200">
              03 // SPEECH-JUDGED
            </span>
          </div>

          <button
            type="button"
            onClick={scrollToIntake}
            className="group flex cursor-pointer items-center gap-2 rounded-full bg-[#c8ff3d] px-5 py-2.5 font-mono-tabular text-xs font-bold tracking-wide text-[#060709] shadow-[0_0_30px_rgba(200,255,61,0.3)] transition hover:brightness-110"
          >
            <span>UPLOAD RESUME</span>
            <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
          </button>
        </div>
      </section>

      {/* SECTION 2: Glassmorphic Resume Intake Console + Architecture Pillars */}
      <section
        ref={intakeSectionRef}
        className="scroll-mt-24 pt-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8"
      >
        {/* Left: 3 Architectural Pillars */}
        <div className="mb-6 space-y-4 lg:col-span-5 lg:mb-0">
          <div className="rounded-3xl border border-white/12 bg-[#0a0c10]/75 p-6 backdrop-blur-2xl">
            <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#c8ff3d]">
              INTERVIEW PROTOCOL
            </span>
            <h2 className="mt-2 font-pixel text-3xl font-bold leading-tight text-white">
              HIGH-LEVEL PROBES. ZERO TRIVIA.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              We parse your resume locally and challenge your real architecture
              decisions, failure modes, and leadership impact across a strict
              10-question voice session.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#0a0c10]/75 p-4 backdrop-blur-xl">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#c8ff3d]/30 bg-[#c8ff3d]/10 text-[#c8ff3d]">
                <Mic className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-pixel text-sm font-bold text-white">
                  10 QUESTIONS MAX
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                  Every spoken answer is judged on WPM pace, filler words,
                  pauses, vocal energy, and technical depth.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#0a0c10]/75 p-4 backdrop-blur-xl">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#c4b5fd]/30 bg-[#c4b5fd]/10 text-[#c4b5fd]">
                <GitBranch className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-pixel text-sm font-bold text-white">
                  FOLLOW-UPS INSIDE THE 10
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                  Adaptive follow-ups drill into your last spoken answer inside
                  the 10-question cap—never extra rounds.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#0a0c10]/75 p-4 backdrop-blur-xl">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-pixel text-sm font-bold text-white">
                  RESUME-ANCHORED
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                  Reads PDF, DOCX, TXT, or Markdown resumes and cites your exact
                  projects and metrics.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Resume Upload & Calibration Card */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-white/15 bg-[#0a0c10]/85 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#c4b5fd]">
                  BRIEF COMPOSER // STEP 01
                </span>
                <h2 className="mt-0.5 font-pixel text-2xl font-bold text-white">
                  CANDIDATE RESUME INTAKE
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResumeText(SAMPLE_RESUME_TEXT);
                  setFileName("Aarav_Mehta_Senior_Systems_Resume.txt");
                  setTargetRole("Senior Distributed Systems & Full-Stack Engineer");
                  setParseError(null);
                }}
                className="cursor-pointer rounded-full border border-[#c4b5fd]/40 bg-[#c4b5fd]/10 px-3.5 py-1.5 font-mono-tabular text-[11px] font-medium text-[#c4b5fd] transition hover:bg-[#c4b5fd]/20"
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
              className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition ${
                isDragging
                  ? "border-[#c8ff3d] bg-[#c8ff3d]/10"
                  : "border-white/20 bg-[#060709]/70 hover:border-[#c8ff3d]/50 hover:bg-[#060709]"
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
                <div className="flex items-center gap-2 text-sm text-[#c8ff3d]">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Extracting resume text...</span>
                </div>
              ) : fileName ? (
                <div className="flex items-center gap-2 text-sm text-[#c8ff3d]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span className="truncate font-medium">{fileName}</span>
                  <span className="text-xs text-zinc-400">
                    (click to replace)
                  </span>
                </div>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-[#c4b5fd]" />
                  <p className="mt-2 text-sm font-medium text-zinc-200">
                    Drop resume file or{" "}
                    <span className="text-[#c8ff3d] underline decoration-[#c8ff3d]/40 underline-offset-4">
                      browse
                    </span>
                  </p>
                  <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
                    PDF &bull; DOCX &bull; TXT &bull; MD
                  </p>
                </>
              )}
            </div>

            {parseError && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {parseError}
              </p>
            )}

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="resume-textarea"
                  className="font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-400"
                >
                  Resume Content *
                </label>
                <span className="font-mono-tabular text-[11px] text-zinc-500">
                  {resumeText.length} CHARS
                </span>
              </div>
              <textarea
                id="resume-textarea"
                rows={7}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text here or upload PDF/DOCX above..."
                className="w-full resize-y rounded-2xl border border-white/15 bg-[#060709]/85 px-3.5 py-3 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-[#c8ff3d] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label
                htmlFor="target-role-input"
                className="mb-1.5 block font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-400"
              >
                Target Role Calibration (Optional)
              </label>
              <input
                id="target-role-input"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Staff Backend Engineer, Principal Frontend Architect"
                className="w-full rounded-xl border border-white/15 bg-[#060709]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#c4b5fd] focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading || resumeText.trim().length < 40}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#c8ff3d] to-[#c4b5fd] px-6 py-3.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#060709] shadow-[0_10px_35px_rgba(200,255,61,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>PARSING RESUME &amp; CALIBRATING Q01/10...</span>
                </>
              ) : (
                <>
                  <span>START 10-QUESTION VOICE INTERVIEW</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
