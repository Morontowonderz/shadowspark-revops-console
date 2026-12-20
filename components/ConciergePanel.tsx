import React, { useState } from 'react';
import { CONCIERGE_NICHES } from '../constants';
import { generateConciergeReply } from '../services/geminiService';
import { ChatMessage, ConciergeNicheConfig } from '../types';

export const ConciergePanel: React.FC = () => {
  const [selectedNiche, setSelectedNiche] = useState<ConciergeNicheConfig>(
    CONCIERGE_NICHES[0]
  );
  const [input, setInput] = useState<string>(CONCIERGE_NICHES[0].samplePrompt);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectNiche = (niche: ConciergeNicheConfig) => {
    setSelectedNiche(niche);
    setInput(niche.samplePrompt);
    setMessages([]);
    setError(null);
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const result = await generateConciergeReply(selectedNiche, trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.text,
          mode: result.mode,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Gemini Concierge right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        <span>
          <strong className="font-semibold">Sample Data Sandbox:</strong> All
          businesses, quotes, and hold IDs below are sample data. Deterministic
          policy guardrails run before Gemini.
        </span>
        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-100">
          No Paystack · Read-Only Demo
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {CONCIERGE_NICHES.map((niche) => {
          const active = niche.id === selectedNiche.id;
          return (
            <button
              key={niche.id}
              type="button"
              onClick={() => handleSelectNiche(niche)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {niche.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-semibold text-white">
              {selectedNiche.sampleBusiness}
            </h3>
            <p className="text-xs text-slate-400">
              {selectedNiche.guardrailNote}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(selectedNiche.samplePrompt)}
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
          >
            Load Guardrail Test Prompt
          </button>
        </div>

        <div className="mb-4 max-h-80 space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Send a message or click &ldquo;Load Guardrail Test Prompt&rdquo;
              to test deterministic guardrails vs. Gemini 3.5 Flash-Lite.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-xl rounded-xl px-4 py-2.5 text-sm ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-700 bg-slate-800 text-slate-100'
                  }`}
                >
                  {msg.mode && (
                    <span
                      className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        msg.mode === 'guardrail'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-indigo-500/20 text-indigo-300'
                      }`}
                    >
                      {msg.mode === 'guardrail'
                        ? 'Deterministic Guardrail'
                        : 'Gemini 3.5 Flash-Lite'}
                    </span>
                  )}
                  <p className="leading-relaxed">{msg.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSend} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask the sample Revenue Concierge..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Sending...' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
};
