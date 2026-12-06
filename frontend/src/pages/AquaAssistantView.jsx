import { useState } from "react";
import { Bot, Languages, Loader2, Send, Sparkles, User } from "lucide-react";
import { Panel, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const PROMPTS_BY_LANG = {
  en: [
    "Which zone has the highest leakage risk?",
    "What is the predicted water demand?",
    "Which areas may face water shortages?",
    "Explain the latest anomaly.",
    "What preventive action should be considered?",
    "Compare water supply and demand.",
  ],
  kn: [
    "ಯಾವ ವಲಯದಲ್ಲಿ ಪೈಪ್ ಸೋರಿಕೆ ಅಪಾಯ ಹೆಚ್ಚು?",
    "ಮುಂದಿನ 7 ದಿನಗಳಲ್ಲಿ ನೀರಿನ ಕೊರತೆ ಎಲ್ಲಿದೆ?",
    "ನೀರು ಉಳಿತಾಯ ಸಲಹೆಗಳನ್ನು ತಿಳಿಸಿ.",
  ],
  hi: [
    "किस क्षेत्र में पाइप रिसाव का जोखिम सबसे अधिक है?",
    "अगले 7 दिनों में पानी की कमी कहाँ हो सकती है?",
    "जल संरक्षण के उपाय बताएं।",
  ],
};

const LANG_OPTIONS = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
];

export default function AquaAssistantView() {
  const [language, setLanguage] = useState("en");
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      source: "system",
      text: "Hello! I am AQUA ASSISTANT (English / ಕನ್ನಡ / हिन्दी). Responses clearly distinguish simulated dashboard telemetry from AI-generated estimates.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function sendQuestion(questionText) {
    const q = questionText.trim();
    if (q.length < 2 || loading) return;

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: q }]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.askAssistant(q, language);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          source: `${res.source} (${res.language})`,
          text: res.answer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", source: "error", text: err.message || "Assistant error." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <SimulatedBanner text="AQUA ASSISTANT: Answers strictly from backend simulated zone data via Gemini (when configured) or deterministic fallback. Supports English, Kannada, and Hindi." />

      <Panel className="flex flex-col h-[580px]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9EFEC] pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#171D22] text-[#B5F36D]">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#171D22]">AQUA ASSISTANT</h2>
              <p className="text-[11px] text-[#64716C]">Multilingual Water Copilot • English, ಕನ್ನಡ, हिन्दी</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            <select
              aria-label="Assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-1.5 text-xs font-semibold text-[#171D22]"
            >
              {LANG_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#EAF7F5] border border-[#CBEAE5] px-3 py-1 text-[11px] font-semibold text-[#164E52]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Backend Grounded
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {(PROMPTS_BY_LANG[language] || PROMPTS_BY_LANG.en).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendQuestion(q)}
              disabled={loading}
              className="rounded-full border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-1 text-[11px] font-medium text-[#171D22] hover:bg-[#B5F36D] transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Conversation history"
          className="flex-1 overflow-y-auto space-y-3 pr-1"
        >
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "assistant" && (
                <div className="h-7 w-7 shrink-0 rounded-lg bg-[#171D22] text-[#B5F36D] flex items-center justify-center mt-0.5">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#B5F36D] text-[#171D22] font-semibold"
                    : "bg-[#F5F7F6] text-[#171D22] border border-[#E9EFEC]"
                }`}
              >
                <span className="sr-only">{m.role === "user" ? "You asked: " : "AQUA ASSISTANT replied: "}</span>
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.source && m.source !== "system" && <div className="mt-1.5 text-[10px] text-[#64716C]">Source: {m.source}</div>}
              </div>
              {m.role === "user" && (
                <div className="h-7 w-7 shrink-0 rounded-lg bg-[#EAF7F5] text-[#164E52] flex items-center justify-center mt-0.5">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div role="status" className="flex items-center gap-2 text-xs text-[#46534E]">
              <Loader2 className="h-4 w-4 animate-spin text-[#164E52]" aria-hidden="true" />
              AQUA ASSISTANT is analyzing current zone telemetry...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="mt-4 flex gap-2 border-t border-[#E9EFEC] pt-3"
        >
          <label htmlFor="assistant-question-input" className="sr-only">
            Ask AQUA ASSISTANT in English, Kannada, or Hindi
          </label>
          <input
            id="assistant-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about leaks, demand forecasts, or water conservation..."
            minLength={2}
            maxLength={500}
            className="flex-1 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3.5 py-2.5 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </button>
        </form>
      </Panel>
    </div>
  );
}
