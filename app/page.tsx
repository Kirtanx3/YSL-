"use client";

import { useEffect, useRef, useState } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const MODELS = [
  { id: "gemma-4-26b-a4b-it", label: "Gemma 4" },
  { id: "kaggle-gpu", label: "Kaggle GPU" },
];

const STARTERS = [
  "Explain how cloud AI works in 3 simple sentences",
  "Write a Python script to scrape weather data",
  "Give me 5 project ideas using Gemma",
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState(MODELS[0].id);
  const [kaggleUrl, setKaggleUrl] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [kaggleStatus, setKaggleStatus] = useState<
    "idle" | "checking" | "online" | "offline"
  >("idle");
  const [kaggleModelName, setKaggleModelName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("ysl_kaggle_url");
    if (saved) setKaggleUrl(saved);
  }, []);

  async function checkKaggleStatus(urlOverride?: string) {
    setKaggleStatus("checking");
    try {
      const targetUrl = (urlOverride ?? kaggleUrl).trim();
      const query = targetUrl ? `?url=${encodeURIComponent(targetUrl)}` : "";
      const res = await fetch(`/api/kaggle-status${query}`);
      const data = await res.json();
      if (data?.online) {
        setKaggleStatus("online");
        setKaggleModelName(data.model || null);
      } else {
        setKaggleStatus("offline");
        setKaggleModelName(null);
      }
    } catch {
      setKaggleStatus("offline");
      setKaggleModelName(null);
    }
  }

  useEffect(() => {
    if (model === "kaggle-gpu") {
      checkKaggleStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content || isLoading) return;

    setError(null);
    const nextMessages: Message[] = [...messages, { role: "user", content }];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    if (!text) setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          model,
          ...(model === "kaggle-gpu" ? { kaggleUrl } : {}),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream received.");

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: accumulated,
          };
          return updated;
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              AI
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-100">
                YSL Cloud AI
              </h1>
              <p className="text-xs text-zinc-400">
                Powered by Google AI Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
              {MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModel(m.id)}
                  disabled={isLoading}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    model === m.id
                      ? "bg-indigo-600 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {messages.length > 0 && (
              <button
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                disabled={isLoading}
                className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-200"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        {model === "kaggle-gpu" && (
          <div className="border-t border-zinc-800/80 bg-zinc-900/60">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
              <div className="flex items-center gap-2">
                {kaggleStatus === "checking" && (
                  <span className="text-zinc-400">
                    Checking Kaggle GPU server...
                  </span>
                )}
                {kaggleStatus === "online" && (
                  <span className="flex items-center gap-1.5 text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Server is online
                    {kaggleModelName ? ` (${kaggleModelName})` : ""}
                  </span>
                )}
                {kaggleStatus === "offline" && (
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Server is offline
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => checkKaggleStatus()}
                  className="rounded-md border border-zinc-700 px-2 py-0.5 text-zinc-300 hover:bg-zinc-800"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlInput((v) => !v)}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  {showUrlInput ? "Hide URL" : "Custom URL"}
                </button>
              </div>
            </div>

            {showUrlInput && (
              <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-2 text-xs">
                <input
                  type="url"
                  value={kaggleUrl}
                  onChange={(e) => {
                    setKaggleUrl(e.target.value);
                    localStorage.setItem("ysl_kaggle_url", e.target.value);
                  }}
                  placeholder="Optional: paste new https://....trycloudflare.com URL"
                  className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => checkKaggleStatus(kaggleUrl)}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-500"
                >
                  Connect
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Chat Area */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
              Ask anything
            </h2>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              Running open-weights Gemma &amp; Gemini models in the cloud — no
              local GPU required.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {STARTERS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2 text-left text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "border border-zinc-800 bg-zinc-900 text-zinc-100"
                  }`}
                >
                  {msg.content || (
                    <span className="inline-block animate-pulse text-zinc-400">
                      Thinking...
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-900/60 bg-red-950/40 px-4 py-3 text-xs text-red-300">
            <strong>Error:</strong> {error}
          </div>
        )}
      </main>

      {/* Input Bar */}
      <footer className="sticky bottom-0 border-t border-zinc-800 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-end gap-2 px-4 py-3">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message Cloud AI... (Enter to send, Shift+Enter for new line)"
            className="max-h-40 min-h-[44px] flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
          />
          <button
            onClick={() => sendMessage()}
            disabled={isLoading || !input.trim()}
            className="h-[44px] rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? "..." : "Send"}
          </button>
        </div>
      </footer>
    </div>
  );
}
