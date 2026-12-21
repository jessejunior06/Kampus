// Loading placeholders: grey shapes in the shape of the page, shown while a
// server page loads (slow connections). Border, not shadow; no text but a
// screen-reader label; pulse only when the person allows motion.
import type { ReactNode } from "react";
import { TabBarDock } from "@/components/layout/TabBar";
import { cn } from "@/lib/cn";

type Tab = "home" | "explore" | "chats" | "profile";

/** One grey shape. 8px corners unless the caller gives its own (cn joins classes, it doesn't merge them). */
export function Bone({ className = "" }: { className?: string }) {
  const corners = /(^|\s)rounded(-|\s|$)/.test(className) ? null : "rounded-sm";
  return <div aria-hidden="true" className={cn(corners, "bg-ink/[0.07] motion-safe:animate-pulse", className)} />;
}

type ScreenProps = { label: string; tab?: Tab; wide?: boolean; children?: ReactNode };

/** The page frame: what's loading for screen readers, the tab bar when the page has one. */
export function LoadingScreen({ label, tab, wide = false, children }: ScreenProps) {
  return (
    <div role="status" aria-busy="true" className={cn("min-h-dvh", tab && "pb-24")}>
      <span className="sr-only">{label}</span>
      <main className={cn("mx-auto max-w-md space-y-5 px-4 pt-6", wide && "md:max-w-3xl")}>{children}</main>
      {tab && <TabBarDock active={tab} />}
    </div>
  );
}

/** A screen title. */
export function TitlePlaceholder({ width = "w-32" }: { width?: string }) {
  return <Bone className={cn("h-8", width)} />;
}

/** A segmented control or search bar: one pill. */
export function PillPlaceholder() {
  return <Bone className="h-11 w-full rounded-pill" />;
}

/** A feed post: header, square photo, title, price, footer. */
export function PostCardPlaceholder() {
  return (
    <div className="space-y-3 rounded border border-ink/10 p-3">
      <div className="flex items-center gap-3">
        <Bone className="h-9 w-9 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Bone className="h-3.5 w-28" />
          <Bone className="h-3 w-40" />
        </div>
      </div>
      <Bone className="aspect-square w-full" />
      <Bone className="h-6 w-3/4" />
      <Bone className="h-7 w-24 rounded-pill" />
      <div className="flex items-center justify-between">
        <Bone className="h-8 w-16" />
        <Bone className="h-9 w-36 rounded-pill" />
      </div>
    </div>
  );
}

/** A list row: avatar and two lines (chats, notifications, people). */
export function RowPlaceholder() {
  return (
    <div className="flex items-center gap-3 py-3">
      <Bone className="h-11 w-11 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Bone className="h-3.5 w-1/3" />
        <Bone className="h-3 w-2/3" />
      </div>
    </div>
  );
}

export function RowsPlaceholder({ count = 6 }: { count?: number }) {
  return (
    <div className="divide-y divide-ink/10">
      {Array.from({ length: count }, (_, i) => <RowPlaceholder key={i} />)}
    </div>
  );
}

/** Explore and profile grids: thumbnail, title, price. */
export function GridPlaceholder({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-2">
          <Bone className="aspect-square w-full rounded" />
          <Bone className="h-4 w-4/5" />
          <Bone className="h-6 w-20 rounded-pill" />
        </div>
      ))}
    </div>
  );
}

/** A profile header: photo, name, @username, campus. */
export function ProfilePlaceholder() {
  return (
    <div className="flex items-center gap-4">
      <Bone className="h-16 w-16 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Bone className="h-6 w-40" />
        <Bone className="h-3.5 w-28" />
        <Bone className="h-3.5 w-36" />
      </div>
    </div>
  );
}
