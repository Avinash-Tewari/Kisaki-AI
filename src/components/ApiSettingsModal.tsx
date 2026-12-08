"use client";

import React, { useState } from "react";
import { KeyRound, ShieldCheck, X } from "lucide-react";
import type { ApiKeysConfig } from "@/types/interview";

interface ApiSettingsModalProps {
  open: boolean;
  config: ApiKeysConfig;
  onClose: () => void;
  onSave: (next: ApiKeysConfig) => void;
}

export function ApiSettingsModal({
  open,
  config,
  onClose,
  onSave,
}: ApiSettingsModalProps) {
  const [provider, setProvider] = useState<ApiKeysConfig["provider"]>(
    config.provider
  );
  const [apiKey, setApiKey] = useState(config.apiKey ?? "");

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ provider, apiKey: apiKey.trim() || undefined });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="engine-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0a0c10]/95 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#c8ff3d]/35 bg-[#c8ff3d]/10 text-[#c8ff3d]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="engine-modal-title"
                className="font-pixel text-lg font-bold tracking-wide text-white"
              >
                AI REASONING ENGINE
              </h2>
              <p className="text-xs text-zinc-400">
                Runs locally out-of-the-box or with Gemini / OpenAI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-full p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="provider-select"
              className="mb-1.5 block font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-400"
            >
              Provider
            </label>
            <select
              id="provider-select"
              value={provider}
              onChange={(e) =>
                setProvider(e.target.value as ApiKeysConfig["provider"])
              }
              className="w-full rounded-xl border border-white/15 bg-[#060709] px-3 py-2.5 text-sm text-white focus:border-[#c8ff3d] focus:outline-none"
            >
              <option value="auto">
                Auto (Env/Key LLM if available, else Adaptive Local)
              </option>
              <option value="gemini">Google Gemini (gemini-2.5-flash)</option>
              <option value="openai">OpenAI (gpt-4o-mini)</option>
              <option value="local">Adaptive Resume Engine (Offline)</option>
            </select>
          </div>

          {provider !== "local" && (
            <div>
              <label
                htmlFor="api-key-input"
                className="mb-1.5 block font-mono-tabular text-[11px] uppercase tracking-wider text-zinc-400"
              >
                Optional API Key (In-Memory Only)
              </label>
              <input
                id="api-key-input"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  provider === "openai"
                    ? "sk-..."
                    : "AIza... (or leave blank for local adaptive)"
                }
                className="w-full rounded-xl border border-white/15 bg-[#060709] px-3 py-2.5 font-mono-tabular text-sm text-white placeholder:text-zinc-600 focus:border-[#c4b5fd] focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-[#c4b5fd]/25 bg-[#c4b5fd]/5 p-3 text-xs text-[#c4b5fd]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Resume text and API keys remain in session memory only.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#c8ff3d] px-5 py-2 font-mono-tabular text-xs font-semibold text-[#060709] transition hover:brightness-110"
            >
              APPLY ENGINE
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
