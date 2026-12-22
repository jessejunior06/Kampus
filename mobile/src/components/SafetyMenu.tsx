import { useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable } from "react-native";
import { MoreHorizontal } from "lucide-react-native";
import { blockPrompt, type ReportTarget } from "@/lib/safety/input";
import { blockPerson } from "~/lib/browse";
import { colors } from "~/theme";
import { ReportSheet } from "./ReportSheet";

type Props = {
  report: { targetType: ReportTarget; targetId: string };
  block?: { userId: string; name: string };
  /** Runs after a block: the screen leaves, since you'll no longer see each other. */
  onBlocked?: () => void;
};

/** The ⋯ menu: Report, and Block when there's a person behind it. */
export function SafetyMenu({ report, block, onBlocked }: Props) {
  const [reporting, setReporting] = useState(false);

  function confirmBlock() {
    if (!block) return;
    Alert.alert(blockPrompt(block.name), undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block", style: "destructive",
        onPress: async () => {
          const res = await blockPerson(block.userId);
          if (!res.ok) return Alert.alert(res.error);
          onBlocked?.();
        },
      },
    ]);
  }

  function open() {
    const options = block ? ["Report", `Block ${block.name}`, "Cancel"] : ["Report", "Cancel"];
    const pick = (i: number) => (i === 0 ? setReporting(true) : block && i === 1 ? confirmBlock() : undefined);
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: block ? 1 : undefined }, pick);
    } else {
      Alert.alert("", undefined, options.map((text, i) => ({ text, style: i === options.length - 1 ? "cancel" : "default", onPress: () => pick(i) })));
    }
  }

  return (
    <>
      <Pressable onPress={open} hitSlop={10} accessibilityRole="button" accessibilityLabel="More: report or block">
        <MoreHorizontal size={24} color={colors.ink} strokeWidth={1.8} />
      </Pressable>
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} {...report} />
    </>
  );
}
