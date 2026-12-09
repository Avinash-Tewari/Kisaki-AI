"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Cpu,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  MAX_INTERVIEW_QUESTIONS,
  type EngineProvider,
  type InterviewStage,
} from "@/types/interview";

interface HeaderBarProps {
  stage: InterviewStage;
  currentQuestionNumber: number;
  providerUsed: EngineProvider;
  ttsMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onReset: () => void;
}

const PROVIDER_LABELS: Record<EngineProvider, string> = {
  gemini: "GEMINI 2.5",
  openai: "GPT-4O-MINI",
  "local-adaptive": "ADAPTIVE LOCAL",
};

export function HeaderBar({
  stage,
  currentQuestionNumber,
  providerUsed,
  ttsMuted,
  onToggleMute,
  onOpenSettings,
  onReset,
}: HeaderBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    const checkScroll = () => {
      if (stage !== "intake") {
        setOverHero(false);
        return;
      }
      setOverHero(window.scrollY < window.innerHeight * 0.72);
    };
    checkScroll();
    window.addEventListener("scroll", checkScroll, { passive: true });
    return () => window.removeEventListener("scroll", checkScroll);
  }, [stage]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (
        e.key === "?" ||
        (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))
      ) {
        e.preventDefault();
        setMenuOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === "m") {
        onToggleMute();
      } else if (e.key.toLowerCase() === "e") {
        onOpenSettings();
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenSettings, onToggleMute]);

  const scrollToIntake = () => {
    const el = document.getElementById("resume-intake");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const textPrimary = overHero ? "text-[#FAF4E8]" : "text-[#1C1510]";
  const textSecondary = overHero ? "text-[#EADCCB]" : "text-[#5A493C]";
  const headerSurface = overHero
    ? "bg-gradient-to-b from-[#1C1510]/45 via-[#1C1510]/15 to-transparent"
    : "border-b border-[#1C1510]/10 bg-[#F6F0E6]/90 backdrop-blur-xl";

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${headerSurface}`}
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-start justify-between px-5 py-4 sm:px-9 sm:py-5">
        {/* Top-Left Stacked Editorial Lockup matching reference ("STUDIO / VISIT / VOL. 04") */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              if (stage === "intake") {
                window.scrollTo({ top: 0, behavior: "smooth" });
              } else {
                onReset();
              }
            }}
            className="group cursor-pointer text-left leading-[1.2] tracking-[0.22em] uppercase transition-opacity hover:opacity-80"
          >
            <span
              className={`block text-[11px] font-semibold ${textPrimary}`}
            >
              AETHER
            </span>
            <span
              className={`block text-[11px] font-semibold ${textPrimary}`}
            >
              STUDIO
            </span>
            <span
              className={`block font-mono-tabular text-[10px] font-medium ${textSecondary}`}
            >
              VOL. 04
            </span>
          </button>

          {stage === "interview" && (
            <div className="ml-2 inline-flex items-center gap-2 rounded-full border border-[#B8863B]/45 bg-[#FAF6EE] px-3.5 py-1.5 font-mono-tabular text-xs font-semibold text-[#1C1510] shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8B4425] animate-pulse" />
              <span>
                Q {String(currentQuestionNumber).padStart(2, "0")} /{" "}
                {MAX_INTERVIEW_QUESTIONS}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right Minimalist Editorial Links ("INDEX", "ENGINE", "VOICE", "NEXT ->") */}
        <nav
          aria-label="Primary studio navigation"
          className="relative flex items-center gap-2 sm:gap-5"
        >
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className={`inline-flex min-h-[44px] cursor-pointer items-center px-2 text-[11px] font-medium uppercase tracking-[0.22em] transition-opacity hover:opacity-70 ${textPrimary}`}
          >
            INDEX
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Engine settings"
            title={`AI Engine: ${PROVIDER_LABELS[providerUsed]} (E)`}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-[0.22em] transition-opacity hover:opacity-70 ${textPrimary}`}
          >
            <Settings2 className="h-3.5 w-3.5 opacity-80" />
            <span className="hidden sm:inline">ENGINE</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={ttsMuted ? "Unmute AI voice" : "Mute AI voice"}
            title="Toggle AI voice (M)"
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-[0.22em] transition-opacity hover:opacity-70 ${textPrimary}`}
          >
            {ttsMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#8B4425]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 opacity-85" />
            )}
            <span className="hidden md:inline">
              {ttsMuted ? "MUTED" : "VOICE"}
            </span>
          </button>

          {stage === "intake" ? (
            <button
              type="button"
              onClick={scrollToIntake}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-opacity hover:opacity-70 ${textPrimary}`}
            >
              <span>NEXT</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReset}
              aria-label="Restart interview"
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-opacity hover:opacity-70 ${textPrimary}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">RESET</span>
            </button>
          )}

          {/* Editorial Index & Shortcuts Popover */}
          {menuOpen && (
            <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-[#1C1510]/15 bg-[#FAF6EE]/95 p-4 text-[#1C1510] shadow-[0_20px_50px_rgba(28,21,16,0.22)] backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between border-b border-[#1C1510]/10 pb-2 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#5A493C]">
                <span>STUDIO INDEX</span>
                <span className="inline-flex items-center gap-1 text-[#8B4425]">
                  <Cpu className="h-3 w-3" />
                  {PROVIDER_LABELS[providerUsed]}
                </span>
              </div>

              <ul className="space-y-2.5 text-xs">
                <li className="flex items-center justify-between">
                  <span className="text-[#5A493C]">Toggle AI Voice</span>
                  <kbd className="rounded border border-[#1C1510]/15 bg-[#EDE3D2] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#1C1510]">
                    M
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-[#5A493C]">Engine Settings</span>
                  <kbd className="rounded border border-[#1C1510]/15 bg-[#EDE3D2] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#1C1510]">
                    E
                  </kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-[#5A493C]">Toggle This Index</span>
                  <kbd className="rounded border border-[#1C1510]/15 bg-[#EDE3D2] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#1C1510]">
                    ⌘K / ?
                  </kbd>
                </li>
              </ul>

              {stage === "intake" && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    scrollToIntake();
                  }}
                  className="mt-3.5 flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-xl border border-[#B8863B]/40 bg-[#F6F0E6] px-3 py-2 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#1C1510] transition hover:bg-[#EDE3D2]"
                >
                  <span>Go to Resume Intake</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#8B4425]" />
                </button>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
