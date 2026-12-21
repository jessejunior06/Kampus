"use client";
import { useState } from "react";
import { CornerUpLeft, SmilePlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { REACTIONS, type Reaction, type ReactionView } from "@/lib/messages/reactions";
import type { MessageView } from "@/lib/messages/views";

type Props = {
  message: MessageView; otherName: string; onReply: (message: MessageView) => void;
  /** Migration 29. */
  reactions?: ReactionView[];
  onReact?: (messageId: string, emoji: Reaction | null) => void;
  /** "Seen 14:32" under your newest message. */
  seen?: string | null;
};

/** "You" or the other person, for reply quotes. */
export const quoteAuthor = (mine: boolean, otherName: string) => (mine ? "You" : otherName);

function jumpTo(id: string) {
  const el = document.getElementById(`m-${id}`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("bg-accent/10");
  setTimeout(() => el.classList.remove("bg-accent/10"), 1200);
}

const ICON_BUTTON = "flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-ink-soft hover:bg-ink/[0.06] hover:text-ink";

/** The six to pick from. Picking yours again removes it. */
function ReactionPicker({ current, onPick }: { current: Reaction | null; onPick: (emoji: Reaction | null) => void }) {
  return (
    <div role="group" aria-label="React" className="flex gap-0.5 rounded-pill border border-ink/10 bg-paper p-1">
      {REACTIONS.map((emoji) => (
        <button key={emoji} type="button" aria-pressed={current === emoji} onClick={() => onPick(current === emoji ? null : emoji)}
          className={cn("flex h-8 w-8 items-center justify-center rounded-pill text-lg", current === emoji ? "bg-ink/10" : "hover:bg-ink/[0.06]")}>
          {emoji}
        </button>
      ))}
    </div>
  );
}

/** Under the bubble: each reaction once, with a count if both picked it. */
function ReactionChips({ reactions, mine }: { reactions: ReactionView[]; mine: boolean }) {
  const counts = reactions.reduce<Record<string, { n: number; yours: boolean }>>((acc, r) => {
    const prev = acc[r.emoji] ?? { n: 0, yours: false };
    return { ...acc, [r.emoji]: { n: prev.n + 1, yours: prev.yours || r.mine } };
  }, {});
  return (
    <div className={cn("flex gap-1", mine ? "justify-end" : "justify-start")}>
      {Object.entries(counts).map(([emoji, { n, yours }]) => (
        <span key={emoji} className={cn("rounded-pill border px-1.5 text-sm leading-6", yours ? "border-ink/30 bg-ink/[0.06]" : "border-ink/10")}>
          {emoji}{n > 1 && <span className="ml-0.5 font-mono text-[11px]">{n}</span>}
        </span>
      ))}
    </div>
  );
}

function ReplyButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Reply to this message" className={ICON_BUTTON}>
      <CornerUpLeft aria-hidden strokeWidth={1.8} className="h-4 w-4" />
    </button>
  );
}

/** One message: optional quote of what it replies to, optional photo, text, time. */
export function MessageBubble({ message, otherName, onReply, reactions = [], onReact, seen = null }: Props) {
  const { mine, replyTo } = message;
  const [picking, setPicking] = useState(false);
  const current = reactions.find((r) => r.mine)?.emoji ?? null;
  const tools = (
    <span className="flex">
      {onReact && (
        <button type="button" onClick={() => setPicking((p) => !p)} aria-label="React to this message" aria-expanded={picking}
          className={ICON_BUTTON}>
          <SmilePlus aria-hidden strokeWidth={1.8} className="h-4 w-4" />
        </button>
      )}
      <ReplyButton onClick={() => onReply(message)} />
    </span>
  );
  return (
    <li id={`m-${message.id}`} className="space-y-1 rounded transition-colors">
      {picking && onReact && (
        <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
          <ReactionPicker current={current} onPick={(emoji) => { setPicking(false); onReact(message.id, emoji); }} />
        </div>
      )}
      <div className={cn("flex items-end gap-1", mine ? "justify-end" : "justify-start")}>
      {mine && tools}
      <div className={cn("max-w-[80%] space-y-1 rounded px-3 py-2", mine ? "bg-ink text-paper" : "border border-ink/10")}>
        {replyTo && (
          <button type="button" onClick={() => jumpTo(replyTo.id)}
            className={cn("block w-full rounded-sm border-l-2 px-2 py-1 text-left text-xs",
              mine ? "border-paper/50 bg-paper/10 text-paper/80" : "border-ink/30 bg-ink/[0.04] text-ink-soft")}>
            <span className="block font-medium">{quoteAuthor(replyTo.mine, otherName)}</span>
            <span className="line-clamp-2 break-words">{replyTo.text}</span>
          </button>
        )}
        {message.photo === "live" && (
          // eslint-disable-next-line @next/next/no-img-element -- redirects to a 5-minute signed URL (§10)
          <img src={`/api/messages/${message.id}/photo`} alt="Photo" loading="lazy"
            className="max-h-72 w-auto rounded-sm" />
        )}
        {message.photo === "expired" && (
          <p className={cn("text-sm", mine ? "text-paper/70" : "text-ink-soft")}>Photo expired</p>
        )}
        {message.body && <p className="whitespace-pre-line break-words">{message.body}</p>}
        <p className={cn("text-right font-mono text-[11px]", mine ? "text-paper/70" : "text-ink-soft")}>{message.time}</p>
      </div>
      {!mine && tools}
      </div>
      {reactions.length > 0 && <ReactionChips reactions={reactions} mine={mine} />}
      {seen && <p className="text-right font-mono text-[11px] text-ink-soft">{seen}</p>}
    </li>
  );
}
