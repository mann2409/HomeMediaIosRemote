import React from "react";
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Play, ChevronRight } from "lucide-react-native";
import { gradientForSeed } from "./gradients";
import type { Recommendation, ResumeItem } from "./types";

const CARD_W = 220;
const CARD_H = 138; // ~16:10

function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  if (m <= 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function ContinueWatchingCard({
  item,
  onPress,
}: {
  item: ResumeItem;
  onPress: (item: ResumeItem) => void;
}) {
  const g = gradientForSeed(item.gradientSeed);
  const pct = Math.max(0, Math.min(100, item.progressPercent));

  return (
    <View style={{ width: CARD_W }} className="mr-3">
      <Pressable
        testID={`resume-card-${item.itemId}`}
        onPress={() => onPress(item)}
        className="active:opacity-80"
      >
        <View
          style={{ width: CARD_W, height: CARD_H, borderRadius: 20 }}
          className="overflow-hidden"
        >
          <LinearGradient
            colors={g.colors}
            start={g.start}
            end={g.end}
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            {/* Play button */}
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: "rgba(0,0,0,0.35)",
              }}
              className="items-center justify-center"
            >
              <Play size={22} color="#ffffff" fill="#ffffff" />
            </View>
          </LinearGradient>

          {/* Progress track along bottom edge */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 4,
              backgroundColor: "rgba(0,0,0,0.4)",
            }}
          >
            <View
              style={{
                width: `${pct}%`,
                height: "100%",
                backgroundColor: "#8b5cf6",
              }}
            />
          </View>
        </View>
      </Pressable>
      <Text
        numberOfLines={1}
        className="mt-2.5 text-[15px] font-semibold text-white"
      >
        {item.title}
      </Text>
    </View>
  );
}

export function RecommendationCard({
  item,
  onPress,
}: {
  item: Recommendation;
  onPress: (item: Recommendation) => void;
}) {
  const g = gradientForSeed(item.gradientSeed);

  return (
    <Pressable
      testID={`rec-card-${item.itemId}`}
      onPress={() => onPress(item)}
      className="mb-3 flex-row items-center rounded-2xl p-3 active:opacity-80"
      style={{
        backgroundColor: "rgba(255,255,255,0.04)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
      }}
    >
      {/* Thumbnail */}
      <View
        style={{ width: 72, height: 72, borderRadius: 14 }}
        className="overflow-hidden"
      >
        <LinearGradient
          colors={g.colors}
          start={g.start}
          end={g.end}
          style={{ flex: 1 }}
        />
      </View>

      {/* Content */}
      <View className="ml-3.5 flex-1">
        <View className="flex-row">
          <View
            style={{ backgroundColor: "rgba(139,92,246,0.18)" }}
            className="self-start rounded-full px-2.5 py-1"
          >
            <Text className="text-[11px] font-semibold text-[#a78bfa]">
              {item.badgeText}
            </Text>
          </View>
        </View>
        <Text
          numberOfLines={1}
          className="mt-1.5 text-[16px] font-semibold text-white"
        >
          {item.title}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 text-[13px] text-[#9a97a6]">
          {item.year} · {formatRuntime(item.runtimeMinutes)} · {item.genre}
        </Text>
      </View>

      <ChevronRight size={20} color="#9a97a6" />
    </Pressable>
  );
}
