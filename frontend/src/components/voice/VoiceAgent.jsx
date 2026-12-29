
import { useEffect, useRef, useState } from "react";

import {
  ConversationAgent,
  BrowserAudioInterface,
  InteractionType,
} from "@sarvam/voice-agents-sdk/browser";

const API_BASE_URL = import.meta.env.VITE_API_URL;

const VOICE_AGENT_CONFIG = {
  org_id: "01a2a724-1b1b-7247-9a0c-59663aae7059",
  workspace_id: "01a2a724-1b21-7e5b-8b10-843c8afe0e82",
  app_id: "DoNow-AI-Vo-205d63bc-7cf0",
  user_identifier: "donow-web-test",
  user_identifier_type: "custom",
  interaction_type: InteractionType.CALL,
  input_sample_rate: 16000,
  output_sample_rate: 16000,
  version: "3",
  agent_variables: {
    call_summary: "",
    commitment: "",
    next_task: "",
    obstacle: "",
    user_name: "there",
  },
};

const STATES = {
  idle: ["Ready when you are", "bg-gray-400"],
  connecting: ["Connecting", "bg-amber-500"],
  connected: ["Connected", "bg-emerald-500"],
  listening: ["Listening to you", "bg-emerald-500"],
  speaking: ["DoNow is speaking", "bg-violet-500"],
  error: ["Connection problem", "bg-red-500"],
};

const BARS = 48;

const SILENT = Array.from({ length: BARS }, () => ({
  v: 0,
  out: false,
}));

