import { api, postJson } from "./api";
import type { Review } from "./types";

// QR handovers (§9, §10): the website makes and checks every code. The raw token only
// ever lives in the buyer's screen memory: never in storage, the URL or logs.

export type HandoverTarget = {
  post: { id: string; title: string; priceGhs: number | null };
  seller: { id: string; name: string };
  mine: boolean; accepted: boolean;
};
export type Ticket = { id: string; token: string; code: string; expiresAt: string };
export type Receipt = {
  id: string; role: "buyer" | "seller"; other: { id: string; name: string };
  post: { id: string; title: string; priceGhs: number | null } | null; postId: string;
  confirmedAt: string | null; expiresAt: string;
};
export type ReceiptBundle = {
  receipt: Receipt; reviews: { mine: Review | null; theirs: Review | null };
  canReview: boolean; revealOn: string | null;
};

const id = (value: string) => encodeURIComponent(value);

export const loadHandoverTarget = (postId: string) => api<HandoverTarget>(`/api/handovers?post=${id(postId)}`);
export const newTicket = (postId: string) => postJson<Ticket>("/api/handovers", { postId });
export const handoverStatus = (handoverId: string) => api<{ confirmedAt: string | null }>(`/api/handovers/${id(handoverId)}`);
export const confirmHandover = (body: { token: string } | { code: string }) => postJson<{ id: string }>("/api/handovers/confirm", body);
export const loadReceipt = (handoverId: string) => api<ReceiptBundle>(`/api/handovers/${id(handoverId)}/receipt`);
export const sendReview = (handoverId: string, rating: number, body: string) =>
  postJson(`/api/handovers/${id(handoverId)}/review`, { rating, body });
