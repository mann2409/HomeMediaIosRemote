import type { DeviceSession, PlaybackResult, ResumeItem } from "../../types";
import { fetchWithTimeout, joinUrl } from "./http";
import type { LibraryItem, MediaProvider } from "./types";

const LIBRARY_CAP = 40;
/** Jellyfin runtimes are in "ticks" (100ns). 1 minute = 600,000,000 ticks. */
const TICKS_PER_MINUTE = 600_000_000;

interface JellyfinItem {
  Id?: string;
  Name?: string;
  ProductionYear?: number;
  RunTimeTicks?: number;
  Genres?: string[];
  Type?: string;
  UserData?: {
    PlayedPercentage?: number;
    PlaybackPositionTicks?: number;
  };
}

interface JellyfinItemsResponse {
  Items?: JellyfinItem[];
}

interface JellyfinSession {
  Id?: string;
  DeviceName?: string;
  Client?: string;
  SupportsRemoteControl?: boolean;
}

function jellyfinType(type: unknown): "movie" | "show" {
  return type === "Series" || type === "Season" || type === "Episode" ? "show" : "movie";
}

function ticksToMinutes(ticks: unknown): number {
  return typeof ticks === "number" && ticks > 0 ? Math.round(ticks / TICKS_PER_MINUTE) : 0;
}

function toLibraryItem(item: JellyfinItem): LibraryItem {
  return {
    itemId: String(item.Id ?? ""),
    title: item.Name ?? "Untitled",
    year: typeof item.ProductionYear === "number" ? item.ProductionYear : 0,
    runtimeMinutes: ticksToMinutes(item.RunTimeTicks),
    genre: item.Genres?.[0] ?? "Unknown",
    type: jellyfinType(item.Type),
  };
}

/**
 * Jellyfin adapter.
 *
 * Auth: the `Authorization: MediaBrowser Token="<key>"` header. Jellyfin also
 * accepts `X-Emby-Token` / `?api_key=`; we use the canonical Authorization form.
 */
export class JellyfinProvider implements MediaProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly userId: string
  ) {}

  private headers(): Record<string, string> {
    return {
      Accept: "application/json",
      Authorization: `MediaBrowser Token="${this.apiKey}"`,
    };
  }

  private async getJson<T>(path: string): Promise<T | null> {
    try {
      const res = await fetchWithTimeout(joinUrl(this.baseUrl, path), {
        headers: this.headers(),
      });
      if (!res.ok) {
        console.warn(`[jellyfin] ${path} -> HTTP ${res.status}`);
        return null;
      }
      return (await res.json()) as T;
    } catch (err) {
      console.warn(`[jellyfin] ${path} request failed:`, err);
      return null;
    }
  }

  async listSessions(): Promise<DeviceSession[]> {
    const sessions = await this.getJson<JellyfinSession[]>("/Sessions");
    if (!Array.isArray(sessions)) return [];
    return sessions
      .filter((s) => s.Id)
      .map((s) => ({
        sessionId: String(s.Id),
        deviceName: s.DeviceName ?? "Jellyfin Device",
        clientType: s.Client ?? "Jellyfin",
        active: s.SupportsRemoteControl === true,
      }));
  }

  private itemsPath(extra: string): string {
    const base =
      `/Users/${encodeURIComponent(this.userId)}/Items` +
      `?Recursive=true&IncludeItemTypes=Movie,Series` +
      `&Fields=Genres,RunTimeTicks,ProductionYear` +
      `&Limit=${LIBRARY_CAP}`;
    return extra ? `${base}${extra}` : base;
  }

  async searchLibrary(query: string): Promise<LibraryItem[]> {
    const res = await this.getJson<JellyfinItemsResponse>(
      this.itemsPath(`&searchTerm=${encodeURIComponent(query)}`)
    );
    return (res?.Items ?? []).filter((i) => i.Id).map(toLibraryItem);
  }

  async listLibrary(): Promise<LibraryItem[]> {
    const res = await this.getJson<JellyfinItemsResponse>(this.itemsPath(""));
    const items = (res?.Items ?? []).filter((i) => i.Id).map(toLibraryItem);
    if (items.length >= LIBRARY_CAP) {
      console.log(`[jellyfin] listLibrary capped at ${LIBRARY_CAP} items for prompt bounds`);
    }
    return items;
  }

  async getResume(): Promise<ResumeItem[]> {
    const res = await this.getJson<JellyfinItemsResponse>(
      `/Users/${encodeURIComponent(this.userId)}/Items/Resume` +
        `?Recursive=true&Fields=RunTimeTicks`
    );
    return (res?.Items ?? [])
      .filter((i) => i.Id)
      .map((item) => {
        const itemId = String(item.Id);
        let progressPercent = 0;
        if (typeof item.UserData?.PlayedPercentage === "number") {
          progressPercent = Math.round(item.UserData.PlayedPercentage);
        } else if (
          typeof item.UserData?.PlaybackPositionTicks === "number" &&
          typeof item.RunTimeTicks === "number" &&
          item.RunTimeTicks > 0
        ) {
          progressPercent = Math.round(
            (item.UserData.PlaybackPositionTicks / item.RunTimeTicks) * 100
          );
        }
        return {
          itemId,
          title: item.Name ?? "Untitled",
          type: jellyfinType(item.Type),
          progressPercent: Math.min(100, Math.max(0, progressPercent)),
          gradientSeed: itemId,
        } satisfies ResumeItem;
      });
  }

  async startPlayback(itemId: string, sessionId: string): Promise<PlaybackResult> {
    const sessions = await this.listSessions();
    const session = sessions.find((s) => s.sessionId === sessionId);
    if (!session) {
      return { status: "error", message: `No device session found for sessionId "${sessionId}".` };
    }

    try {
      const res = await fetchWithTimeout(
        joinUrl(
          this.baseUrl,
          `/Sessions/${encodeURIComponent(sessionId)}/Playing` +
            `?itemIds=${encodeURIComponent(itemId)}&playCommand=PlayNow`
        ),
        { method: "POST", headers: this.headers() }
      );
      if (!res.ok) {
        return {
          status: "error",
          message: `Jellyfin playback failed (HTTP ${res.status}).`,
        };
      }
    } catch (err) {
      console.warn("[jellyfin] startPlayback failed:", err);
      return { status: "error", message: "Jellyfin playback request failed." };
    }

    // Resolve a friendly title for the now-playing payload (best-effort).
    let title = "Selected title";
    const item = await this.getJson<JellyfinItem>(
      `/Users/${encodeURIComponent(this.userId)}/Items/${encodeURIComponent(itemId)}`
    );
    if (item?.Name) title = item.Name;

    return {
      status: "playing",
      nowPlaying: {
        itemId,
        title,
        sessionId: session.sessionId,
        deviceName: session.deviceName,
      },
    };
  }
}
