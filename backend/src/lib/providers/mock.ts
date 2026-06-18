import type { DeviceSession, PlaybackResult, ResumeItem } from "../../types";
import type { LibraryItem, MediaProvider } from "./types";

export const MOCK_SESSIONS: DeviceSession[] = [
  { sessionId: "s1", deviceName: "Lounge Apple TV", clientType: "Apple TV", active: true },
  { sessionId: "s2", deviceName: "Bedroom Roku", clientType: "Roku", active: true },
  { sessionId: "s3", deviceName: "Kitchen iPad", clientType: "iPad", active: false },
];

export const MOCK_LIBRARY: LibraryItem[] = [
  { itemId: "lib-dune-2", title: "Dune: Part Two", year: 2024, runtimeMinutes: 166, genre: "Sci-Fi", type: "movie" },
  { itemId: "lib-the-bear", title: "The Bear", year: 2022, runtimeMinutes: 30, genre: "Drama", type: "show" },
  { itemId: "lib-past-lives", title: "Past Lives", year: 2023, runtimeMinutes: 105, genre: "Romance", type: "movie" },
  { itemId: "lib-oppenheimer", title: "Oppenheimer", year: 2023, runtimeMinutes: 180, genre: "Drama", type: "movie" },
  { itemId: "lib-poor-things", title: "Poor Things", year: 2023, runtimeMinutes: 141, genre: "Fantasy", type: "movie" },
  { itemId: "lib-last-of-us", title: "The Last of Us", year: 2023, runtimeMinutes: 55, genre: "Drama", type: "show" },
  { itemId: "lib-severance", title: "Severance", year: 2022, runtimeMinutes: 50, genre: "Thriller", type: "show" },
  { itemId: "lib-blade-runner-2049", title: "Blade Runner 2049", year: 2017, runtimeMinutes: 164, genre: "Sci-Fi", type: "movie" },
  { itemId: "lib-everything-everywhere", title: "Everything Everywhere All at Once", year: 2022, runtimeMinutes: 139, genre: "Sci-Fi", type: "movie" },
  { itemId: "lib-the-zone-of-interest", title: "The Zone of Interest", year: 2023, runtimeMinutes: 105, genre: "Drama", type: "movie" },
  { itemId: "lib-shogun", title: "Shogun", year: 2024, runtimeMinutes: 60, genre: "Drama", type: "show" },
  { itemId: "lib-fallout", title: "Fallout", year: 2024, runtimeMinutes: 60, genre: "Sci-Fi", type: "show" },
];

export const MOCK_RESUME: ResumeItem[] = [
  { itemId: "lib-the-bear", title: "The Bear", type: "show", progressPercent: 35, gradientSeed: "lib-the-bear" },
  { itemId: "lib-dune-2", title: "Dune: Part Two", type: "movie", progressPercent: 68, gradientSeed: "lib-dune-2" },
  { itemId: "lib-severance", title: "Severance", type: "show", progressPercent: 12, gradientSeed: "lib-severance" },
  { itemId: "lib-oppenheimer", title: "Oppenheimer", type: "movie", progressPercent: 90, gradientSeed: "lib-oppenheimer" },
];

/**
 * The default provider. Pure in-memory mock data; never fails.
 */
export class MockProvider implements MediaProvider {
  async listSessions(): Promise<DeviceSession[]> {
    return MOCK_SESSIONS;
  }

  async searchLibrary(query: string): Promise<LibraryItem[]> {
    const q = query.toLowerCase();
    return MOCK_LIBRARY.filter(
      (item) => item.title.toLowerCase().includes(q) || item.genre.toLowerCase().includes(q)
    );
  }

  async listLibrary(): Promise<LibraryItem[]> {
    return MOCK_LIBRARY;
  }

  async getResume(): Promise<ResumeItem[]> {
    return MOCK_RESUME;
  }

  async startPlayback(itemId: string, sessionId: string): Promise<PlaybackResult> {
    const item = MOCK_LIBRARY.find((i) => i.itemId === itemId);
    const session = MOCK_SESSIONS.find((s) => s.sessionId === sessionId);

    if (!item) {
      return { status: "error", message: `No library item found for itemId "${itemId}".` };
    }
    if (!session) {
      return { status: "error", message: `No device session found for sessionId "${sessionId}".` };
    }

    return {
      status: "playing",
      nowPlaying: {
        itemId: item.itemId,
        title: item.title,
        sessionId: session.sessionId,
        deviceName: session.deviceName,
      },
    };
  }
}
