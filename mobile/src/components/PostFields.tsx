import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BODY_MAX, CATEGORIES, TITLE_MAX } from "@/lib/posts/input";
import { loadCampuses, type Campus } from "~/lib/campuses";
import type { PostValues } from "~/lib/posting";
import { colors, fonts, radius } from "~/theme";
import { TextField } from "./TextField";

type Props = {
  values: PostValues; onChange: (next: PostValues) => void;
  /** "Looking for" asks for a budget, not a price. */
  wanted?: boolean;
  /** Noticeboard posts: no price or category (migration 31). */
  board?: boolean;
  titleLabel?: string;
};

function Picks({ label, options, value, onPick }: { label: string; options: { id: string; name: string }[]; value: string; onPick: (id: string) => void }) {
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const chosen = o.id === value;
          // Chosen is dark, like a primary button: the orange is for filters, not form answers (§8).
          return (
            <Pressable key={o.id} onPress={() => onPick(o.id)} style={[styles.chip, chosen && styles.chosen]}
              accessibilityRole="radio" accessibilityState={{ checked: chosen }}>
              <Text style={[styles.chipText, chosen && styles.chosenText]}>{o.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Title, price, category, campus and description, as on the website's /create and edit pages. */
export function PostFields({ values, onChange, wanted = false, board = false, titleLabel }: Props) {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  useEffect(() => { void loadCampuses().then(setCampuses); }, []);
  const set = (key: keyof PostValues) => (value: string) => onChange({ ...values, [key]: value });

  return (
    <>
      <TextField label={titleLabel ?? (wanted ? "What are you looking for?" : "Title")} value={values.title}
        onChangeText={set("title")} maxLength={TITLE_MAX} hint={`${values.title.length}/${TITLE_MAX}`} />
      {!board && (
        <TextField label={wanted ? "Budget (GH₵)" : "Price (GH₵)"} value={values.price} onChangeText={set("price")}
          keyboardType="decimal-pad" placeholder="0.00" mono style={styles.price}
          hint={wanted ? "The most you'd pay. Leave empty if you're open to offers." : "Leave empty if it depends. Buyers will message you."} />
      )}
      {!board && <Picks label="Category" options={CATEGORIES.map((c) => ({ id: c, name: c }))} value={values.category} onPick={set("category")} />}
      <Picks label="Campus" options={campuses} value={values.campusId} onPick={set("campusId")} />
      <TextField label="Description" value={values.body} onChangeText={set("body")} maxLength={BODY_MAX} multiline
        hint={`${values.body.length}/${BODY_MAX}`} />
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  price: { letterSpacing: 0 },
  chip: { minHeight: 40, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 14, justifyContent: "center" },
  chosen: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  chosenText: { color: colors.paper },
});
