"use client";

import React, { useEffect, useState } from "react";
import {
  Command,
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
  const [clockText, setClockText] = useState<string>("--:--:--");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  // Keyboard shortcuts (M: mute, E: engine settings, ?: toggle shortcut menu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "?" || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        setMenuOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === "m") {
        onToggleMute();
      } else if (e.key.toLowerCase() === "e") {
        onOpenSettings();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenSettings, onToggleMute]);

  return (
    <header className="sticky top-3 z-30 mx-auto w-full max-w-6xl px-3 sm:px-6">
      <div className="relative flex items-center justify-between gap-2 rounded-full border border-white/15 bg-[#0a0c10]/80 px-3.5 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:px-5">
        {/* Left: Pixel Brand + Live Clock */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#c8ff3d] shadow-[0_0_10px_#c8ff3d]" />
            <span className="font-pixel text-sm font-bold tracking-wider text-white sm:text-base">
              AETHER
            </span>
          </div>

          <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />

          <div className="hidden items-center gap-1.5 font-mono-tabular text-[11px] text-zinc-400 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c4b5fd]" />
            <span>{clockText}</span>
          </div>
        </div>

        {/* Center: Live Interview Counter or Engine Pill */}
        <div className="flex items-center gap-2">
          {stage === "interview" ? (
            <div className="flex items-center gap-2 rounded-full border border-[#c8ff3d]/40 bg-[#c8ff3d]/10 px-3 py-1 font-mono-tabular text-xs font-semibold text-[#c8ff3d]">
              <span className="h-1.5 w-1.5 rounded-[1px] bg-[#c8ff3d] animate-pulse" />
              <span>
                Q {String(currentQuestionNumber).padStart(2, "0")} /{" "}
                {MAX_INTERVIEW_QUESTIONS}
              </span>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono-tabular text-[11px] text-zinc-300 md:flex">
              <Cpu className="h-3 w-3 text-[#c4b5fd]" />
              <span>{PROVIDER_LABELS[providerUsed]}</span>
            </div>
          )}
        </div>

        {/* Right: Pill Controls & Keyboard Menu */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={ttsMuted ? "Unmute AI voice" : "Mute AI voice"}
            title="Toggle AI voice (M)"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:border-[#c4b5fd]/50 hover:text-white"
          >
            {ttsMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#c8ff3d]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Engine settings"
            title="Engine Settings (E)"
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 font-mono-tabular text-[11px] text-zinc-300 transition hover:border-[#c8ff3d]/50 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5 text-[#c4b5fd]" />
            <span className="hidden sm:inline">ENGINE</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Keyboard shortcuts menu"
            title="Keyboard shortcuts (?)"
            className="flex h-8 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 font-mono-tabular text-[11px] text-zinc-300 transition hover:border-[#c4b5fd]/50 hover:text-white"
          >
            <Command className="h-3 w-3 text-[#c8ff3d]" />
            <span className="hidden md:inline">K</span>
          </button>

          {stage !== "intake" && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Restart interview"
              title="Start new session"
              className="flex h-8 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 font-mono-tabular text-[11px] text-zinc-300 transition hover:border-rose-400/50 hover:text-rose-200"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">RESET</span>
            </button>
          )}
        </div>

        {/* Keyboard Shortcut Dropdown */}
        {menuOpen && (
          <div className="absolute right-3 top-12 z-40 w-64 rounded-2xl border border-white/15 bg-[#0a0c10]/95 p-3.5 shadow-2xl backdrop-blur-2xl">
            <div className="mb-2 flex items-center justify-between font-mono-tabular text-[11px] text-zinc-400">
              <span>STUDIO SHORTCUTS</span>
              <span className="text-[#c8ff3d]">10-Q CAP</span>
            </div>
            <ul className="space-y-2 text-xs text-zinc-300">
              <li className="flex items-center justify-between">
                <span>Toggle AI Voice</span>
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#c8ff3d]">
                  M
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span>Engine Settings</span>
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#c4b5fd]">
                  E
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span>This Menu</span>
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono-tabular text-[10px] text-zinc-200">
                  ⌘K / ?
                </kbd>
              </li>
            </ul>
          </div>
        )}
      </div>
    </header>
  );
}
