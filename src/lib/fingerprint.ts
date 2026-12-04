"use client";
import FingerprintJS from "@fingerprintjs/fingerprintjs";

// §4: the FingerprintJS visitorId is a signal only, never a hard ban.
// The server hashes it before storing; the raw id is never persisted.
let pending: Promise<string> | null = null;

/** Resolves the browser's visitorId once per page load. */
export function getVisitorId(): Promise<string> {
  pending ??= FingerprintJS.load()
    .then((agent) => agent.get())
    .then((result) => result.visitorId)
    .catch((err: unknown) => {
      pending = null;
      throw err;
    });
  return pending;
}
