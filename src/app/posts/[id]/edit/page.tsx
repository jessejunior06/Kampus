import type { Metadata } from "next";
import { editLabel } from "@/lib/board/kinds";
import { isBoardKind, toPostKind } from "@/lib/posts/input";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { isUuid } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";
import { EditPostForm } from "./EditPostForm";

export const metadata: Metadata = { title: "Edit post · SlydThru" };
export const dynamic = "force-dynamic";

type Row = { title: string; body: string | null; price_ghs: number | string | null; category: string; campus_id: string | null; kind: string };

/** Edit your own post's text (migration 24). Anyone else gets a 404. */
export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveAccount();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createUserClient();
  // SECURITY: ownership — only the author's own row is loaded (RLS checks again)
  const [{ data: post }, { data: campuses }] = await Promise.all([
    supabase.from("posts").select("title, body, price_ghs, category, campus_id, kind")
      .eq("id", id).eq("author_id", user.id).maybeSingle<Row>(),
    supabase.from("campuses").select("id, name").eq("is_active", true).order("name"),
  ]);
  if (!post) notFound();

  const initial = {
    title: post.title,
    price: post.price_ghs === null ? "" : String(Number(post.price_ghs)),
    category: post.category,
    campusId: post.campus_id ?? "",
    body: post.body ?? "",
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href={`/posts/${id}`} label="Back to the post" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">{editLabel(toPostKind(post.kind))}</h1>
      <EditPostForm postId={id} initial={initial} campuses={campuses ?? []} wanted={post.kind === "wanted"} board={isBoardKind(post.kind)} />
    </main>
  );
}
