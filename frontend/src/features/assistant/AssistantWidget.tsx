import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import {
    Activity,
    ArrowUpRight,
    CircleAlert,
    Compass,
    ListChecks,
    Plus,
    Send,
    X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Popover,
    PopoverClose,
    PopoverContent,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";
import type { LocalAiProgress } from "@/features/ai/localAiProtocol";
import { defaultAiService } from "@/features/ai/LocalAiService";
import { getAssistantContext, type AssistantSource } from "./assistantContext";
import { useAiStore, useAssistantEnabled } from "@/features/ai/useAiStore";
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils";

type ContextScope = "board" | "workspace";

type Message = {
    role: "user" | "assistant";
    content: string;
    sources?: AssistantSource[];
    scope: ContextScope;
};

const SUGGESTED_PROMPTS = [
    {
        title: "Open work",
        detail: "A quick read on work in scope",
        prompt: "Summarize the open work in this context",
        icon: ListChecks,
    },
    {
        title: "Focus next",
        detail: "Spot priorities that need attention",
        prompt: "What should I focus on?",
        icon: Compass,
    },
    {
        title: "Find blockers",
        detail: "See blocked work and its context",
        prompt: "Find blocked work",
        icon: CircleAlert,
    },
];
const FOLLOW_UP_PROMPTS: Record<ContextScope, { label: string; prompt: string }[]> = {
    board: [
        {
            label: "Prioritize open items",
            prompt: "Which open items need attention first, based on priority and due dates?",
        },
        {
            label: "Review blockers",
            prompt: "Which items are blocked on this board?",
        },
    ],
    workspace: [
        {
            label: "Review project health",
            prompt: "Which projects need attention based on blocked or overdue work?",
        },
        {
            label: "Review my workload",
            prompt: "Summarize my open workload and identify the biggest risks.",
        },
    ],
};
const MAX_VISIBLE_MESSAGES = 20;

function currentBoardFromPath(pathname: string) {
    const match = pathname.match(/^\/projects\/([^/]+)\/boards\/([^/]+)/);
    if (!match) return undefined;
    return {
        projectId: decodeURIComponent(match[1]),
        boardId: decodeURIComponent(match[2]),
    };
}

function describeProgress(progress: LocalAiProgress): string {
    if (progress.stage === "downloading") {
        return typeof progress.progress === "number"
            ? `Downloading the local model · ${progress.progress}%`
            : "Downloading the local model";
    }
    if (progress.stage === "loading") return "Preparing the local model";
    if (progress.stage === "generating") return "Writing a response";
    if (progress.stage === "validating") return "Checking the response";
    return "Starting the local assistant";
}

function sourceHref(source: AssistantSource): string {
    return `/projects/${encodeURIComponent(source.projectId)}/boards/${encodeURIComponent(source.boardId)}`;
}

function AssistantLogo({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 36 36"
            className={className}
            fill="none"
            aria-hidden="true"
        >
            <path
                d="M18 4.75c-7.35 0-13.25 4.92-13.25 11 0 3.05 1.5 5.82 3.95 7.82l-1.08 5.18 5.63-2.73c1.47.47 3.08.73 4.75.73 7.35 0 13.25-4.92 13.25-11S25.35 4.75 18 4.75Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
            />
            <path
                d="M11.5 17.5h4l2.4-4 3.1 8 2.2-4h2.3"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle cx="27.75" cy="8.25" r="2" fill="currentColor" />
        </svg>
    );
}

export function AssistantWidget() {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const userId = useAuthStore((state) => state.user?.id ?? null);
    const organizationId = useAuthStore((state) => state.user?.organizationId ?? null);
    const enabled = useAssistantEnabled(userId);
    const modelId = useAiStore((state) => state.modelId);
    const location = useLocation();

    if (!isAuthenticated || !userId || !organizationId || !enabled) return null;

    return (
        <AssistantPanel
            key={`${userId}:${organizationId}:${location.pathname}`}
            modelId={modelId}
        />
    );
}

function AssistantPanel({ modelId }: { modelId: string }) {
    const location = useLocation();
    const activeBoard = currentBoardFromPath(location.pathname);
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [scope, setScope] = useState<ContextScope>(
        activeBoard ? "board" : "workspace"
    );
    const [isLoading, setIsLoading] = useState(false);
    const [progressText, setProgressText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [lastPrompt, setLastPrompt] = useState("");
    const abortRef = useRef<AbortController | null>(null);
    const sendingRef = useRef(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ block: "end" });
    }, [messages, isLoading, progressText, error]);

    useEffect(() => () => abortRef.current?.abort(), []);

    async function sendMessage(rawPrompt: string, retry = false) {
        const prompt = rawPrompt.trim();
        if (!prompt || sendingRef.current) return;

        sendingRef.current = true;
        setIsLoading(true);
        setProgressText(
            scope === "board" ? "Gathering board context" : "Gathering workspace context"
        );
        setError(null);
        setLastPrompt(prompt);
        if (!retry) {
            setMessages((current) => [
                ...current.slice(-(MAX_VISIBLE_MESSAGES - 1)),
                { role: "user", content: prompt, scope },
            ]);
        }
        setInput("");

        const previousHistory = messages
            .filter((message) => message.scope === scope)
            .slice(-6)
            .map(({ role, content }) => ({ role, content }));
        const controller = new AbortController();
        abortRef.current = controller;

        try {
            const workspace = await getAssistantContext(
                prompt,
                scope === "board" ? activeBoard : undefined
            );
            if (controller.signal.aborted) return;

            const answer = await defaultAiService.chat(
                prompt,
                workspace.context,
                previousHistory,
                {
                    modelId,
                    signal: controller.signal,
                    onProgress: (progress) => setProgressText(describeProgress(progress)),
                }
            );
            setMessages((current) => [
                ...current.slice(-(MAX_VISIBLE_MESSAGES - 1)),
                { role: "assistant", content: answer, sources: workspace.sources, scope },
            ]);
        } catch (requestError) {
            if (!controller.signal.aborted) {
                setError(
                    requestError instanceof Error
                        ? requestError.message
                        : "The assistant could not respond. Please try again."
                );
            }
        } finally {
            if (abortRef.current === controller) {
                abortRef.current = null;
                sendingRef.current = false;
                setIsLoading(false);
                setProgressText("");
            }
        }
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        void sendMessage(input);
    }

    function cancelRequest() {
        abortRef.current?.abort();
        sendingRef.current = false;
        setIsLoading(false);
        setProgressText("");
    }

    function startNewConversation() {
        if (isLoading) return;
        setMessages([]);
        setInput("");
        setError(null);
        setLastPrompt("");
    }

    function selectScope(nextScope: ContextScope) {
        if (isLoading || messages.length > 0) return;
        setScope(nextScope);
    }

    const canChangeScope = !isLoading && messages.length === 0;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        aria-label="Open FlowForge Assistant"
                        title="Open FlowForge Assistant"
                        className="
                            group fixed right-4 bottom-4 z-40 size-12 rounded-[1.15rem] p-0
                            bg-gradient-to-br from-primary to-primary-hover
                            text-primary-foreground shadow-xl shadow-primary/25
                            ring-1 ring-white/25 transition duration-200
                            hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/35
                            active:translate-y-0 motion-reduce:transition-none
                            sm:right-6 sm:bottom-6
                        "
                    />
                }
            >
                <span
                    aria-hidden="true"
                    className="absolute -inset-1 -z-10 rounded-[1.35rem] bg-primary/20 opacity-70 blur-md transition duration-300 group-hover:opacity-100 motion-reduce:transition-none"
                />
                <span className="absolute inset-0 rounded-[1.15rem] bg-gradient-to-tr from-transparent to-white/20" aria-hidden="true" />
                <AssistantLogo className="relative size-[1.7rem] drop-shadow-sm transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full border-2 border-card bg-primary text-[7px] font-bold leading-none text-primary-foreground shadow-sm">
                    AI
                </span>
                <span
                    aria-hidden="true"
                    className="absolute right-[5px] bottom-[5px] size-1.5 rounded-full border border-primary bg-success"
                />
            </PopoverTrigger>

            <PopoverContent
                side="top"
                align="end"
                sideOffset={14}
                className="
                    isolate flex flex-col gap-0 overflow-hidden rounded-[1.75rem]
                    border border-border/80 bg-card/95 p-0 text-card-foreground
                    shadow-[0_24px_80px_-22px_rgb(0_0_0_/_0.42)] ring-1 ring-foreground/5
                    backdrop-blur-2xl origin-(--transform-origin)
                    data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-2
                    data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0
                    data-closed:slide-out-to-bottom-2 data-closed:zoom-out-95
                    motion-reduce:data-open:animate-none motion-reduce:data-closed:animate-none
                "
                style={{
                    width: "min(26rem, calc(100vw - 1.5rem))",
                    height: "min(34rem, calc(100dvh - 6.5rem))",
                }}
            >
                <header className="relative flex shrink-0 items-start justify-between gap-3 overflow-hidden border-b border-border/80 bg-gradient-to-br from-primary-subtle/65 via-card to-card px-5 py-4">
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-14 -right-10 size-40 rounded-full bg-primary/10 blur-3xl"
                    />
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent"
                    />
                    <div className="relative flex min-w-0 items-center gap-3">
                        <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[1.1rem] bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-md shadow-primary/20 ring-1 ring-white/20">
                            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-tr from-transparent to-white/25" />
                            <AssistantLogo className="relative size-7" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                <PopoverTitle className="text-sm tracking-tight">
                                    FlowForge Assistant
                                </PopoverTitle>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-card/70 px-2 py-1 text-[8px] font-semibold tracking-[0.14em] text-primary uppercase">
                                    <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                                    On-device · private
                                </span>
                            </div>
                            {activeBoard ? (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    <div
                                        role="group"
                                        aria-label="Choose assistant context"
                                        className="inline-flex items-center gap-0.5 rounded-xl border border-border/70 bg-card/60 p-0.5"
                                    >
                                        {([
                                            ["board", "Current board"],
                                            ["workspace", "Workspace"],
                                        ] as const).map(([value, label]) => (
                                            <button
                                                key={value}
                                                type="button"
                                                aria-pressed={scope === value}
                                                disabled={!canChangeScope}
                                                onClick={() => selectScope(value)}
                                                className={cn(
                                                    "rounded-lg px-2.5 py-1 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60",
                                                    scope === value
                                                        ? "bg-card text-primary shadow-sm"
                                                        : "text-muted-foreground hover:text-foreground"
                                                )}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                    {messages.length > 0 ? (
                                        <span className="basis-full text-[9px] text-muted-foreground">
                                            Start a new conversation to change context.
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    </div>
                    <div className="relative flex shrink-0 items-center gap-1">
                        {messages.length > 0 ? (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Start a new conversation"
                                title="New conversation"
                                disabled={isLoading}
                                onClick={startNewConversation}
                                className="rounded-xl border border-border/60 bg-card/70 text-muted-foreground shadow-sm hover:bg-card hover:text-foreground"
                            >
                                <Plus aria-hidden="true" />
                            </Button>
                        ) : null}
                        <PopoverClose
                            render={
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Close assistant"
                                    className="relative rounded-xl border border-border/60 bg-card/70 text-muted-foreground shadow-sm hover:bg-card hover:text-foreground"
                                >
                                    <X aria-hidden="true" />
                                </Button>
                            }
                        />
                    </div>
                </header>

                <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-gradient-to-b from-primary-subtle/10 via-card to-card px-4 py-4">
                    {messages.length === 0 ? (
                        <div className="relative my-auto">
                            <div className="relative mx-auto mb-4 flex size-24 items-center justify-center">
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-1 rounded-full border border-dashed border-primary/25 motion-safe:animate-[spin_24s_linear_infinite] motion-reduce:animate-none"
                                />
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-4 rounded-full border border-primary/15"
                                />
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-4 rounded-[1.75rem] bg-gradient-to-br from-primary/20 via-primary-subtle to-card shadow-[0_12px_42px_-20px_var(--primary)]"
                                />
                                <span className="relative flex size-14 items-center justify-center rounded-[1.25rem] bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-lg shadow-primary/25 ring-4 ring-card">
                                    <AssistantLogo className="size-9" />
                                </span>
                                <span className="absolute top-2 right-3 flex size-6 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm">
                                    <Activity className="size-3" aria-hidden="true" />
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="absolute bottom-3 left-2 size-2 rounded-full bg-primary/70 shadow-[0_0_14px_var(--primary)]"
                                />
                            </div>
                            <p className="text-center text-[10px] font-semibold tracking-[0.2em] text-primary uppercase">
                                Workspace intelligence
                            </p>
                            <h3 className="mx-auto mt-2 max-w-sm text-center text-xl font-semibold leading-tight tracking-[-0.04em] text-foreground">
                                Turn work into
                                <span className="block bg-gradient-to-r from-primary to-primary-hover bg-clip-text text-transparent">
                                    clear next steps.
                                </span>
                            </h3>
                            <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                {SUGGESTED_PROMPTS.map(({ title, detail, prompt, icon: Icon }) => (
                                    <button
                                        key={prompt}
                                        type="button"
                                        onClick={() => void sendMessage(prompt)}
                                        className="
                                            group flex min-h-14 items-center gap-3 rounded-2xl
                                            border border-border/80 bg-card/80 px-3 py-2.5 text-left
                                            shadow-sm shadow-foreground/[0.02] backdrop-blur
                                            transition duration-200 hover:-translate-y-0.5
                                            hover:border-primary/35 hover:bg-primary-subtle/40
                                            hover:shadow-md hover:shadow-primary/5
                                            focus-visible:outline-none focus-visible:ring-[3px]
                                            focus-visible:ring-ring/40 motion-reduce:transition-none
                                            disabled:pointer-events-none disabled:opacity-50
                                        "
                                        disabled={isLoading}
                                    >
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-subtle/70 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                                            <Icon className="size-4" aria-hidden="true" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-foreground">
                                                {title}
                                            </span>
                                            <span className="mt-0.5 block text-[10px] leading-relaxed text-muted-foreground">
                                                {detail}
                                            </span>
                                        </span>
                                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3.5">
                            {messages.map((message, index) => (
                                <div
                                    key={`${message.role}-${index}`}
                                    className={cn(
                                        "flex max-w-[96%] items-end gap-2.5",
                                        message.role === "user"
                                            ? "ml-auto flex-row-reverse"
                                            : "mr-auto"
                                    )}
                                >
                                    {message.role === "assistant" ? (
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-sm">
                                            <AssistantLogo className="size-5" />
                                        </span>
                                    ) : null}
                                    <article
                                        className={cn(
                                            "min-w-0 rounded-2xl px-3.5 py-3 text-sm leading-relaxed shadow-sm",
                                            message.role === "user"
                                                ? "rounded-br-md bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-primary/15"
                                                : "rounded-bl-md border border-border/80 bg-surface-muted/75 text-foreground"
                                        )}
                                    >
                                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                                        {message.role === "assistant" && message.sources && message.sources.length > 0 ? (
                                            <div className="mt-3 border-t border-border/70 pt-2.5">
                                                <p className="mb-2 flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                                                    <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                                                    Related records
                                                </p>
                                                <ul className="flex flex-wrap gap-1.5">
                                                    {message.sources.slice(0, 4).map((source) => (
                                                        <li key={source.id}>
                                                            <Link
                                                                to={sourceHref(source)}
                                                                onClick={() => setOpen(false)}
                                                                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-border/70 bg-card/80 px-2 py-1.5 text-[10px] font-medium text-foreground transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                                                                title={`${source.title} · ${source.boardName}`}
                                                            >
                                                                <span className="max-w-40 truncate">{source.title}</span>
                                                                <ArrowUpRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                                                            </Link>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ) : null}
                                    </article>
                                </div>
                            ))}
                            {isLoading ? (
                                <div
                                    className="mr-auto flex max-w-[96%] items-center gap-2.5"
                                    role="status"
                                    aria-live="polite"
                                >
                                    <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                                        <AssistantLogo className="size-5" />
                                    </span>
                                    <span className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border/80 bg-surface-muted/75 px-3.5 py-3 text-xs text-muted-foreground shadow-sm">
                                        <span className="sr-only">{progressText || "Assistant is responding"}</span>
                                        <span className="flex items-center gap-1.5" aria-hidden="true">
                                            {[0, 1, 2].map((dot) => (
                                                <span
                                                    key={dot}
                                                    className="size-1.5 rounded-full bg-primary motion-safe:animate-bounce motion-reduce:animate-none"
                                                    style={{ animationDelay: `${dot * 160}ms` }}
                                                />
                                            ))}
                                        </span>
                                    </span>
                                </div>
                            ) : null}
                            {!isLoading
                                && !error
                                && messages[messages.length - 1]?.role === "assistant" ? (
                                <div
                                    className="ml-9 flex flex-wrap gap-1.5"
                                    role="group"
                                    aria-label="Suggested follow-up questions"
                                >
                                    {FOLLOW_UP_PROMPTS[scope].map(({ label, prompt }) => (
                                        <Button
                                            key={prompt}
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => void sendMessage(prompt)}
                                            className="h-7 rounded-full px-2.5 text-[10px] text-muted-foreground hover:border-primary/35 hover:text-primary"
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </div>
                            ) : null}
                            {error ? (
                                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-3.5 text-sm text-foreground shadow-sm" role="alert">
                                    <p className="text-xs leading-relaxed">{error}</p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="mt-2.5 rounded-xl"
                                        onClick={() => void sendMessage(lastPrompt, true)}
                                    >
                                        Try again
                                    </Button>
                                </div>
                            ) : null}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                <div className="shrink-0 border-t border-border/80 bg-card/90 p-3.5 supports-backdrop-filter:backdrop-blur-xl">
                    <form
                        onSubmit={handleSubmit}
                        className="
                            flex w-full items-center gap-2 rounded-2xl border border-border
                            bg-background p-1.5 shadow-sm transition-shadow
                            focus-within:border-primary/45 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_12%,transparent)]
                        "
                    >
                        <label htmlFor="assistant-message" className="sr-only">
                            Message FlowForge Assistant
                        </label>
                        <Input
                            id="assistant-message"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            placeholder="Ask FlowForge anything..."
                            autoComplete="off"
                            maxLength={1000}
                            disabled={isLoading}
                            className="h-10 min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0"
                        />
                        {isLoading ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Cancel assistant response"
                                onClick={cancelRequest}
                                className="size-10 shrink-0 rounded-xl"
                            >
                                <X aria-hidden="true" />
                            </Button>
                        ) : (
                            <Button
                                type="submit"
                                size="icon"
                                aria-label="Send message"
                                disabled={!input.trim()}
                                className="size-10 shrink-0 rounded-xl shadow-sm shadow-primary/15"
                            >
                                <Send aria-hidden="true" />
                            </Button>
                        )}
                    </form>
                </div>
            </PopoverContent>
        </Popover>
    );
}
