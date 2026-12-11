"use client";
import { CornerUpLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import type { MessageView } from "@/lib/messages/views";

type Props = { message: MessageView; otherName: string; onReply: (message: MessageView) => void };

/** "You" or the other person, for reply quotes. */
export const quoteAuthor = (mine: boolean, otherName: string) => (mine ? "You" : otherName);

function jumpTo(id: string) {
  const el = document.getElementById(`m-${id}`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("bg-accent/10");
  setTimeout(() => el.classList.remove("bg-accent/10"), 1200);
}

function ReplyButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Reply to this message"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-ink-soft hover:bg-ink/[0.06] hover:text-ink">
      <CornerUpLeft aria-hidden strokeWidth={1.8} className="h-4 w-4" />
    </button>
  );
}

/** One message: optional quote of what it replies to, optional photo, text, time. */
export function MessageBubble({ message, otherName, onReply }: Props) {
  const { mine, replyTo } = message;
  const reply = <ReplyButton onClick={() => onReply(message)} />;
  return (
    <li id={`m-${message.id}`} className={cn("flex items-end gap-1 rounded transition-colors", mine ? "justify-end" : "justify-start")}>
      {mine && reply}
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
      {!mine && reply}
    </li>
  );
}
