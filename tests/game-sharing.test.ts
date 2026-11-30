import {expect,it} from 'vitest';
import {CLUBHOUSE_PUBLIC_ORIGIN,gameplayImage,publicShareTarget,shareDestinations,shareGame} from '../src/lib/game-sharing';
import {facebookShareMeta} from '../server/facebook-sharing';
import {legacyPublicRedirect} from '../server/public-origin';
it('removes invitation and auth details from public shares',()=>{expect(publicShareTarget('/games/rummy?room=ABCD1234&token=secret#hand','https://clubhouse.test')).toBe('https://clubhouse.test/games/rummy');expect(()=>publicShareTarget('https://other.test/','https://clubhouse.test')).toThrow();});
it('recognizes aliases and escapes platform share text',()=>{expect(shareGame('/games/quintsee')?.slug).toBe('five-dice');expect(gameplayImage('/games/backgammon')).toBe('/sharing/backgammon.jpg');expect(gameplayImage('/games/go-fish')).toBe('/sharing/go-fish.jpg');const links=shareDestinations('https://clubhouse.test/games/rummy','Rummy+ & friends');expect(links.map(x=>x.name)).toEqual(['Facebook','WhatsApp','Telegram','Email','Text message']);expect(new URL(links[0].href).searchParams.get('u')).toBe('https://clubhouse.test/games/rummy');});
it('serves game-specific image metadata to crawlers without executing JavaScript',async()=>{const html='<!doctype html><head><meta property="og:image" content="old" /><meta name="twitter:image" content="old" /></head>';const result=await facebookShareMeta(html,new URL('https://clubhouse.test/games/quintsee?room=ABCD1234'));expect(result).toContain(`${CLUBHOUSE_PUBLIC_ORIGIN}/sharing/five-dice.jpg`);expect(result).toContain(`property="og:url" content="${CLUBHOUSE_PUBLIC_ORIGIN}/games/quintsee"`);expect(result).not.toContain('ABCD1234');expect(result.match(/property="og:image"/g)).toHaveLength(1);});
it('falls back to the Clubhouse image outside game pages',async()=>{expect(await facebookShareMeta('<head></head>',new URL('https://clubhouse.test/store'))).toContain('/branding/clubhouse-share.jpg');});
it('retires provider URLs while preserving game invitations',()=>{
  expect(legacyPublicRedirect('https://cayeas-clubhouse-private.cayea-digita-4371.chatgpt.site/games/rummy?room=ABCD1234#table')).toBe('https://cayeasgameclubhouse.site/games/rummy?room=ABCD1234#table');
  expect(legacyPublicRedirect('https://cayeasgameclubhouse.site/games/rummy?room=ABCD1234')).toBeNull();
});

it('publishes the Go Fish gameplay photo on the public domain', async () => {
  const result = await facebookShareMeta('<head></head>', new URL('https://clubhouse.test/games/go-fish'));
  expect(result).toContain(`property="og:image" content="${CLUBHOUSE_PUBLIC_ORIGIN}/sharing/go-fish.jpg"`);
  expect(result).toContain(`name="twitter:image" content="${CLUBHOUSE_PUBLIC_ORIGIN}/sharing/go-fish.jpg"`);
});
