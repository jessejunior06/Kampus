import { toggleHandlers } from "@/lib/posts/engagement-route";

/** PUT saves the post, DELETE unsaves it. Saves are private (RLS). */
const handlers = toggleHandlers("saved_posts");
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
