import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/posts/input";
import { MESSAGE_GENERIC_ERROR, messageErrorMessage } from "./input";
import { loadCooldown } from "./load";

const REPLY_ERROR = "That message isn't in this chat any more.";

/** The optional message being replied to: a uuid, or nothing. Undefined means invalid. */
export function parseReplyTo(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === null || raw === "") return null;
  return isUuid(raw) ? (raw as string) : undefined;
}

/**
 * Turns a refused message insert into the reply the chat shows.
 * SECURITY: never logs message bodies (§10); the error code is enough.
 */
export async function sendFailure(
  supabase: SupabaseClient, userId: string, error: { message: string; code?: string } | null,
): Promise<NextResponse> {
  const msg = error?.message ?? "";
  const fail = (text: string, status: number) => NextResponse.json({ error: text }, { status });
  if (msg.includes("cooldown")) return fail((await loadCooldown(supabase, userId)) ?? MESSAGE_GENERIC_ERROR, 403);
  if (msg.includes("reply is not in this chat")) return fail(REPLY_ERROR, 400);
  const message = messageErrorMessage(msg);
  if (message === MESSAGE_GENERIC_ERROR) console.error("message send failed", { code: error?.code });
  return fail(message, message === MESSAGE_GENERIC_ERROR ? 500 : 400);
}
