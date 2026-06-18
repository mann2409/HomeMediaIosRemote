import type { DeviceSession, PlaybackResult } from "../types";
import { getProvider } from "./providers";
import type { LibraryItem } from "./providers/types";

// Re-export shared types and the mock data so existing imports keep working.
export type { LibraryItem } from "./providers/types";
export { MOCK_LIBRARY, MOCK_RESUME, MOCK_SESSIONS } from "./providers/mock";

/**
 * Tool functions used by the /api/chat tool loop and the media routes.
 * These now delegate to the active MediaProvider (real server or mock).
 */
export async function list_sessions(): Promise<DeviceSession[]> {
  return getProvider().listSessions();
}

export async function search_library(query: string): Promise<LibraryItem[]> {
  return getProvider().searchLibrary(query);
}

export async function start_playback(
  itemId: string,
  sessionId: string
): Promise<PlaybackResult> {
  return getProvider().startPlayback(itemId, sessionId);
}
