import { CLUBHOUSE_PUBLIC_ORIGIN } from '../src/lib/game-sharing';

export function legacyPublicRedirect(requestUrl: string) {
  const incoming = new URL(requestUrl);
  if (!incoming.hostname.endsWith('.chatgpt.site')) return null;

  return new URL(
    `${incoming.pathname}${incoming.search}${incoming.hash}`,
    CLUBHOUSE_PUBLIC_ORIGIN,
  ).href;
}
