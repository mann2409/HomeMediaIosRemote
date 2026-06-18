import { env } from "../../env";
import { JellyfinProvider } from "./jellyfin";
import { MockProvider } from "./mock";
import { PlexProvider } from "./plex";
import type { MediaProvider } from "./types";

export type { LibraryItem, MediaProvider } from "./types";

let cached: MediaProvider | null = null;

/**
 * Returns the configured MediaProvider, falling back to the mock provider
 * whenever the selected backend lacks credentials or fails to construct.
 * The instance is cached for the lifetime of the process.
 */
export function getProvider(): MediaProvider {
  if (cached) return cached;

  cached = buildProvider();
  return cached;
}

function buildProvider(): MediaProvider {
  const type = env.MEDIA_SERVER_TYPE;

  try {
    if (type === "plex") {
      if (env.PLEX_BASE_URL && env.PLEX_TOKEN) {
        console.log("[providers] using Plex provider");
        return new PlexProvider(env.PLEX_BASE_URL, env.PLEX_TOKEN);
      }
      console.warn(
        "[providers] MEDIA_SERVER_TYPE=plex but PLEX_BASE_URL/PLEX_TOKEN missing; falling back to mock"
      );
    } else if (type === "jellyfin") {
      if (env.JELLYFIN_BASE_URL && env.JELLYFIN_API_KEY && env.JELLYFIN_USER_ID) {
        console.log("[providers] using Jellyfin provider");
        return new JellyfinProvider(
          env.JELLYFIN_BASE_URL,
          env.JELLYFIN_API_KEY,
          env.JELLYFIN_USER_ID
        );
      }
      console.warn(
        "[providers] MEDIA_SERVER_TYPE=jellyfin but JELLYFIN_BASE_URL/JELLYFIN_API_KEY/JELLYFIN_USER_ID missing; falling back to mock"
      );
    }
  } catch (err) {
    console.warn("[providers] failed to construct provider; falling back to mock:", err);
  }

  if (type === "mock") {
    console.log("[providers] using mock provider (MEDIA_SERVER_TYPE=mock)");
  }
  return new MockProvider();
}
