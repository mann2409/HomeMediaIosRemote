import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import * as Haptics from "expo-haptics";
import {
  Sun,
  Tv,
  ChevronDown,
  Sparkles,
  Send,
  Mic,
} from "lucide-react-native";

import {
  getSessions,
  getResume,
  getRecommendations,
  postPlayback,
  postChat,
} from "./api";
import type { DeviceSession, Recommendation, ResumeItem } from "./types";
import { ContinueWatchingCard, RecommendationCard } from "./Cards";
import { Toast } from "./Toast";
import { DevicePickerSheet } from "./DevicePickerSheet";

const ACCENT = "#8b5cf6";
const MUTED = "#9a97a6";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "GOOD MORNING";
  if (h < 18) return "GOOD AFTERNOON";
  return "GOOD EVENING";
}

export function MediaAssistantHome() {
  const insets = useSafeAreaInsets();

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [draft, setDraft] = useState("");
  const [chatLog, setChatLog] = useState<
    { id: string; role: "user" | "assistant"; text: string }[]
  >([]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const sessionsQuery = useQuery({
    queryKey: ["ma", "sessions"],
    queryFn: getSessions,
    initialData: [],
  });
  const resumeQuery = useQuery({
    queryKey: ["ma", "resume"],
    queryFn: getResume,
    initialData: [],
  });
  const recsQuery = useQuery({
    queryKey: ["ma", "recommendations"],
    queryFn: getRecommendations,
    initialData: [],
  });

  // Default to first active session once loaded.
  useEffect(() => {
    const sessions = sessionsQuery.data;
    if (!sessions || sessions.length === 0 || selectedSessionId) return;
    const firstActive = sessions.find((s) => s.active) ?? sessions[0];
    setSelectedSessionId(firstActive.sessionId);
  }, [sessionsQuery.data, selectedSessionId]);

  const selectedSession: DeviceSession | undefined = useMemo(() => {
    const sessions = sessionsQuery.data ?? [];
    return (
      sessions.find((s) => s.sessionId === selectedSessionId) ?? sessions[0]
    );
  }, [sessionsQuery.data, selectedSessionId]);

  const deviceName = selectedSession?.deviceName ?? "No device";

  const playMutation = useMutation({
    mutationFn: (vars: { itemId: string; title: string }) =>
      postPlayback(vars.itemId, selectedSession?.sessionId ?? ""),
    onSuccess: (res, vars) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      if (res?.status === "playing" && res.nowPlaying) {
        showToast(
          `Playing ${res.nowPlaying.title} on ${res.nowPlaying.deviceName}`
        );
      } else {
        showToast(res?.message ?? `Playing ${vars.title}`);
      }
    },
    onError: () => showToast("Couldn't start playback. Try again."),
  });

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      postChat(message, selectedSession?.sessionId ?? ""),
    onSuccess: (res) => {
      setChatLog((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: res.reply },
      ]);
      if (res.played) {
        showToast(`Playing ${res.played.title} on ${res.played.deviceName}`);
      }
    },
    onError: () =>
      setChatLog((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Sorry, something went wrong reaching the assistant.",
        },
      ]),
  });

  const handlePlay = (item: ResumeItem | Recommendation) => {
    if (!selectedSession) {
      showToast("Pick a device first");
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    playMutation.mutate({ itemId: item.itemId, title: item.title });
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    setChatLog((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text },
    ]);
    setDraft("");
    chatMutation.mutate(text);
  };

  const handleMic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // Web Speech API isn't available on native; clean stub for now.
    showToast("Voice input coming soon");
  };

  const handleDevicePicker = () => {
    Haptics.selectionAsync().catch(() => {});
    setPickerVisible(true);
  };

  const handleSelectDevice = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    const picked = (sessionsQuery.data ?? []).find(
      (s) => s.sessionId === sessionId
    );
    if (picked) showToast(`Switched to ${picked.deviceName}`);
  };

  const inputBarHeight = 76;
  const bottomPad = inputBarHeight + 16;

  return (
    <View className="flex-1" style={{ backgroundColor: "#0c0c12" }}>
      <ScrollView
        testID="media-assistant-scroll"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: bottomPad,
          paddingHorizontal: 22,
        }}
      >
        {/* 1. Header */}
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-4">
            <Text
              className="text-[12px] font-semibold text-[#9a97a6]"
              style={{ letterSpacing: 2 }}
            >
              {greeting()}
            </Text>
            <Text className="mt-2 text-[34px] font-bold leading-[40px] text-white">
              What are we{"\n"}watching?
            </Text>
          </View>
          <Pressable
            testID="settings-button"
            onPress={() => {
              // TODO: settings
              Haptics.selectionAsync().catch(() => {});
            }}
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: "rgba(255,255,255,0.04)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.08)",
            }}
            className="items-center justify-center active:opacity-70"
          >
            <Sun size={22} color="#ffffff" />
          </Pressable>
        </View>

        {/* 2. Now-playing device pill */}
        <Pressable
          testID="device-pill"
          onPress={handleDevicePicker}
          className="mt-6 flex-row items-center rounded-2xl p-3 active:opacity-80"
          style={{
            backgroundColor: "rgba(255,255,255,0.04)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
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
            <Tv size={22} color={ACCENT} />
          </View>
          <View className="ml-3 flex-1">
            <Text
              className="text-[11px] font-semibold text-[#9a97a6]"
              style={{ letterSpacing: 1 }}
            >
              PLAYING ON
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 text-[16px] font-bold text-white"
            >
              {deviceName}
            </Text>
          </View>
          <ChevronDown size={22} color={MUTED} />
        </Pressable>

        {/* 3. Continue watching */}
        <Text className="mt-7 text-[20px] font-bold text-white">
          Continue watching
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={232}
          decelerationRate="fast"
          style={{ flexGrow: 0, marginHorizontal: -22 }}
          contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 14 }}
        >
          {(resumeQuery.data ?? []).map((item) => (
            <ContinueWatchingCard
              key={item.itemId}
              item={item}
              onPress={handlePlay}
            />
          ))}
        </ScrollView>

        {/* 4. Picked for tonight */}
        <View className="mb-3 mt-7 flex-row items-center">
          <Sparkles size={18} color={ACCENT} />
          <Text className="ml-2 text-[20px] font-bold text-white">
            Picked for tonight
          </Text>
        </View>
        {(recsQuery.data ?? []).map((item) => (
          <RecommendationCard
            key={item.itemId}
            item={item}
            onPress={handlePlay}
          />
        ))}

        {/* Chat log (lightweight) */}
        {chatLog.length > 0 ? (
          <View className="mt-3">
            {chatLog.slice(-6).map((m) => (
              <View
                key={m.id}
                className={
                  m.role === "user" ? "items-end" : "items-start"
                }
              >
                <View
                  className="mb-2 max-w-[85%] rounded-2xl px-3.5 py-2.5"
                  style={{
                    backgroundColor:
                      m.role === "user"
                        ? "rgba(139,92,246,0.22)"
                        : "rgba(255,255,255,0.05)",
                  }}
                >
                  <Text className="text-[14px] leading-[19px] text-white">
                    {m.text}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* 5. Input bar pinned above bottom nav */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={{
            paddingHorizontal: 22,
            paddingBottom: 10,
            paddingTop: 8,
            backgroundColor: "#0c0c12",
          }}
          className="flex-row items-center"
        >
          <View
            className="h-[52px] flex-1 flex-row items-center rounded-full pl-5 pr-2"
            style={{
              backgroundColor: "rgba(255,255,255,0.06)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.08)",
            }}
          >
            <TextInput
              testID="chat-input"
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask, or say what you feel like..."
              placeholderTextColor={MUTED}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              className="flex-1 text-[15px] text-white"
            />
            <Pressable
              testID="send-button"
              onPress={handleSend}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "rgba(139,92,246,0.18)",
              }}
              className="items-center justify-center active:opacity-70"
            >
              <Send size={17} color={ACCENT} />
            </Pressable>
          </View>

          <Pressable
            testID="mic-button"
            onPress={handleMic}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: ACCENT,
              marginLeft: 12,
              shadowColor: ACCENT,
              shadowOpacity: 0.5,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 4 },
            }}
            className="items-center justify-center active:opacity-80"
          >
            <Mic size={22} color="#ffffff" fill="#ffffff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Toast
        message={toast ?? ""}
        visible={!!toast}
        bottomOffset={insets.bottom + 96}
      />

      <DevicePickerSheet
        visible={pickerVisible}
        sessions={sessionsQuery.data ?? []}
        selectedSessionId={selectedSession?.sessionId ?? null}
        onSelect={handleSelectDevice}
        onClose={() => setPickerVisible(false)}
      />
    </View>
  );
}
