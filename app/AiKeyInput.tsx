"use client";

import { useSyncExternalStore } from "react";

type Provider = "claude" | "openai";

interface Credentials {
  provider: Provider;
  apiKey: string;
}

// Memory only: shared between pages, cleared on reload, never written to browser storage.
const EMPTY: Credentials = { provider: "claude", apiKey: "" };
let current = EMPTY;
const listeners = new Set<() => void>();

function update(next: Credentials) {
  current = next;
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useCredentials() {
  return useSyncExternalStore(subscribe, () => current, () => EMPTY);
}

export function useAiKey() {
  const { provider, apiKey } = useCredentials();
  const key = apiKey.trim();
  return {
    hasKey: key !== "",
    aiHeaders: { "X-AI-Provider": provider, "X-AI-Key": key },
  };
}

export default function AiKeyInput() {
  const { provider, apiKey } = useCredentials();

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="ai-provider" className="text-xs font-medium text-gray-300">
          Your AI key
        </label>
        <select
          id="ai-provider"
          value={provider}
          onChange={(e) => update({ provider: e.target.value as Provider, apiKey: "" })}
          className="rounded border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-white placeholder-gray-600"
        >
          <option value="claude">Anthropic</option>
          <option value="openai">OpenAI</option>
        </select>
        <input
          type="password"
          aria-label="AI API key"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          onChange={(e) => update({ provider, apiKey: e.target.value })}
          placeholder="Paste your API key"
          className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm text-white placeholder-gray-600"
        />
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Kept in this tab&apos;s memory and cleared on reload. It is sent through this app&apos;s server to
        your provider with each AI request, and is not stored.
      </p>
    </div>
  );
}
