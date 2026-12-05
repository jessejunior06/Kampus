import { toggleHandlers } from "@/lib/posts/engagement-route";

/** PUT likes the post, DELETE unlikes it. */
const handlers = toggleHandlers("post_likes");
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
