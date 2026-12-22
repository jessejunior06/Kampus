import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { ImagePlus, X } from "lucide-react-native";
import { pickPhotos } from "~/lib/photo";
import { colors, fonts, radius } from "~/theme";

type Props = {
  photos: string[]; max: number; onChange: (photos: string[]) => void;
  /** Defaults to "Photos", or "Photos (optional)" when 2 or fewer. */
  label?: string;
  hint: string; error: string | null; onError: (error: string | null) => void;
};

/** Up to `max` photos; the first is the cover. Each is shrunk on the phone and scanned on the server (§10). */
export function PhotoPicker({ photos, max, onChange, label, hint, error, onError }: Props) {
  const left = max - photos.length;

  async function choose(source: "library" | "camera") {
    const picked = await pickPhotos(source, left);
    if (!picked) return;
    if ("error" in picked) return onError(picked.error);
    onError(null);
    onChange([...photos, ...picked.uris].slice(0, max));
  }

  function add() {
    const options = ["Choose from library", "Take a photo", "Cancel"];
    const pick = (i: number) => (i === 0 ? choose("library") : i === 1 ? choose("camera") : undefined);
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2 }, (i) => void pick(i));
    else Alert.alert("Add a photo", undefined, options.map((text, i) => ({ text, style: i === 2 ? "cancel" : "default", onPress: () => void pick(i) })));
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label ?? (max > 2 ? "Photos" : "Photos (optional)")}</Text>
      <View style={styles.row}>
        {photos.map((uri, i) => (
          <View key={uri}>
            <Image source={uri} style={styles.thumb} contentFit="cover" accessibilityLabel={i === 0 ? "Cover photo" : `Photo ${i + 1}`} />
            <Pressable onPress={() => onChange(photos.filter((p) => p !== uri))} style={styles.remove} hitSlop={6}
              accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`}>
              <X size={14} color={colors.paper} strokeWidth={2.4} />
            </Pressable>
          </View>
        ))}
        {left > 0 && (
          <Pressable onPress={add} style={[styles.thumb, styles.add]} accessibilityRole="button" accessibilityLabel="Add a photo">
            <ImagePlus size={24} color={colors.ink} strokeWidth={1.8} />
          </Pressable>
        )}
      </View>
      <Text style={styles.hint}>{error ?? hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumb: { width: 76, height: 76, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line },
  add: { alignItems: "center", justifyContent: "center", borderStyle: "dashed", borderColor: "rgba(28, 25, 23, 0.25)" },
  remove: {
    position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.ink, alignItems: "center", justifyContent: "center",
  },
  hint: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
});
