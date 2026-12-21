import { describe, expect, test } from "vitest";
import { bearerAssurance, readBearer } from "./bearer";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims: object) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.c2lnbmF0dXJl`;
const headers = (h: Record<string, string>) => new Headers(h);

describe("readBearer", () => {
  test("reads a JWT-shaped bearer token", () => {
    const token = jwt({ sub: "u1" });
    expect(readBearer(headers({ authorization: `Bearer ${token}` }))).toBe(token);
    expect(readBearer(headers({ authorization: `bearer ${token}` }))).toBe(token);
  });
  test("ignores anything else", () => {
    expect(readBearer(headers({}))).toBeNull();
    expect(readBearer(headers({ authorization: "Basic dXNlcjpwYXNz" }))).toBeNull();
    expect(readBearer(headers({ authorization: "Bearer not-a-jwt" }))).toBeNull();
    expect(readBearer(headers({ authorization: `Bearer ${"a".repeat(5000)}.b.c` }))).toBeNull();
  });
});

describe("bearerAssurance", () => {
  test("an account with a verified authenticator needs aal2", () => {
    const factors = [{ status: "verified" }];
    expect(bearerAssurance(jwt({ aal: "aal1" }), factors)).toEqual({ currentLevel: "aal1", nextLevel: "aal2" });
    expect(bearerAssurance(jwt({ aal: "aal2" }), factors)).toEqual({ currentLevel: "aal2", nextLevel: "aal2" });
  });
  test("no verified authenticator: aal1 is enough", () => {
    expect(bearerAssurance(jwt({ aal: "aal1" }), [{ status: "unverified" }])).toEqual({ currentLevel: "aal1", nextLevel: "aal1" });
    expect(bearerAssurance(jwt({ aal: "aal1" }), undefined)).toEqual({ currentLevel: "aal1", nextLevel: "aal1" });
  });
  test("an unreadable token counts as the lowest level", () => {
    expect(bearerAssurance("x.%%%.y", [{ status: "verified" }])).toEqual({ currentLevel: "aal1", nextLevel: "aal2" });
  });
});
