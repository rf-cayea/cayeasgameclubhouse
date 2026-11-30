export const facebookReturn = typeof window === 'undefined' ? null : (() => {
  const url = new URL(window.location.href), hash = new URLSearchParams(url.hash.slice(1));
  return { error: url.searchParams.get('error') || hash.get('error'), code: url.searchParams.get('code') };
})();
