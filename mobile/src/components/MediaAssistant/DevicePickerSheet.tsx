import React, { useEffect } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import { Check, Tablet, Tv, X } from "lucide-react-native";

import type { DeviceSession } from "./types";

const ACCENT = "#8b5cf6";
const MUTED = "#9a97a6";
const SURFACE = "rgba(255,255,255,0.04)";
const HAIRLINE = "rgba(255,255,255,0.08)";

function DeviceIcon({ clientType }: { clientType: string }) {
  const isTablet = /ipad|tablet/i.test(clientType);
  if (isTablet) return <Tablet size={22} color={ACCENT} />;
  return <Tv size={22} color={ACCENT} />;
}

function DeviceRow({
  session,
  selected,
  onPress,
}: {
  session: DeviceSession;
  selected: boolean;
  onPress: () => void;
}) {
  const offline = !session.active;

  return (
    <Pressable
      testID={`device-row-${session.sessionId}`}
      disabled={offline}
      onPress={onPress}
      className="flex-row items-center rounded-2xl p-3 active:opacity-80"
      style={{
        backgroundColor: SURFACE,
        borderWidth: 1,
        borderColor: selected ? "rgba(139,92,246,0.5)" : HAIRLINE,
        opacity: offline ? 0.45 : 1,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: "rgba(139,92,246,0.18)",
        }}
        className="items-center justify-center"
      >
        <DeviceIcon clientType={session.clientType} />
      </View>

      <View className="ml-3 flex-1">
        <Text
          numberOfLines={1}
          className="text-[16px] font-bold text-white"
        >
          {session.deviceName}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 text-[13px] text-[#9a97a6]">
          {session.clientType}
        </Text>
      </View>

      {offline ? (
        <View
          className="rounded-full px-2.5 py-1"
          style={{ backgroundColor: "rgba(255,255,255,0.07)" }}
        >
          <Text
            className="text-[11px] font-semibold text-[#9a97a6]"
            style={{ letterSpacing: 0.5 }}
          >
            Offline
          </Text>
        </View>
      ) : selected ? (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: ACCENT,
          }}
          className="items-center justify-center"
        >
          <Check size={16} color="#ffffff" strokeWidth={3} />
        </View>
      ) : (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            borderWidth: 1.5,
            borderColor: HAIRLINE,
          }}
        />
      )}
    </Pressable>
  );
}

export function DevicePickerSheet({
  visible,
  sessions,
  selectedSessionId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  sessions: DeviceSession[];
  selectedSessionId: string | null;
  onSelect: (sessionId: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();

  const backdrop = useSharedValue(0);
  const translateY = useSharedValue(400);

  useEffect(() => {
    if (visible) {
      backdrop.value = withTiming(1, { duration: 220 });
      translateY.value = withTiming(0, { duration: 280 });
    } else {
      backdrop.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(400, { duration: 220 });
    }
  }, [visible, backdrop, translateY]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const dragGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) translateY.value = e.translationY;
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 800) {
        translateY.value = withTiming(400, { duration: 200 });
        runOnJS(onClose)();
      } else {
        translateY.value = withTiming(0, { duration: 200 });
      }
    });

  const handleSelect = (session: DeviceSession) => {
    if (!session.active) return;
    Haptics.selectionAsync().catch(() => {});
    onSelect(session.sessionId);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end">
        <Animated.View
          style={[
            { position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.6)" },
            backdropStyle,
          ]}
        >
          <Pressable
            testID="device-sheet-backdrop"
            onPress={onClose}
            style={{ flex: 1 }}
          />
        </Animated.View>

        <GestureDetector gesture={dragGesture}>
          <Animated.View
            testID="device-picker-sheet"
            style={[
              {
                backgroundColor: "#16151c",
                borderTopWidth: 1,
                borderColor: HAIRLINE,
                paddingBottom: insets.bottom + 16,
              },
              sheetStyle,
            ]}
            className="rounded-t-3xl px-5 pt-3"
          >
            {/* Grabber */}
            <View className="items-center pb-3">
              <View
                style={{
                  width: 40,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: "rgba(255,255,255,0.18)",
                }}
              />
            </View>

            {/* Title row */}
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-[22px] font-bold text-white">Play on</Text>
              <Pressable
                testID="device-sheet-close"
                onPress={onClose}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: SURFACE,
                  borderWidth: 1,
                  borderColor: HAIRLINE,
                }}
                className="items-center justify-center active:opacity-70"
              >
                <X size={18} color={MUTED} />
              </Pressable>
            </View>

            {/* Device list */}
            <View>
              {sessions.map((session) => (
                <DeviceRow
                  key={session.sessionId}
                  session={session}
                  selected={session.sessionId === selectedSessionId}
                  onPress={() => handleSelect(session)}
                />
              ))}
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
}
