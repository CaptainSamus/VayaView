/**
 * TMDB pictures. The paths come from the metadata match (`/abc.jpg`); the local
 * VayaView server caches and serves them from `/api/art/...` so every screen
 * (PC, Fire TV, phone, 3D store) loads posters fast over LAN with no CORS or
 * external CDN hiccups.
 */
export function posterUrl(path: string | null | undefined, width: 185 | 342 | 500 = 342): string | null {
  if (!path) return null;
  if (path.startsWith("/api/") || /^https?:\/\//i.test(path)) return path;
  return `/api/art/w${width}${path.startsWith("/") ? path : `/${path}`}`;
}

export function backdropUrl(path: string | null | undefined, width: 780 | 1280 = 1280): string | null {
  if (!path) return null;
  if (path.startsWith("/api/") || /^https?:\/\//i.test(path)) return path;
  return `/api/art/w${width}${path.startsWith("/") ? path : `/${path}`}`;
}
