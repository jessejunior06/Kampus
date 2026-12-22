import type { FeedMode } from "@/lib/feed/query";
import type { ReportReason, ReportTarget } from "@/lib/safety/input";
import { api, postJson, type ApiResult } from "./api";
import type { Comment, FeedPage, Person, PostDetail, ProfileBundle } from "./types";

// Every call goes through the website's API, so RLS, blocks and limits apply as on the web.

const id = (value: string) => encodeURIComponent(value);

export const loadFeed = (mode: FeedMode, offset: number) =>
  api<FeedPage>(`/api/feed?mode=${mode}&offset=${offset}`);

export type ExploreFilters = { q: string; category: string | null; campus: string | null };

export function loadExplore(filters: ExploreFilters, offset: number): Promise<ApiResult<FeedPage>> {
  const params = new URLSearchParams({ offset: String(offset) });
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.campus) params.set("campus", filters.campus);
  return api<FeedPage>(`/api/explore?${params.toString()}`);
}

export const searchPeople = (q: string) =>
  api<{ people: Person[] }>(`/api/people?q=${encodeURIComponent(q)}`);

export const loadPost = (postId: string) =>
  api<{ post: PostDetail; comments: Comment[] }>(`/api/posts/${id(postId)}`);

export const loadProfile = (userId: string) => api<ProfileBundle>(`/api/profiles/${id(userId)}`);

/** PUT turns a like or save on, DELETE turns it off. Both are safe to repeat. */
export const setLike = (postId: string, on: boolean) =>
  api(`/api/posts/${id(postId)}/like`, { method: on ? "PUT" : "DELETE" });
export const setSave = (postId: string, on: boolean) =>
  api(`/api/posts/${id(postId)}/save`, { method: on ? "PUT" : "DELETE" });

export const addComment = (postId: string, body: string) =>
  postJson<{ comment: Comment }>(`/api/posts/${id(postId)}/comments`, { body });
export const deleteComment = (commentId: string) => api(`/api/comments/${id(commentId)}`, { method: "DELETE" });

export const sendReport = (targetType: ReportTarget, targetId: string, reason: ReportReason) =>
  postJson("/api/reports", { targetType, targetId, reason });
export const blockPerson = (userId: string) => api(`/api/blocks/${id(userId)}`, { method: "PUT" });

export const addPerson = (userId: string) =>
  api<{ status: "added" | "friends"; conversationId: string | null }>(`/api/people/${id(userId)}/add`, { method: "PUT" });
export const removePerson = (userId: string) => api(`/api/people/${id(userId)}/add`, { method: "DELETE" });
