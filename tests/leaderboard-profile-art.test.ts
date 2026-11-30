import { afterEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { EconomyStore } from '../server/economy';
import { LeaderboardStore, RANKED_WIN_SQL, rankedWinRows } from '../server/leaderboards';
import { SocialStore } from '../server/social';
import { LEADERBOARD_GAMES, leaderboardGameForPath } from '../src/lib/leaderboards';
import { COLLECTIBLE_PROFILE_ART, PROFILE_ART } from '../src/lib/profile-art';
import { profileImageAvatar } from '../src/lib/profile-image';
import { SOCIAL_GAMES } from '../src/lib/social-protocol';
import { isRetiredPokerDiceGame } from '../src/lib/clubhouse-updates';
import { TestD1 } from './helpers/d1';
import { PROFILE_TEST_JPEG } from './helpers/profile-image';

const time = Date.parse('2026-11-29T17:00:00Z');
const databases: TestD1[] = [];
afterEach(() => { for (const db of databases.splice(0)) db.sqlite.close(); });

function setup() {
  const db = new TestD1();
  databases.push(db);
  const store = new LeaderboardStore(db, () => time);
  const economy = new EconomyStore(db, () => time);
  const social = new SocialStore(db);
  return { db, store, economy, social };
}

describe('clubhouse multiplayer leaderboards and artwork', () => {
  it('covers every active multiplayer game and opens Quintsee’s own board', () => {
    expect(Object.keys(LEADERBOARD_GAMES).sort()).toEqual(SOCIAL_GAMES.filter(game => !isRetiredPokerDiceGame(game)).sort());
    expect(leaderboardGameForPath('/games/quintsee')).toBe('five-dice');
    expect(leaderboardGameForPath('/games/mahjong')).toBeUndefined();
  });

  it('shows the ranked top 50 for the selected game, profile art and the signed-in player outside the top 50', async () => {
    const { db, store } = setup();
    const users = Array.from({ length: 52 }, () => randomUUID());
    const custom = profileImageAvatar('circle', PROFILE_TEST_JPEG);
    const rank = db.sqlite.prepare(RANKED_WIN_SQL);
    const profile = db.sqlite.prepare('INSERT INTO social_profiles(user_id,gamer_name,name_key,avatar,name_flagged,created_at,updated_at) VALUES(?,?,?,?,?,?,?)');
    for (const [index, id] of users.entries()) {
      profile.run(id, `Gamer${index}`, `gamer${index}`, index === 0 ? custom : index === 1 ? PROFILE_ART[0]!.id : 'ruby', index === 2 ? 1 : 0, time, time);
      for (const row of rankedWinRows('go-fish', randomUUID(), 'online', [id], time - 1000 + index)) rank.run(...row);
    }
    for (const game of ['mancala', 'crown-court']) {
      for (const row of rankedWinRows(game, randomUUID(), 'online', [users[51]!], time)) rank.run(...row);
    }

    const view = await store.read('week', null, users[51], 'go-fish');
    expect(view.entries).toHaveLength(50);
    expect(view.entries[0]).toMatchObject({ rank: 1, userId: users[0], avatar: custom, cash: 0 });
    expect(view.entries[1]?.avatar).toBe(PROFILE_ART[0]!.id);
    expect(view.entries[2]).toMatchObject({ name: 'Clubhouse player', avatar: 'jade' });
    expect(view.mine).toMatchObject({ rank: 52, wins: 1 });
    expect((await store.read('month', null, null, 'mancala')).entries).toMatchObject([{ userId: users[51], wins: 1 }]);
    expect((await store.read('week', null)).entries[0]).toMatchObject({ userId: users[51], wins: 2, cash: 1000 });
    await expect(store.read('week', null, null, 'crown-court')).rejects.toMatchObject({ status: 400 });

    db.sqlite.prepare('INSERT INTO social_blocks(blocker_id,blocked_id,created_at) VALUES(?,?,?)').run(users[51]!, users[0]!, time);
    expect((await store.read('week', null, users[51], 'go-fish')).entries[0]).toMatchObject({ name: 'Clubhouse player', avatar: 'jade' });
  });

  it('records verified Go Fish, Mancala, Cribbage and Billiards results once and ignores computer, draw and guest results', async () => {
    const { economy, store } = setup();
    const first = { principal: `member:${randomUUID()}` };
    const second = { principal: `member:${randomUUID()}` };
    const members = [first.principal, second.principal];
    await Promise.all([economy.ensureMember(first), economy.ensureMember(second)]);
    const fish = randomUUID();
    await economy.settleGoFish(first.principal, fish, 0, false, 'normal', members);
    await economy.settleGoFish(first.principal, fish, 0, false, 'normal', members);
    await economy.settleGoFish(first.principal, randomUUID(), 0, true, 'normal', [first.principal, 'computer:1']);
    expect((await store.read('week', null, null, 'go-fish')).entries).toMatchObject([{ userId: first.principal.slice(7), wins: 1 }]);
    for (const game of ['mancala', 'cribbage', 'billiards'] as const) {
      const room = { code: '12345678', seat: 0, computer: false, state: { winner: 0, message: 'Finished', shots: 4 } };
      await economy.settleBilliards(first.principal, room, members, game);
      await economy.settleBilliards(first.principal, room, members, game);
      await economy.settleBilliards(first.principal, { ...room, code: '23456789', state: { ...room.state, winner: 'draw' } }, members, game);
      await economy.settleBilliards(first.principal, { ...room, code: '34567890' }, [first.principal, 'guest:local'], game);
      expect((await store.read('week', null, null, game)).entries).toMatchObject([{ userId: first.principal.slice(7), wins: 1 }]);
    }
  });

  it('packs ten free options and twenty paid pieces and verifies store ownership before equipping', async () => {
    const { economy, social } = setup();
    expect(PROFILE_ART.filter(art => art.kind === 'free')).toHaveLength(10);
    expect(COLLECTIBLE_PROFILE_ART.filter(art => art.kind === 'emblems')).toHaveLength(10);
    expect(COLLECTIBLE_PROFILE_ART.filter(art => art.kind === 'portraits')).toHaveLength(10);
    const actor = { principal: `member:${randomUUID()}` };
    await economy.ensureMember(actor, { wallet: { points: 1000, owned: [], equipped: {} }, awards: [] });
    const profile = await social.ensureProfile(actor);
    const edit = { operation: 'profile', gamerName: profile.gamerName, bio: '', avatar: PROFILE_ART[0]!.id };
    expect((await social.command(actor, edit)).profile?.avatar).toBe(edit.avatar);
    const paid = COLLECTIBLE_PROFILE_ART[0]!.id;
    await expect(social.command(actor, { ...edit, avatar: paid })).rejects.toMatchObject({ code: 'not_owned' });
    const result = await economy.command(actor, { operation: 'purchase', itemId: paid, payment: 'cash' });
    expect(result.wallet.owned).toContain(paid);
    expect(result.wallet.points).toBeLessThan(1000);
    expect((await social.command(actor, { ...edit, avatar: paid })).profile?.avatar).toBe(paid);
  });
});

it('includes verified older room wins on the game boards without changing overall reward rankings', async () => {
  const { db, store, economy } = setup();
  const winner = randomUUID(), opponent = randomUUID();
  await economy.ensureMember({ principal: `member:${winner}` });
  const completedAt = Date.parse('2026-11-22T18:00:00Z');
  const dayKey = '2026-11-22';
  const cases = [
    ['go-fish', 'go_fish_rooms', 'go-fish:win:'],
    ['mancala', 'mancala_rooms', 'mancala-complete:'],
    ['cribbage', 'cribbage_rooms', 'cribbage-complete:'],
    ['billiards', 'billiards_rooms', 'billiards-complete:'],
  ] as const;
  const daily = db.sqlite.prepare('INSERT INTO daily_match_events VALUES(?,?,?,?,?)');
  const ledger = db.sqlite.prepare("INSERT INTO economy_ledger(id,user_id,source,kind,currency,amount,label,detail,created_at) VALUES(?,?,?,'reward','points',60,'Match complete',?,?)");
  const verified = { won: true, computer: false };
  for (const [game, table, source] of cases) {
    db.sqlite.exec(`CREATE TABLE IF NOT EXISTS ${table}(code TEXT PRIMARY KEY, data TEXT NOT NULL)`);
    const addRoom = db.sqlite.prepare(`INSERT INTO ${table}(code,data) VALUES(?,?)`);
    for (const [code, players, detail] of [
      ['AA000001', [`member:${winner}`, `member:${opponent}`], verified],
      ['AA000002', [`member:${winner}`, 'guest:local'], verified],
      ['AA000003', [`member:${winner}`, 'computer:1'], { ...verified, computer: true }],
      ['AA000004', [`member:${opponent}`, `member:${winner}`], verified],
    ] as const) {
      const match = `${code.toLowerCase()}-0000-0000-0000-000000000000`;
      addRoom.run(code, JSON.stringify({ members: players, computer: detail.computer, state: { winner: 0 } }));
      daily.run(winner, game, match, dayKey, completedAt);
      ledger.run(randomUUID(), winner, source + match, JSON.stringify(detail), completedAt);
    }
    const weekly = await store.read('week', '2026-11-16', winner, game);
    expect(weekly.periods).toContain('2026-11-16');
    expect(weekly.entries).toMatchObject([{ userId: winner, wins: 1, cash: 0 }]);
    expect((await store.read('month', '2026-11-01', winner, game)).mine?.wins).toBe(1);
  }
  expect((await store.read('week', '2026-11-16')).entries).toEqual([]);
  db.sqlite.prepare(RANKED_WIN_SQL).run(...rankedWinRows('go-fish', 'aa000001-0000-0000-0000-000000000000', 'online', [winner], completedAt)[0]!);
  expect((await store.read('week', '2026-11-16', winner, 'go-fish')).mine?.wins).toBe(1);
});
