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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1510]/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="engine-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#1C1510]/15 bg-[#FAF6EE] p-6 text-[#1C1510] shadow-[0_28px_80px_rgba(28,21,16,0.32)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#1C1510]/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#B8863B]/40 bg-[#F6F0E6] text-[#8B4425]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="engine-modal-title"
                className="font-editorial text-2xl font-semibold text-[#1C1510]"
              >
                AI Reasoning Engine
              </h2>
              <p className="text-xs text-[#5A493C]">
                Runs locally out-of-the-box or with Gemini / OpenAI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#5A493C] transition hover:bg-[#EDE3D2] hover:text-[#1C1510]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="provider-select"
              className="mb-1.5 block font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#5A493C]"
            >
              Provider
            </label>
            <select
              id="provider-select"
              value={provider}
              onChange={(e) =>
                setProvider(e.target.value as ApiKeysConfig["provider"])
              }
              className="min-h-[44px] w-full rounded-xl border border-[#1C1510]/15 bg-[#F6F0E6] px-3.5 py-2.5 text-sm text-[#1C1510] focus:border-[#B8863B] focus:bg-white focus:outline-none"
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
                className="mb-1.5 block font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#5A493C]"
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
                className="min-h-[44px] w-full rounded-xl border border-[#1C1510]/15 bg-[#F6F0E6] px-3.5 py-2.5 font-mono-tabular text-sm text-[#1C1510] placeholder:text-[#8E7D6E] focus:border-[#B8863B] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-[#B8863B]/30 bg-[#F6F0E6] p-3 text-xs text-[#5A493C]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8B4425]" />
            <span>
              Resume text and API keys remain in session memory only.
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] cursor-pointer rounded-full border border-[#1C1510]/15 px-5 py-2 text-xs font-medium text-[#5A493C] transition hover:bg-[#EDE3D2] hover:text-[#1C1510]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] cursor-pointer rounded-full bg-[#1C1510] px-5 py-2 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#FAF4E8] transition hover:bg-[#31241B]"
            >
              APPLY ENGINE
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
