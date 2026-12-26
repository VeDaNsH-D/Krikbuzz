import { type FormEvent, useState } from "react";
import { api, ApiError } from "../api";

interface AskTabProps {
  matchId: string;
}

const QUICK_QUESTIONS = [
  "Who is the top scorer?",
  "Who took the most wickets?",
  "What is the current score and run rate?",
  "How many extras have been conceded?",
  "What was the last ball?",
  "What is the weather tomorrow?",
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function AskTab({ matchId }: AskTabProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ text: string; source: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const voiceSupported = Boolean(typeof window !== "undefined" && getSpeechCtor());

  async function submitQuestion(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.askMatch(matchId, trimmed);
      setAnswer({ text: res.answer, source: res.source });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach match assistant");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(question);
  }

  function handleVoiceAsk() {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setError("Voice input is not supported in this browser.");
      return;
    }
    setError(null);
    const recognition = new Ctor();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuestion(transcript);
        void submitQuestion(transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setError("Could not capture voice. Check microphone permission and try again.");
    };
    recognition.onend = () => {
      setListening(false);
    };

    setListening(true);
    recognition.start();
  }

  return (
    <div>
      <p className="muted" style={{ fontSize: "0.8rem", marginTop: 0 }}>
        Grounded strictly in this match&apos;s stored ball-by-ball stats. Questions
        outside the data are refused instead of guessed.
      </p>

      <div className="chip-row">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="chip"
            onClick={() => {
              setQuestion(q);
              void submitQuestion(q);
            }}
          >
            {q}
          </button>
        ))}
      </div>

      <form className="ask-form" onSubmit={handleSubmit}>
        <label htmlFor="ask-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-input"
          className="input"
          type="text"
          placeholder="Ask about scorers, wickets, extras..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        {voiceSupported && (
          <button
            type="button"
            className={`btn ${listening ? "btn-danger" : ""}`}
            aria-label={listening ? "Listening for voice question" : "Ask by voice"}
            title="Voice Ask the match"
            onClick={handleVoiceAsk}
            disabled={loading}
          >
            {listening ? "●" : "Mic"}
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "..." : "Ask"}
        </button>
      </form>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "0.75rem" }}>
          {error}
        </div>
      )}

      {answer && (
        <div className="answer-box" role="status" aria-live="polite">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: "0.35rem" }}>
            <strong style={{ fontSize: "0.78rem", color: "var(--accent)" }}>
              Verified Match Answer
            </strong>
            <span className="badge">{answer.source}</span>
          </div>
          <div>{answer.text}</div>
        </div>
      )}
    </div>
  );
}