const clock = (s) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function VoiceAgent() {
  const agentRef = useRef(null);
  const levelRef = useRef({ v: 0, out: false });
  const startedAt = useRef(0);
  const speechEndedAt = useRef(0);
  const scrollRef = useRef(null);

  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [wave, setWave] = useState(SILENT);
  const [transcript, setTranscript] = useState([]);
  const [events, setEvents] = useState([]);
  const [seconds, setSeconds] = useState(0);

  const [stats, setStats] = useState({
    connect: null,
    reply: null,
    interrupts: 0,
  });

  const live = ["connected", "listening", "speaking"].includes(state);
  const busy = live || state === "connecting";

  const log = (name, detail = "") => {
    const at = startedAt.current
      ? (Date.now() - startedAt.current) / 1000
      : 0;

    setEvents((list) =>
      [
        {
          id: crypto.randomUUID(),
          at,
          name,
          detail,
        },
        ...list,
      ].slice(0, 100),
    );
  };

  // Audio visualizer
  useEffect(() => {
    if (!live) return;

    const id = setInterval(() => {
      setWave((w) => [...w.slice(1), levelRef.current]);

      levelRef.current = {
        ...levelRef.current,
        v: 0,
      };

      setSeconds((Date.now() - startedAt.current) / 1000);
    }, 80);

    return () => clearInterval(id);
  }, [live]);

  // Auto-scroll transcript
  useEffect(() => {
    const el = scrollRef.current;

    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [transcript]);

  // Cleanup
  useEffect(
    () => () => {
      agentRef.current?.stop().catch(console.error);
      agentRef.current = null;
    },
    [],
  );

  const reset = () => {
    agentRef.current = null;
    setState("idle");
    setMuted(false);
    setWave(SILENT);
  };

  // Start voice session
  const startCall = async () => {
    if (agentRef.current) return;

    setError("");
    setTranscript([]);
    setEvents([]);
    setSeconds(0);

    setStats({
      connect: null,
      reply: null,
      interrupts: 0,
    });

    setState("connecting");

    startedAt.current = Date.now();
    speechEndedAt.current = 0;

    let agent;

    try {
      agent = new ConversationAgent({
        apiKey: "backend-proxy",
        baseUrl: `${API_BASE_URL}/voice-agent/`,
        config: VOICE_AGENT_CONFIG,
        audioInterface: new BrowserAudioInterface(),

        stateCallback: (next) => {
          if (agentRef.current !== agent) return;

          setState(String(next));
          log("state", String(next));

          if (next === "speaking" && speechEndedAt.current) {
            const reply = Date.now() - speechEndedAt.current;

            speechEndedAt.current = 0;

            setStats((s) => ({
              ...s,
              reply,
            }));
          }
        },

        audioLevelCallback: ({ direction, rms }) => {
          const v = Math.min(1, Math.sqrt(rms) * 2);

          if (v >= levelRef.current.v) {
            levelRef.current = {
              v,
              out: direction === "output",
            };
          }
        },

        transcriptCallback: async ({ role, content }) => {
          if (agentRef.current !== agent) return;

          setTranscript((t) => [
            ...t,
            {
              id: crypto.randomUUID(),
              role,
              content,
            },
          ]);
        },

        eventCallback: async (event) => {
          if (agentRef.current !== agent) return;

          const { type, timestamp, origin, ...data } = event;

          const name = type.split(".").pop();

          if (name === "ping") return;

          if (name === "user_speech_end") {
            speechEndedAt.current = Date.now();
          }

          if (name === "user_interrupt") {
            setStats((s) => ({
              ...s,
              interrupts: s.interrupts + 1,
            }));
          }

          log(
            name,
            Object.keys(data).length ? JSON.stringify(data) : "",
          );
        },

        endCallback: async () => {
          if (agentRef.current !== agent) return;

          log("session ended");
          reset();
        },
      });

      agentRef.current = agent;

      await agent.start();

      const connected = await agent.waitForConnect(10);

      if (agentRef.current !== agent) return;

      if (!connected) {
        throw new Error("Connection timed out. Please try again.");
      }

      setStats((s) => ({
        ...s,
        connect: Date.now() - startedAt.current,
      }));
    } catch (err) {
      if (agent && agentRef.current !== agent) return;

      console.error("Voice Agent Error:", err);

      agentRef.current = null;

      await agent?.stop().catch(console.error);

      reset();

      setState("error");

      setError(
        err?.message || "Unable to connect to the voice assistant.",
      );

      log("error", err?.message);
    }
  };

  // End voice session
  const endCall = async () => {
    const agent = agentRef.current;

    if (!agent) return;

    log("you ended the session");

    reset();

    try {
      await agent.stop();
    } catch (err) {
      console.error("Error ending call:", err);
      setError("Unable to end the voice session.");
    }
  };

  // Mute / unmute
  const toggleMute = () => {
    const agent = agentRef.current;

    if (!agent) return;

    muted ? agent.unmute() : agent.mute();

    setMuted(!muted);

    log(muted ? "microphone on" : "microphone muted");
  };

  const [label, dot] = STATES[state] || [state, "bg-gray-400"];

  const metrics = [
    ["Call time", clock(seconds)],
    [
      "Time to connect",
      stats.connect === null
        ? "–"
        : `${(stats.connect / 1000).toFixed(1)} s`,
    ],
    [
      "Last reply delay",
      stats.reply === null
        ? "–"
        : `${(stats.reply / 1000).toFixed(1)} s`,
    ],
    ["Interruptions", stats.interrupts],
  ];

  // Theme-independent shared styles
  const panel =
    "rounded-2xl border border-[var(--border)] " +
    "bg-[var(--surface)] text-[var(--text-primary)] " +
    "shadow-sm transition-colors duration-300";

  const button =
    "inline-flex items-center justify-center gap-2 rounded-full " +
    "px-6 py-3 text-sm font-semibold transition-all duration-200 " +
    "focus-visible:outline-none focus-visible:ring-2 " +
    "focus-visible:ring-violet-500 focus-visible:ring-offset-2 " +
    "disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <main className="min-h-full w-full bg-[var(--background)] px-3 py-5 text-[var(--text-primary)] transition-colors duration-300 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-5">

        {/* Page heading */}
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-violet-500">
              DoNow AI
            </p>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Voice Companion
            </h1>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Turn your intentions into action through conversation.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm shadow-sm">
            <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />

            <span className="font-medium">{label}</span>

            {muted && (
              <span className="text-[var(--text-muted)]">
                · Mic muted
              </span>
            )}
          </div>
        </header>

        {/* Main voice panel */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-colors duration-300 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

          <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />

          <div className="relative">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600 text-2xl text-white shadow-lg shadow-violet-600/20">
                <span aria-hidden="true">✦</span>
              </div>

              <h2 className="text-xl font-bold sm:text-2xl">
                What are we getting done today?
              </h2>

              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
                Talk naturally with your DoNow companion. Discuss your
                priorities, overcome blockers, and commit to your next task.
              </p>
            </div>

            {/* Audio visualizer */}
            <div
              aria-hidden="true"
              className="mx-auto my-9 flex h-28 w-full max-w-2xl items-center justify-center gap-[3px] overflow-hidden"
            >
              {wave.map((bar, i) => (
                <span
                  key={i}
                  className={`min-w-0 flex-1 rounded-full transition-[height] duration-100 ${
                    bar.out ? "bg-violet-500" : "bg-emerald-500"
                  }`}
                  style={{
                    height: `${4 + bar.v * 96}%`,
                    opacity: 0.35 + bar.v * 0.65,
                  }}
                />
              ))}
            </div>

            {/* Visualizer legend */}
            <div className="mb-7 flex flex-wrap justify-center gap-5 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Your voice
              </span>

              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                DoNow AI
              </span>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="mx-auto mb-5 max-w-xl rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500"
              >
                {error}
              </div>
            )}

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!busy ? (
                <button
                  onClick={startCall}
                  className={`${button} bg-violet-600 text-white shadow-lg shadow-violet-600/20 hover:bg-violet-700`}
                >
                  <span aria-hidden="true">🎙</span>
                  Start session
                </button>
              ) : (
                <>
                  <button
                    onClick={toggleMute}
                    disabled={!live}
                    aria-pressed={muted}
                    className={`${button} border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-violet-500/40`}
                  >
                    {muted ? "Unmute microphone" : "Mute microphone"}
                  </button>

                  <button
  onClick={endCall}
  className={`${button} border border-violet-500/30 bg-violet-500/10 text-violet-600 shadow-sm hover:bg-violet-500/20 dark:text-violet-400`}
>
  End session
</button>
                </>
              )}
            </div>

            <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
              {state === "connecting"
                ? "Establishing a secure connection..."
                : live
                  ? "Your voice session is active."
                  : "Start a session whenever you're ready."}
            </p>
          </div>
        </section>

        {/* Session metrics */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {metrics.map(([name, value]) => (
            <div key={name} className={`${panel} p-4 sm:p-5`}>
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {name}
              </p>

              <p className="mt-2 text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
                {value}
              </p>
            </div>
          ))}
        </section>

        {/* Conversation and activity */}
        <section className="grid gap-5 lg:grid-cols-5">

          {/* Conversation */}
          <div className={`${panel} min-w-0 p-4 sm:p-5 lg:col-span-3`}>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  Conversation
                </h3>

                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Live conversation transcript
                </p>
              </div>

              <span className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-500">
                {transcript.length} messages
              </span>
            </div>

            <div
              ref={scrollRef}
              aria-live="polite"
              className="h-80 space-y-4 overflow-y-auto rounded-xl bg-[var(--surface-secondary)]/70 p-3 sm:p-4"
            >
              {!transcript.length && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/10 text-xl">
                    💬
                  </div>

                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Your conversation starts here
                  </p>

                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Start a voice session to see messages.
                  </p>
                </div>
              )}

              {transcript.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${
                    m.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "rounded-br-sm bg-violet-600 text-white"
                        : "rounded-bl-sm border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                      {m.role === "user" ? "You" : "DoNow AI"}
                    </p>

                    <p className="whitespace-pre-wrap break-words">
                      {m.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Activity log */}
          <div className={`${panel} min-w-0 p-4 sm:p-5 lg:col-span-2`}>
            <div className="mb-4">
              <h3 className="font-semibold">
                Activity log
              </h3>

              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Technical session events
              </p>
            </div>

            <ol className="h-80 space-y-3 overflow-y-auto pr-1">
              {!events.length && (
                <li className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-secondary)] text-xl">
                    ◷
                  </div>

                  <p className="text-sm text-[var(--text-secondary)]">
                    No activity yet
                  </p>

                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Session events will appear here.
                  </p>
                </li>
              )}

              {events.map((e) => (
                <li
                  key={e.id}
                  className="flex min-w-0 gap-3 border-b border-[var(--border)] pb-3 last:border-0"
                >
                  <span className="shrink-0 pt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {clock(e.at)}
                  </span>

                  <div className="min-w-0">
                    <p className="text-xs font-semibold capitalize text-[var(--text-primary)]">
                      {e.name.replaceAll("_", " ")}
                    </p>

                    {e.detail && (
                      <p className="mt-1 break-all text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {e.detail}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Footer */}
        <footer className="pb-4 pt-1 text-center text-xs text-[var(--text-muted)]">
          DoNow AI · Voice Companion
        </footer>
      </div>
    </main>
  );
}
