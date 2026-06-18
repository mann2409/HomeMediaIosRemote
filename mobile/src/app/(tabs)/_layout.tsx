import React from "react";
import { Pressable, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  Home,
  LayoutGrid,
  MessageCircle,
  Tv,
  Mic,
} from "lucide-react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const ACCENT = "#8b5cf6";
const MUTED = "#9a97a6";
const BG = "#0c0c12";

type TabDef = {
  name: string;
  label: string;
  Icon: typeof Home;
};

const TABS: TabDef[] = [
  { name: "index", label: "Home", Icon: Home },
  { name: "browse", label: "Browse", Icon: LayoutGrid },
  { name: "chat", label: "Chat", Icon: MessageCircle },
  { name: "devices", label: "Devices", Icon: Tv },
];

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  const go = (routeName: string, index: number, isFocused: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    const event = navigation.emit({
      type: "tabPress",
      target: state.routes[index].key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(routeName);
    }
  };

  // routeNameByOrder maps our visual TABS to the navigator route indices.
  const indexOf = (name: string) =>
    state.routes.findIndex((r) => r.name === name);

  const renderTab = (tab: TabDef) => {
    const idx = indexOf(tab.name);
    const isFocused = state.index === idx;
    const color = isFocused ? ACCENT : MUTED;
    const { Icon } = tab;
    return (
      <Pressable
        key={tab.name}
        testID={`tab-${tab.name}`}
        onPress={() => go(tab.name, idx, isFocused)}
        className="flex-1 items-center justify-center active:opacity-70"
        style={{ paddingVertical: 6 }}
      >
        <Icon size={24} color={color} />
        <Text
          className="mt-1 text-[11px] font-medium"
          style={{ color }}
        >
          {tab.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        backgroundColor: BG,
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.08)",
        paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
        paddingTop: 8,
      }}
    >
      <View className="flex-row items-center">
        {renderTab(TABS[0])}
        {renderTab(TABS[1])}

        {/* Center raised mic FAB */}
        <View className="items-center justify-center" style={{ width: 72 }}>
          <Pressable
            testID="tab-mic-fab"
            onPress={() => {
              Haptics.impactAsync(
                Haptics.ImpactFeedbackStyle.Medium
              ).catch(() => {});
              navigation.navigate("index");
            }}
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: ACCENT,
              marginTop: -34,
              shadowColor: ACCENT,
              shadowOpacity: 0.55,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 6 },
              borderWidth: 4,
              borderColor: BG,
            }}
            className="items-center justify-center active:opacity-80"
          >
            <Mic size={26} color="#ffffff" fill="#ffffff" />
          </Pressable>
        </View>

        {renderTab(TABS[2])}
        {renderTab(TABS[3])}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="browse" />
      <Tabs.Screen name="chat" />
      <Tabs.Screen name="devices" />
    </Tabs>
  );
}
