import type { FishState } from './go-fish';

/** Only the asker receives the opponent's Go Fish response. Revision identifies
 * the response so polling the same table cannot replay its notification. */
export function fishNoticeKey(code: string, revision: number, state: Pick<FishState, 'request' | 'finished'>, seat: number): string | null {
  return !state.finished && state.request?.phase === 'draw' && state.request.asker === seat
    ? `${code}:${revision}` : null;
}
