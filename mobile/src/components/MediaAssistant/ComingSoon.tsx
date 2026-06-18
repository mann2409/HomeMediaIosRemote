import React from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { LucideIcon } from "lucide-react-native";

export function ComingSoon({
  title,
  Icon,
}: {
  title: string;
  Icon: LucideIcon;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      testID={`coming-soon-${title.toLowerCase()}`}
      className="flex-1 items-center justify-center"
      style={{ backgroundColor: "#0c0c12", paddingTop: insets.top }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 20,
          backgroundColor: "rgba(139,92,246,0.18)",
        }}
        className="items-center justify-center"
      >
        <Icon size={32} color="#8b5cf6" />
      </View>
      <Text className="mt-5 text-[22px] font-bold text-white">{title}</Text>
      <Text className="mt-1.5 text-[15px] text-[#9a97a6]">Coming soon</Text>
    </View>
  );
}
