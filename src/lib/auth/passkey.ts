import { z } from "zod";

/** A WebAuthn response is a few KB at most; anything bigger is refused before parsing. */
export const PASSKEY_BODY_MAX = 16_000;

/** The browser's credential.toJSON(), checked for shape. Supabase verifies the signature. */
const credentialSchema = z.object({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal("public-key"),
  response: z.record(z.string(), z.unknown()),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
  authenticatorAttachment: z.string().max(32).nullable().optional(),
});

export const passkeyVerifySchema = z.object({
  step: z.literal("verify"),
  challengeId: z.string().min(1).max(128),
  credential: credentialSchema,
});

/** Reads a JSON body only if it's small. Null for too big or not JSON. */
export async function readSmallJson(req: Request, max = PASSKEY_BODY_MAX): Promise<unknown> {
  const text = await req.text().catch(() => "");
  if (text.length === 0 || text.length > max) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
