import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { Person } from "~/lib/types";
import { colors, fonts } from "~/theme";
import { Avatar } from "./Avatar";
import { Chip } from "./Chip";

/** §9 Explore People: avatar, name, @username, campus, tier badge. Opens the profile. */
export function PersonRow({ person }: { person: Person }) {
  const detail = [person.username ? `@${person.username}` : null, person.campus].filter(Boolean).join(" · ");
  return (
    <Pressable onPress={() => router.push({ pathname: "/profile/[id]", params: { id: person.id } })} style={styles.row} accessibilityRole="link"
      accessibilityLabel={`${person.displayName}'s profile`}>
      <Avatar name={person.displayName} src={person.avatarUrl} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>{person.displayName}</Text>
        {detail !== "" && <Text style={styles.detail} numberOfLines={1}>{detail}</Text>}
      </View>
      {person.confirmed && <Chip label="Seller confirmed" />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  detail: { fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
});
