import { useState } from "react";
import { FlatList, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { colors, radius } from "~/theme";

/** Square photos that swipe sideways, with dots when there's more than one. */
export function PhotoCarousel({ urls, title, inset = 0 }: { urls: string[]; title: string; inset?: number }) {
  const { width } = useWindowDimensions();
  const edge = width - inset * 2;
  const [index, setIndex] = useState(0);
  if (urls.length === 0) return null;
  return (
    <View style={[styles.frame, { width: edge }]}>
      <FlatList
        data={urls} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        keyExtractor={(url) => url}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / edge))}
        renderItem={({ item, index: i }) => (
          <Image source={item} style={{ width: edge, height: edge }} contentFit="cover"
            accessibilityLabel={`${title}, photo ${i + 1} of ${urls.length}`} />
        )}
      />
      {urls.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {urls.map((url, i) => <View key={url} style={[styles.dot, i === index && styles.dotOn]} />)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.card, overflow: "hidden", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.wash },
  dots: { position: "absolute", bottom: 10, alignSelf: "center", flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(246, 241, 231, 0.6)" },
  dotOn: { backgroundColor: colors.paper },
});
