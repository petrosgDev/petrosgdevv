'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  MessagesSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { usePortfolio } from '@/components/PortfolioContext';
import type {
  AssistantHistoryTurn,
  AssistantLink,
  AssistantReply,
} from '@/lib/portfolioAssistant';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  links?: AssistantLink[];
  followUps?: string[];
  mode?: 'llm' | 'portfolio-engine';
  offTopic?: boolean;
  isError?: boolean;
  retryQuestion?: string;
}

const STARTER_GROUPS = [
  {
    label: 'Hiring & Fit',
    prompts: [
      'Should I hire him?',
      'What is his good side vs limitations?',
    ],
  },
  {
    label: 'Engineering',
    prompts: [
      'Compare his backend & database work',
      'What C++ & Java desktop systems has he built?',
    ],
  },
  {
    label: 'Deep Dives',
    prompts: [
      'What challenges did Aman Pay solve?',
      'Explain Event Hub architecture',
    ],
  },
] as const;

function renderInlineEmphasis(text: string): React.ReactNode {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  if (segments.length === 1) return text;
  return segments.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={`em-${idx}`}
          className="font-semibold text-[#1A1A1A] dark:text-[#F0F0EE]"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`tx-${idx}`}>{part}</React.Fragment>;
  });
}

function FormattedAssistantContent({ content }: { content: string }) {
  const blocks = content.split('\n');

  return (
    <div className="space-y-1.5 text-[12.5px] leading-[1.6] text-[#2A2A2A] dark:text-[#D4D4D0]">
      {blocks.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`sp-${index}`} className="h-1" aria-hidden="true" />;
        }

        // Markdown heading fallback ("## Title" or "### Title")
        if (/^#{1,4}\s+/.test(line)) {
          return (
            <p
              key={`mhd-${index}`}
              className="pt-1 first:pt-0 text-[12px] font-semibold tracking-[-0.01em] text-[#1A1A1A] dark:text-[#F0F0EE]"
            >
              {line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '')}
            </p>
          );
        }

        // Bullet line: "• Label: body", "- body", or "* body"
        if (line.startsWith('• ') || line.startsWith('- ') || line.startsWith('* ')) {
          const isNested = rawLine.startsWith('  - ') || rawLine.startsWith('  • ');
          const body = line.replace(/^[•*-]\s+/, '');
          const cleanBody = body.replace(/^\*\*([^*]+)\*\*/, '$1');
          const colonIdx = cleanBody.indexOf(':');
          const hasLeadLabel =
            !body.startsWith('**') && colonIdx > 0 && colonIdx <= 42;

          return (
            <div
              key={`bl-${index}`}
              className={`flex items-start gap-2 ${isNested ? 'pl-3.5 text-[12px]' : ''}`}
            >
              <span
                className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#1A1A1A]/55 dark:bg-[#F0F0EE]/55"
                aria-hidden="true"
              />
              <span>
                {hasLeadLabel ? (
                  <>
                    <strong className="font-semibold text-[#1A1A1A] dark:text-[#F0F0EE]">
                      {body.slice(0, colonIdx + 1)}
                    </strong>
                    {renderInlineEmphasis(body.slice(colonIdx + 1))}
                  </>
                ) : (
                  renderInlineEmphasis(body)
                )}
              </span>
            </div>
          );
        }

        // Section title ending with ":" (excluding URLs like "https:")
        if (line.endsWith(':') && !/^https?:/i.test(line) && line.length < 85) {
          return (
            <p
              key={`hd-${index}`}
              className="pt-1 first:pt-0 text-[12px] font-semibold tracking-[-0.01em] text-[#1A1A1A] dark:text-[#F0F0EE]"
            >
              {line.slice(0, -1).replace(/\*\*/g, '')}
            </p>
          );
        }

        return (
          <p key={`tx-${index}`} className="text-[#2A2A2A] dark:text-[#D4D4D0]">
            {renderInlineEmphasis(line)}
          </p>
        );
      })}
    </div>
  );
}

