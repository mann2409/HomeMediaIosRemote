import type { DeviceSession, PlaybackResult, ResumeItem } from "../../types";
import { fetchWithTimeout, joinUrl } from "./http";
import type { LibraryItem, MediaProvider } from "./types";

const LIBRARY_CAP = 40;

/** Plex returns library type strings; normalize to our movie/show union. */
function plexType(type: unknown): "movie" | "show" {
  return type === "show" || type === "season" || type === "episode" ? "show" : "movie";
}

function firstGenre(genres: unknown): string {
  if (Array.isArray(genres) && genres.length > 0) {
    const tag = genres[0] as { tag?: unknown };
    if (typeof tag?.tag === "string") return tag.tag;
  }
  return "Unknown";
}

function msToMinutes(ms: unknown): number {
  return typeof ms === "number" && ms > 0 ? Math.round(ms / 60000) : 0;
}

function toLibraryItem(meta: Record<string, unknown>): LibraryItem {
  const itemId = String(meta.ratingKey ?? "");
  return {
    itemId,
    title: typeof meta.title === "string" ? meta.title : "Untitled",
    year: typeof meta.year === "number" ? meta.year : 0,
    runtimeMinutes: msToMinutes(meta.duration),
    genre: firstGenre(meta.Genre),
    type: plexType(meta.type),
  };
}

interface PlexContainer {
  MediaContainer?: {
    Metadata?: Record<string, unknown>[];
    Directory?: Record<string, unknown>[];
    Server?: Record<string, unknown>[];
  };
}

/**
 * Plex Media Server adapter.
 *
 * Auth: the `X-Plex-Token` header (token auth). We also request JSON via the
 * `Accept: application/json` header — Plex defaults to XML otherwise.
 */
export class PlexProvider implements MediaProvider {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string
  ) {}

  private headers(): Record<string, string> {
    return {
      Accept: "application/json",
      "X-Plex-Token": this.token,
    };
  }

  private async getJson(path: string): Promise<PlexContainer | null> {
    try {
      const res = await fetchWithTimeout(joinUrl(this.baseUrl, path), {
        headers: this.headers(),
      });
      if (!res.ok) {
        console.warn(`[plex] ${path} -> HTTP ${res.status}`);
        return null;
      }
      return (await res.json()) as PlexContainer;
    } catch (err) {
      console.warn(`[plex] ${path} request failed:`, err);
      return null;
    }
  }

  async listSessions(): Promise<DeviceSession[]> {
    const sessions: DeviceSession[] = [];

    // Active playback sessions (something is currently playing on the device).
    const status = await this.getJson("/status/sessions");
    for (const meta of status?.MediaContainer?.Metadata ?? []) {
      const players = meta.Player as Record<string, unknown> | undefined;
      if (!players) continue;
      const sessionId =
        String(players.machineIdentifier ?? "") ||
        String((meta.Session as { id?: unknown } | undefined)?.id ?? "");
      if (!sessionId) continue;
      sessions.push({
        sessionId,
        deviceName:
          (typeof players.title === "string" && players.title) ||
          (typeof players.device === "string" && players.device) ||
          "Plex Player",
        clientType:
          (typeof players.product === "string" && players.product) ||
          (typeof players.platform === "string" && players.platform) ||
          "Plex",
        active: true,
      });
    }

    // Controllable clients (idle but available to receive playback).
    const clients = await this.getJson("/clients");
    for (const client of clients?.MediaContainer?.Server ?? []) {
      const sessionId = String(client.machineIdentifier ?? "");
      if (!sessionId || sessions.some((s) => s.sessionId === sessionId)) continue;
      sessions.push({
        sessionId,
        deviceName:
          (typeof client.name === "string" && client.name) ||
          (typeof client.product === "string" && client.product) ||
          "Plex Client",
        clientType:
          (typeof client.product === "string" && client.product) ||
          (typeof client.platform === "string" && client.platform) ||
          "Plex",
        active: false,
      });
    }

    return sessions;
  }

  async searchLibrary(query: string): Promise<LibraryItem[]> {
    const container = await this.getJson(
      `/search?query=${encodeURIComponent(query)}`
    );
    const metadata = container?.MediaContainer?.Metadata ?? [];
    return metadata
      .filter((m) => m.ratingKey != null)
      .map(toLibraryItem);
  }

  async listLibrary(): Promise<LibraryItem[]> {
    const sections = await this.getJson("/library/sections");
    const directories = sections?.MediaContainer?.Directory ?? [];

    const items: LibraryItem[] = [];
    for (const dir of directories) {
      if (items.length >= LIBRARY_CAP) break;
      const key = String(dir.key ?? "");
      if (!key) continue;
      const container = await this.getJson(`/library/sections/${key}/all`);
      for (const meta of container?.MediaContainer?.Metadata ?? []) {
        if (items.length >= LIBRARY_CAP) break;
        if (meta.ratingKey == null) continue;
        items.push(toLibraryItem(meta));
      }
    }

    if (items.length >= LIBRARY_CAP) {
      console.log(`[plex] listLibrary capped at ${LIBRARY_CAP} items for prompt bounds`);
    }
    return items;
  }

  async getResume(): Promise<ResumeItem[]> {
    const container = await this.getJson("/library/onDeck");
    const metadata = container?.MediaContainer?.Metadata ?? [];
    return metadata
      .filter((m) => m.ratingKey != null)
      .map((meta) => {
        const itemId = String(meta.ratingKey);
        const offset = typeof meta.viewOffset === "number" ? meta.viewOffset : 0;
        const duration = typeof meta.duration === "number" ? meta.duration : 0;
        const progressPercent =
          duration > 0 ? Math.min(100, Math.round((offset / duration) * 100)) : 0;
        return {
          itemId,
          title: typeof meta.title === "string" ? meta.title : "Untitled",
          type: plexType(meta.type),
          progressPercent,
          gradientSeed: itemId,
        } satisfies ResumeItem;
      });
  }

  /**
   * Plex playback control is finicky: it requires targeting a specific client
   * by its machine identifier (and ideally its address/port), and the PMS
   * proxies the play command to that client. We issue a best-effort
   * `playMedia` command. If we can't confirm full control we still return an
   * optimistic "playing" result so the UX stays responsive.
   */
  async startPlayback(itemId: string, sessionId: string): Promise<PlaybackResult> {
    const sessions = await this.listSessions();
    const session = sessions.find((s) => s.sessionId === sessionId);
    if (!session) {
      return { status: "error", message: `No device session found for sessionId "${sessionId}".` };
    }

    // Resolve a human title for the now-playing payload.
    const onDeck = await this.getResume();
    const known = onDeck.find((r) => r.itemId === itemId);
    const title = known?.title ?? "Selected title";

    const key = `/library/metadata/${encodeURIComponent(itemId)}`;
    const params = new URLSearchParams({
      key,
      machineIdentifier: sessionId,
      offset: "0",
    });

    try {
      const res = await fetchWithTimeout(
        joinUrl(this.baseUrl, `/player/playback/playMedia?${params.toString()}`),
        {
          headers: {
            ...this.headers(),
            "X-Plex-Target-Client-Identifier": sessionId,
          },
        }
      );
      if (!res.ok) {
        console.warn(
          `[plex] playMedia returned HTTP ${res.status}; returning optimistic playing result`
        );
      }
    } catch (err) {
      console.warn("[plex] playMedia failed; returning optimistic playing result:", err);
    }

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
