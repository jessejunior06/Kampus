import { createHash, randomBytes, randomInt } from "node:crypto";

/** §10: random 24 bytes. base64url keeps the QR small (32 characters). */
const TOKEN_BYTES = 24;
const CODE_SPACE = 1_000_000;

export type HandoverSecret = {
  /** Goes into the QR. Never stored, never logged (§10). */
  token: string;
  /** The 6-digit offline fallback (§9). Never stored, never logged. */
  code: string;
  tokenHash: string;
  /** sha256(tokenHash + ":" + code), the form confirm_handover_code() checks (migration 18). */
  codeHash: string;
};

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** A fresh token and code for one handover. Only the hashes go to the database. */
export function newHandoverSecret(): HandoverSecret {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const code = String(randomInt(0, CODE_SPACE)).padStart(6, "0");
  const tokenHash = sha256(token);
  return { token, code, tokenHash, codeHash: sha256(`${tokenHash}:${code}`) };
}
