import { CLUBHOUSE_DESCRIPTION, isRetiredPokerDiceGame, POKER_DICE_RETIREMENT, RETIRED_POKER_DICE_GAMES } from '../src/lib/clubhouse-updates';
import {CLUBHOUSE_PUBLIC_ORIGIN,gameplayImage,publicShareTarget} from '../src/lib/game-sharing';
import type { D1Binding } from './database';
import { ACHIEVEMENTS } from '../src/lib/achievement-catalog';
import { GAME_LIBRARY } from '../src/lib/game-library';
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Share previews expose game names and a chosen earned badge, never player details. */
export async function facebookShareMeta(html: string, url: URL, db?: D1Binding) {
  let title = "Cayea’s Game Clubhouse", description = CLUBHOUSE_DESCRIPTION;
  const slug = /^\/games\/([a-z0-9-]+)$/.exec(url.pathname)?.[1];
  const game = slug ? GAME_LIBRARY[slug === 'quintsee' ? 'five-dice' : slug] : null;
  if (isRetiredPokerDiceGame(slug)) {
    title = `${RETIRED_POKER_DICE_GAMES[slug]} is no longer available · Cayea’s Game Clubhouse`;
    description = POKER_DICE_RETIREMENT;
  } else if (game) { title = `${game.label} · Cayea’s Game Clubhouse`; description = `Play ${game.label} at Cayea’s Game Clubhouse. ${game.mode}. Join your friends for your next game.`; }
  let earnedAchievement=false;
  const player = /^\/players\/([a-f0-9-]{36})$/i.exec(url.pathname)?.[1], achievement = ACHIEVEMENTS.find(a => a.id === url.searchParams.get('achievement'));
  if (player && achievement && db) {
    try {
      const earned = await db.prepare("SELECT 1 AS earned FROM economy_ledger WHERE user_id=? AND source=? LIMIT 1").bind(player, `badge:${achievement.id}`).first();
      if (earned) { earnedAchievement=true; title = `${achievement.name} · Clubhouse achievement`; description = `A Clubhouse player earned ${achievement.name}. ${achievement.description}`; }
    } catch { /* Sharing is available even if reward services are temporarily down. */ }
  }
  const cleanUrl=new URL(url.href);if(!earnedAchievement)cleanUrl.search='';
  const image=new URL(gameplayImage(url.pathname),CLUBHOUSE_PUBLIC_ORIGIN).href,canonical=publicShareTarget(cleanUrl.pathname+cleanUrl.search,CLUBHOUSE_PUBLIC_ORIGIN),alt=game?`${game.label} sample gameplay at Cayea’s Game Clubhouse`:'Cayea’s Game Clubhouse';
  const tags:Record<string,string>={'og:title':title,'og:description':description,'og:url':canonical,'og:image':image,'og:image:secure_url':image,'og:image:type':'image/jpeg','og:image:width':'1200','og:image:height':'630','og:image:alt':alt,'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':image,'twitter:image:alt':alt};
  for(const [name,value] of Object.entries(tags)){const attr=name.startsWith('twitter:')?'name':'property',tag=`<meta ${attr}="${name}" content="${escape(value)}" />`,re=new RegExp(`<meta ${attr}="${name}"[^>]*>`);html=re.test(html)?html.replace(re,()=>tag):html.includes('</head>')?html.replace('</head>',`${tag}</head>`):html+tag;}
  return html;
}
