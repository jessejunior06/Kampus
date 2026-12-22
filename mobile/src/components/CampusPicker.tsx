import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadCampuses, type Campus } from "~/lib/campuses";
import { colors, fonts, radius } from "~/theme";
import { Chip } from "./Chip";

type Props = { value: string | null; onChange: (id: string | null) => void };

/** §9 Explore's campus filter: a chip that opens the list. */
export function CampusPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  useEffect(() => { void loadCampuses().then(setCampuses); }, []);
  const current = campuses.find((c) => c.id === value);
  const pick = (id: string | null) => { onChange(id); setOpen(false); };

  return (
    <>
      <Chip label={current ? current.name : "All campuses"} onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <ScrollView>
            {[{ id: null, name: "All campuses" }, ...campuses].map((c) => (
              <Pressable key={c.id ?? "all"} onPress={() => pick(c.id)} style={styles.option} accessibilityRole="button"
                accessibilityState={{ selected: c.id === value }}>
                <Text style={[styles.label, c.id === value && styles.on]}>{c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(28, 25, 23, 0.4)" },
  sheet: { maxHeight: "60%", backgroundColor: colors.paper, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, padding: 12 },
  option: { paddingHorizontal: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line },
  label: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  on: { fontFamily: fonts.sansBold },
});
