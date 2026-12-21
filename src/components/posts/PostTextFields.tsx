"use client";
import { Field, INPUT_CLASS, SELECT_CLASS, TEXTAREA_CLASS } from "@/components/ui/Field";
import { BODY_MAX, CATEGORIES, TITLE_MAX } from "@/lib/posts/input";

export type PostTextValues = { title: string; price: string; category: string; campusId: string; body: string };
type Campus = { id: string; name: string };
type Props = {
  values: PostTextValues; onChange: (next: PostTextValues) => void; campuses: Campus[];
  /** "Looking for" requests ask for a budget, not a price. */
  wanted?: boolean;
  /** Noticeboard posts (migration 31): no price or category. */
  board?: boolean;
  /** Overrides the title field's label ("What did you lose?"). */
  titleLabel?: string;
};

/** Title, price, category, campus and description: shared by /create and editing a post. */
export function PostTextFields({ values, onChange, campuses, wanted = false, board = false, titleLabel }: Props) {
  const set = (key: keyof PostTextValues) => (value: string) => onChange({ ...values, [key]: value });
  return (
    <>
      <Field label={titleLabel ?? (wanted ? "What are you looking for?" : "Title")} hint={`${values.title.length}/${TITLE_MAX}`}>
        <input value={values.title} onChange={(e) => set("title")(e.target.value)} maxLength={TITLE_MAX} required className={INPUT_CLASS} />
      </Field>
      {!board && <Field label={wanted ? "Budget" : "Price"}
        hint={wanted ? "The most you'd pay. Leave empty if you're open to offers." : "Leave empty if it depends. Buyers will message you."}>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[15px] text-ink-soft">GH₵</span>
          <input value={values.price} onChange={(e) => set("price")(e.target.value)} inputMode="decimal" placeholder="0.00"
            className={`${INPUT_CLASS} pl-14 font-mono`} />
        </div>
      </Field>}
      {!board && <Field label="Category">
        <select value={values.category} onChange={(e) => set("category")(e.target.value)} required className={SELECT_CLASS}>
          <option value="" disabled>Choose a category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>}
      <Field label="Campus">
        <select value={values.campusId} onChange={(e) => set("campusId")(e.target.value)} required className={SELECT_CLASS}>
          <option value="" disabled>Choose a campus</option>
          {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Description" hint={`${values.body.length}/${BODY_MAX}`}>
        <textarea value={values.body} onChange={(e) => set("body")(e.target.value)} maxLength={BODY_MAX} rows={4} className={TEXTAREA_CLASS} />
      </Field>
    </>
  );
}
