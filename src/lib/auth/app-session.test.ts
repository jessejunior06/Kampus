import { describe, expect, test } from "vitest";
import { accountSummary, sessionForApp } from "./app-session";

describe("sessionForApp", () => {
  test("hands the app only the two tokens and their expiry", () => {
    const session = {
      access_token: "a", refresh_token: "r", expires_at: 123, expires_in: 3600,
      token_type: "bearer", user: { id: "u1", email: "x@example.com" },
    };
    expect(sessionForApp(session)).toEqual({ access_token: "a", refresh_token: "r", expires_at: 123 });
  });
  test("no session, nothing to hand over", () => {
    expect(sessionForApp(null)).toBeNull();
  });
});

describe("accountSummary", () => {
  const profile = {
    status: "active", display_name: "Ama", tier: 1, campus_id: "c1", username: "ama",
    username_changed_at: null, deletion_requested_at: null, status_before_deletion: null,
  };
  test("an active account with a username goes home", () => {
    expect(accountSummary(profile)).toEqual({
      next: "/", status: "active", displayName: "Ama", username: "ama", tier: 1, deletionRequestedAt: null,
    });
  });
  test("no profile yet means onboarding", () => {
    expect(accountSummary(null)).toEqual({
      next: "/onboarding", status: null, displayName: null, username: null, tier: 0, deletionRequestedAt: null,
    });
  });
  test("held and deleting accounts go to their screens", () => {
    expect(accountSummary({ ...profile, status: "suspended" }).next).toBe("/suspended");
    expect(accountSummary({ ...profile, status: "banned" }).next).toBe("/suspended");
    const deleting = accountSummary({ ...profile, status: "deleted", deletion_requested_at: "2026-12-01T00:00:00Z" });
    expect(deleting).toMatchObject({ next: "/restore", deletionRequestedAt: "2026-12-01T00:00:00Z" });
  });
  test("an account made before usernames picks one", () => {
    expect(accountSummary({ ...profile, username: null }).next).toBe("/username");
  });
});
