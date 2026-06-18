import type { DeviceSession, PlaybackResult, ResumeItem } from "../../types";

/**
 * Minimal library item shape consumed by search results and the
 * recommendations Claude prompt.
 */
export interface LibraryItem {
  itemId: string;
  title: string;
  year: number;
  runtimeMinutes: number;
  genre: string;
  type: "movie" | "show";
}

/**
 * A media-server backend (Plex, Jellyfin, or the built-in mock).
 *
 * Implementations MUST degrade gracefully: network/auth failures should
 * resolve to empty arrays (for list-style calls) or an error PlaybackResult
 * rather than throwing, so the app keeps working when a server is down.
 */
export interface MediaProvider {
  listSessions(): Promise<DeviceSession[]>;
  searchLibrary(query: string): Promise<LibraryItem[]>;
  /** Full / sampled library used to seed the recommendations Claude call. */
  listLibrary(): Promise<LibraryItem[]>;
  getResume(): Promise<ResumeItem[]>;
  startPlayback(itemId: string, sessionId: string): Promise<PlaybackResult>;
}
