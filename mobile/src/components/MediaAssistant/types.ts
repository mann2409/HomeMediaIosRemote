// Mirrors backend src/types.ts for the media-assistant feature.

export interface DeviceSession {
  sessionId: string;
  deviceName: string;
  clientType: string;
  active: boolean;
}

export interface ResumeItem {
  itemId: string;
  title: string;
  type: "movie" | "show";
  progressPercent: number;
  gradientSeed: string;
}

export interface Recommendation {
  itemId: string;
  title: string;
  year: number;
  runtimeMinutes: number;
  genre: string;
  badgeText: string;
  gradientSeed: string;
}

export interface ChatResponse {
  reply: string;
  played?: { itemId: string; title: string; deviceName: string } | null;
}

export interface PlaybackResult {
  status: "playing" | "error";
  nowPlaying?: {
    itemId: string;
    title: string;
    sessionId: string;
    deviceName: string;
  };
  message?: string;
}
