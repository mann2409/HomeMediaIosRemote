import { api } from "@/lib/api/api";
import type {
  ChatResponse,
  DeviceSession,
  PlaybackResult,
  Recommendation,
  ResumeItem,
} from "./types";

// All list fetchers default to [] so a slow/failed/timed-out request never
// resolves to undefined (which crashes React Query) — the UI just shows empty.
export const getSessions = async () =>
  (await api.get<DeviceSession[]>("/api/tools/sessions")) ?? [];

export const getResume = async () =>
  (await api.get<ResumeItem[]>("/api/tools/resume")) ?? [];

export const getRecommendations = async () =>
  (await api.get<Recommendation[]>("/api/tools/recommendations")) ?? [];

export const postPlayback = (itemId: string, sessionId: string) =>
  api.post<PlaybackResult>("/api/tools/playback", { itemId, sessionId });

export const postChat = (message: string, sessionId: string) =>
  api.post<ChatResponse>("/api/chat", { message, sessionId });
