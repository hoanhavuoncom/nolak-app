export type NolakEventName =
  | 'page_view'
  | 'tool_selected'
  | 'file_processed_count'
  | 'match_completed_ms'
  | 'pdf_exported'
  | 'share_zalo_clicked';

export type NolakTrackPayload = Record<string, string | number | boolean | undefined>;

export type NolakTrackHandler = (eventName: NolakEventName, payload?: NolakTrackPayload) => void;

let activeHandler: NolakTrackHandler = () => {
  // Wired in Step 6 to privacy-first analytics firewall (src/lib/analytics.ts).
};

export function registerNolakTrackHandler(handler: NolakTrackHandler): void {
  activeHandler = handler;
}

export function emitNolakTrack(eventName: NolakEventName, payload?: NolakTrackPayload): void {
  try {
    activeHandler(eventName, payload);
  } catch {
    // Analytics must never interrupt client-side workflows.
  }
}

export function buildZaloShareUrl(surface: string, path = '/'): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const hashIdx = path.indexOf('#');
    const hash = hashIdx >= 0 ? path.slice(hashIdx) : '';
    let dirPath = (window.location.pathname || '/').replace(/index\.html$/, '');
    if (!dirPath.endsWith('/')) {
      dirPath += '/';
    }
    const url = new URL(dirPath, window.location.origin);
    url.searchParams.set('utm_source', 'zalo_share_peer');
    url.searchParams.set('utm_medium', 'social_viral');
    url.searchParams.set('utm_campaign', 'nolak_launch');
    url.searchParams.set('utm_content', surface);
    if (hash) {
      url.hash = hash;
    }
    return url.toString();
  }

  const url = new URL(path, 'https://nolak.vn');
  url.searchParams.set('utm_source', 'zalo_share_peer');
  url.searchParams.set('utm_medium', 'social_viral');
  url.searchParams.set('utm_campaign', 'nolak_launch');
  url.searchParams.set('utm_content', surface);
  return url.toString();
}
