import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export function Toast({
  message,
  visible,
  bottomOffset,
}: {
  message: string;
  visible: boolean;
  bottomOffset: number;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(12);

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 220 });
    translateY.value = withTiming(visible ? 0 : 12, { duration: 220 });
  }, [visible, opacity, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: 20,
          right: 20,
          bottom: bottomOffset,
          alignItems: "center",
        },
        style,
      ]}
    >
      <View
        testID="ma-toast"
        style={{
          backgroundColor: "rgba(30,28,40,0.96)",
          borderWidth: 1,
          borderColor: "rgba(139,92,246,0.4)",
        }}
        className="rounded-full px-4 py-3"
      >
        <Text className="text-center text-[14px] font-medium text-white">
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}
