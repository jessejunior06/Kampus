import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { MfaForm } from "@/components/admin/MfaForm";
import { getAdminState } from "@/lib/admin/guard";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Confirm it's you · Kampus admin" };

/** TOTP gate for admins (§9). Non-admins get a 404, like every /admin page. */
export default async function AdminMfaPage() {
  const state = await getAdminState();
  if (state.kind === "none") notFound();
  if (state.kind === "ok") redirect("/admin/reports");

  const supabase = await createUserClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const enrolled = (data?.totp.length ?? 0) > 0;

  return (
    <AdminShell active={null}>
      <div className="max-w-sm space-y-6">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">
          {enrolled ? "Enter your code" : "Set up two-factor"}
        </h1>
        <MfaForm enrolled={enrolled} />
      </div>
    </AdminShell>
  );
}