export function PortfolioAssistant() {
  const { data } = usePortfolio();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const magnetX = useMotionValue(0);
  const magnetY = useMotionValue(0);
  const springX = useSpring(magnetX, { stiffness: 320, damping: 22, mass: 0.5 });
  const springY = useSpring(magnetY, { stiffness: 320, damping: 22, mass: 0.5 });

  const handleTriggerPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    el.style.setProperty('--spot-x', `${x.toFixed(1)}px`);
    el.style.setProperty('--spot-y', `${y.toFixed(1)}px`);
    el.style.setProperty('--spot-opacity', '1');
    const dx = ((x / rect.width) - 0.5) * 9;
    const dy = ((y / rect.height) - 0.5) * 9;
    magnetX.set(dx);
    magnetY.set(dy);
  };

  const handleTriggerPointerLeave = () => {
    const el = triggerRef.current;
    if (!el) return;
    el.style.setProperty('--spot-opacity', '0');
    magnetX.set(0);
    magnetY.set(0);
  };

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [turns, loading, open]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard write unavailable in non-secure context
    }
  };

  const askQuestion = async (rawQuestion: string, options?: { isRetry?: boolean }) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const cleanPreviousTurns = options?.isRetry
      ? turns.filter((t, idx) => !(idx === turns.length - 1 && t.isError))
      : turns;

    const historySnapshot: AssistantHistoryTurn[] = cleanPreviousTurns
      .filter((t) => !t.isError)
      .map((t) => ({
        role: t.role,
        content: t.content,
      }));

    if (options?.isRetry) {
      setTurns(cleanPreviousTurns);
    } else {
      const userTurn: ChatTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: question,
      };
      setTurns((prev) => [...prev, userTurn]);
    }

    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: historySnapshot,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | (AssistantReply & { error?: string })
        | null;

      if (!res.ok || !payload || typeof payload.answer !== 'string') {
        const errorMessage =
          payload?.error ||
          'Unable to get an answer right now. Please try again in a moment.';
        setTurns((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: errorMessage,
            isError: true,
            retryQuestion: question,
          },
        ]);
        return;
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: payload.answer,
          links: payload.links,
          followUps: payload.followUps,
          mode: payload.mode,
          offTopic: Boolean(payload.offTopic),
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            'Could not reach the assistant right now. Check your connection and try again.',
          isError: true,
          retryQuestion: question,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void askQuestion(input);
  };

  const latestAssistantId =
    [...turns].reverse().find((t) => t.role === 'assistant')?.id ?? null;

  return (
    <div className="no-print">
      <AnimatePresence mode="wait">
        {!open ? (
          <motion.button
            key="assistant-trigger"
            ref={triggerRef}
            type="button"
            onClick={() => {
              magnetX.set(0);
              magnetY.set(0);
              setOpen(true);
            }}
            onPointerMove={handleTriggerPointerMove}
            onPointerLeave={handleTriggerPointerLeave}
            initial={{ opacity: 0, y: 16, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.85 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            style={{ x: springX, y: springY }}
            transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.7 }}
            aria-label={`Ask questions about ${data.SITE_PROFILE.fullName}`}
            className="group fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/[0.18] dark:border-black/[0.14] bg-[#141413] dark:bg-[#F3F3F0] text-[#F7F7F5] dark:text-[#111110] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_34px_rgba(0,0,0,0.26)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_34px_rgba(0,0,0,0.52)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_20px_44px_rgba(0,0,0,0.34)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_20px_44px_rgba(0,0,0,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] dark:focus-visible:ring-[#F0F0EE] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FDFCFB] dark:focus-visible:ring-offset-[#0D0E10] transition-shadow duration-300 cursor-pointer"
          >
            {/* Precision rotating dashed orbital bezel */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full border border-dashed border-black/[0.2] dark:border-white/[0.22] scale-95 opacity-80 motion-safe:group-hover:rotate-45 group-hover:scale-105 group-hover:opacity-100 group-hover:border-black/[0.34] dark:group-hover:border-white/[0.38] transition-all duration-500 ease-out"
            />

            {/* Recessed inner hardware ring */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[4px] rounded-full border border-white/[0.12] dark:border-black/[0.1] group-hover:border-white/[0.24] dark:group-hover:border-black/[0.2] transition-colors duration-300"
            />

            {/* Clipped inner circular surface for specular spotlight & glass sweep */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
            >
              <span className="absolute inset-0 rounded-full opacity-[var(--spot-opacity,0)] bg-[radial-gradient(64px_circle_at_var(--spot-x,50%)_var(--spot-y,50%),rgba(255,255,255,0.28),transparent_70%)] dark:bg-[radial-gradient(64px_circle_at_var(--spot-x,50%)_var(--spot-y,50%),rgba(0,0,0,0.14),transparent_70%)] transition-opacity duration-200" />
              <span className="absolute inset-y-0 -left-full w-full -skew-x-20 bg-gradient-to-r from-transparent via-white/[0.2] dark:via-black/[0.1] to-transparent opacity-0 group-hover:opacity-100 motion-safe:group-hover:translate-x-[260%] transition-all duration-700 ease-out" />
            </span>

            {/* Floating side caption revealed cleanly on hover or keyboard focus */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-full mr-4 hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-black/[0.09] dark:border-white/[0.12] bg-white/95 dark:bg-[#17181A]/95 px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-[#1A1A1A] dark:text-[#F0F0EE] shadow-[0_10px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.55)] backdrop-blur-xl opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-200 ease-out"
            >
              <span>Ask about {data.SITE_PROFILE.fullName.split(' ')[0]}</span>
            </span>

            {/* Interactive icon morph: dual-dialogue icon at rest, crisp ArrowUpRight on hover */}
            <span
              aria-hidden="true"
              className="relative z-10 inline-flex h-5 w-5 items-center justify-center"
            >
              <MessagesSquare
                className="h-[19px] w-[19px] stroke-[1.85] motion-safe:group-hover:scale-75 group-hover:opacity-0 motion-safe:group-hover:-rotate-12 transition-all duration-200 ease-out"
                aria-hidden="true"
              />
              <ArrowUpRight
                className="absolute h-[20px] w-[20px] stroke-[2] scale-75 opacity-0 -rotate-12 motion-safe:group-hover:scale-100 group-hover:opacity-100 motion-safe:group-hover:rotate-0 transition-all duration-200 ease-out"
                aria-hidden="true"
              />
            </span>
          </motion.button>
        ) : (
          <motion.section
            key="assistant-dialog"
            role="dialog"
            aria-modal="false"
            aria-label={`Q&A Assistant for ${data.SITE_PROFILE.fullName}`}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30, mass: 0.75 }}
            className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[412px] max-h-[min(76vh,580px)] flex flex-col rounded-2xl border border-[#EAEAEA] dark:border-[#242422] bg-white dark:bg-[#111110] shadow-[0_24px_60px_rgba(0,0,0,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.72)] overflow-hidden"
          >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#EAEAEA] dark:border-[#222220] px-4 py-3 shrink-0">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#666666] dark:text-[#9A9A96]">
                Portfolio Q&amp;A
              </p>
              <p className="text-[13.5px] font-semibold text-[#1A1A1A] dark:text-[#F0F0EE] truncate">
                {data.SITE_PROFILE.fullName}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {turns.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setTurns([])}
                  aria-label="Reset conversation"
                  title="New conversation"
                  className="group inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-black/[0.08] dark:border-white/[0.11] bg-[#F4F4F2] dark:bg-[#1C1C1A] px-2.5 text-[11.5px] font-medium tracking-[-0.01em] text-[#3A3A38] dark:text-[#D4D4CF] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.35)] hover:bg-[#EAEAE7] dark:hover:bg-[#272724] hover:text-[#111110] dark:hover:text-white hover:border-black/[0.15] dark:hover:border-white/[0.18] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] dark:focus-visible:ring-[#F0F0EE] focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#111110] transition-all duration-150 cursor-pointer"
                >
                  <RotateCcw
                    className="h-3 w-3 opacity-80 group-hover:opacity-100 motion-safe:group-hover:-rotate-45 transition-transform duration-200"
                    aria-hidden="true"
                  />
                  <span>Reset</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Q&A assistant"
                title="Close (Esc)"
                className="group inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.11] bg-[#F4F4F2] dark:bg-[#1C1C1A] text-[#3A3A38] dark:text-[#D4D4CF] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.35)] hover:bg-[#1A1A1A] dark:hover:bg-[#F0F0EE] hover:text-white dark:hover:text-[#0A0A0A] hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] dark:focus-visible:ring-[#F0F0EE] focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#111110] transition-all duration-150 cursor-pointer"
              >
                <X
                  className="h-3.5 w-3.5 motion-safe:group-hover:rotate-90 transition-transform duration-200"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Body — native scrollbar hidden cleanly via .no-scrollbar */}
          <div
            ref={scrollRef}
            className="no-scrollbar overscroll-contain flex-1 overflow-y-auto px-4 py-4 space-y-4"
          >
            {turns.length === 0 ? (
              <div className="space-y-4">
                <p className="text-[12.5px] leading-relaxed text-[#555553] dark:text-[#A3A6AB]">
                  Ask critical hiring questions, compare strengths vs limitations, or drill into{' '}
                  {data.SITE_PROFILE.fullName}&apos;s architecture, backend stack, and follow-ups.
                </p>

                <div className="space-y-3">
                  {STARTER_GROUPS.map((group) => (
                    <div key={group.label} className="space-y-1.5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#777773] dark:text-[#8E8E88]">
                        {group.label}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {group.prompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void askQuestion(prompt)}
                            className="rounded-xl border border-[#EAEAEA] dark:border-[#242422] bg-[#FAFAFA] dark:bg-[#161615] px-3 py-1.5 text-left text-[12px] text-[#1A1A1A] dark:text-[#F0F0EE] hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] hover:bg-white dark:hover:bg-[#1B1B19] transition-colors cursor-pointer"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={turn.role === 'user' ? 'flex justify-end' : 'space-y-2.5'}
                >
                  {turn.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#1A1A1A] dark:bg-[#F0F0EE] px-3.5 py-2 text-[12.5px] leading-relaxed text-white dark:text-[#0A0A0A]">
                      {turn.content}
                    </div>
                  ) : turn.isError ? (
                    <div
                      role="alert"
                      className="rounded-2xl rounded-tl-md border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-3 space-y-2"
                    >
                      <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-red-700 dark:text-red-300">
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Assistant Unavailable</span>
                      </div>
                      <p className="text-[12.5px] leading-[1.55] text-[#2A2A2A] dark:text-[#E5E5E1]">
                        {turn.content}
                      </p>
                      {turn.retryQuestion ? (
                        <button
                          type="button"
                          onClick={() =>
                            void askQuestion(turn.retryQuestion!, { isRetry: true })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.12] dark:border-white/[0.16] bg-white dark:bg-[#161615] px-3 py-1 text-[11px] font-medium text-[#1A1A1A] dark:text-[#F0F0EE] hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Try again</span>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="group relative rounded-2xl rounded-tl-md border border-[#EAEAEA] dark:border-[#222220] bg-[#FAFAFA] dark:bg-[#161615] px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-black/[0.05] dark:border-white/[0.06]">
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#777773] dark:text-[#8E8E88]">
                            {turn.offTopic
                              ? 'Out of Scope'
                              : turn.mode === 'llm'
                                ? 'AI Answer'
                                : 'Verified Answer'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopy(turn.id, turn.content)}
                            aria-label="Copy answer"
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono text-[#777773] dark:text-[#8E8E88] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors cursor-pointer"
                          >
                            {copiedId === turn.id ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <FormattedAssistantContent content={turn.content} />
                      </div>

                      {turn.links && turn.links.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {turn.links.map((link) =>
                            link.external ? (
                              <a
                                key={link.href}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] dark:border-white/[0.12] px-2.5 py-1 text-[11px] font-medium text-[#1A1A1A] dark:text-[#F0F0EE] hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] transition-colors"
                              >
                                <span>{link.label}</span>
                                <ArrowUpRight className="h-3 w-3 opacity-65" aria-hidden="true" />
                              </a>
                            ) : (
                              <Link
                                key={link.href}
                                href={link.href}
                                onClick={() => setOpen(false)}
                                className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] dark:border-white/[0.12] px-2.5 py-1 text-[11px] font-medium text-[#1A1A1A] dark:text-[#F0F0EE] hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] transition-colors"
                              >
                                <span>{link.label}</span>
                                <ArrowUpRight className="h-3 w-3 opacity-65" aria-hidden="true" />
                              </Link>
                            )
                          )}
                        </div>
                      ) : null}

                      {turn.id === latestAssistantId &&
                      !loading &&
                      turn.followUps &&
                      turn.followUps.length > 0 ? (
                        <div className="pt-0.5 space-y-1.5">
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#777773] dark:text-[#8E8E88]">
                            {turn.offTopic ? 'Try asking about Petros' : 'Follow up'}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {turn.followUps.map((followUp) => (
                              <button
                                key={followUp}
                                type="button"
                                onClick={() => void askQuestion(followUp)}
                                className="rounded-xl border border-dashed border-black/[0.14] dark:border-white/[0.16] px-2.5 py-1 text-left text-[11.5px] text-[#444442] dark:text-[#C4C4BE] hover:border-solid hover:border-[#1A1A1A] dark:hover:border-[#F0F0EE] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors cursor-pointer"
                              >
                                {followUp}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              ))
            )}

            {loading ? (
              <div className="rounded-2xl border border-[#EAEAEA] dark:border-[#222220] bg-[#FAFAFA] dark:bg-[#161615] px-3.5 py-2.5 text-[12px] font-mono text-[#666666] dark:text-[#9A9A96]">
                Thinking...
              </div>
            ) : null}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#EAEAEA] dark:border-[#222220] px-3 py-2.5 shrink-0 bg-white dark:bg-[#111110]"
          >
            <input
              ref={inputRef}
              type="text"
              maxLength={600}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or follow up..."
              aria-label={`Ask a question about ${data.SITE_PROFILE.fullName}`}
              className="h-9 flex-1 rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-transparent px-3.5 text-[12.5px] text-[#1A1A1A] dark:text-[#F0F0EE] placeholder:text-[#666666]/65 dark:placeholder:text-[#9A9A96]/65 focus:outline-none focus:border-[#1A1A1A] dark:focus:border-[#F0F0EE]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] dark:bg-[#F0F0EE] text-white dark:text-[#0A0A0A] hover:opacity-85 disabled:opacity-40 transition-opacity cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
