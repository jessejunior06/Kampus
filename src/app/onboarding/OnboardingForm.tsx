"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, INPUT_CLASS, SELECT_CLASS } from "@/components/ui/Field";
import { getVisitorId } from "@/lib/fingerprint";
import { NETWORK_ERROR, postJson } from "@/lib/post-json";
import { checkAge } from "@/lib/signup/age";

type Campus = { id: string; name: string };
type Props = { campuses: Campus[]; maxDob: string };

/** §12 task 4: display name, campus, 18+ check, device fingerprint. */
export function OnboardingForm({ campuses, maxDob }: Props) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [campusId, setCampusId] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const age = checkAge(dateOfBirth);
    if (!age.ok) {
      setError(age.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const visitorId = await getVisitorId();
      const res = await postJson("/api/auth/complete-signup", { displayName, campusId, dateOfBirth, visitorId });
      if (!res.ok) {
        setError(res.data.error ?? NETWORK_ERROR);
        return;
      }
      router.replace(res.data.status === "suspended" ? "/suspended" : "/");
      router.refresh();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  const ready = displayName.trim().length >= 2 && campusId && dateOfBirth;

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      <Field label="Display name" hint="Use the name on your student ID. We check it when you verify to sell.">
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          autoComplete="name"
          minLength={2}
          maxLength={40}
          required
          className={INPUT_CLASS}
        />
      </Field>
      <Field label="Campus">
        <select value={campusId} onChange={(e) => setCampusId(e.target.value)} required className={SELECT_CLASS}>
          <option value="" disabled>
            Choose your campus
          </option>
          {campuses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date of birth" hint="Kampus is for students 18 and over. We check it and don't store it.">
        <input
          type="date"
          value={dateOfBirth}
          onChange={(e) => setDateOfBirth(e.target.value)}
          max={maxDob}
          required
          className={`${INPUT_CLASS} font-mono`}
        />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-ink">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy || !ready}>
        {busy ? "Setting up" : "Continue"}
      </Button>
    </form>
  );
}
