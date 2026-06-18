import { api } from "@/lib/api/api";
import type {
  ChatResponse,
  DeviceSession,
  PlaybackResult,
  Recommendation,
  ResumeItem,
} from "./types";

export const getSessions = () =>
  api.get<DeviceSession[]>("/api/tools/sessions");

export const getResume = () => api.get<ResumeItem[]>("/api/tools/resume");

export const getRecommendations = () =>
  api.get<Recommendation[]>("/api/tools/recommendations");

export const postPlayback = (itemId: string, sessionId: string) =>
  api.post<PlaybackResult>("/api/tools/playback", { itemId, sessionId });

export const postChat = (message: string, sessionId: string) =>
  api.post<ChatResponse>("/api/chat", { message, sessionId });
