import {GAME_LIBRARY,gamePath} from './game-library';
export const CLUBHOUSE_PUBLIC_ORIGIN='https://cayeasgameclubhouse.site';
export function shareGame(path:string){const match=/^\/games\/([a-z0-9-]+)\/?$/.exec(path.split(/[?#]/)[0]);const slug=match?.[1]==='quintsee'?'five-dice':match?.[1];return slug&&GAME_LIBRARY[slug]?{slug,...GAME_LIBRARY[slug]}:null;}
export function publicShareTarget(path:string,origin:string){const url=new URL(path,origin);if(url.origin!==origin)throw new Error('Choose a Clubhouse link.');const achievement=url.pathname.startsWith('/players/')?url.searchParams.get('achievement'):null;url.search='';url.hash='';if(achievement&&/^[a-z0-9-]{1,80}$/.test(achievement))url.searchParams.set('achievement',achievement);return url.href;}
export function gameplayImage(path:string){const game=shareGame(path);return game?`/sharing/${game.slug}.jpg`:'/branding/clubhouse-share.jpg';}
export function shareDestinations(url:string,title:string){const text=`Play ${title} with me at Cayea’s Game Clubhouse!`;return [
 {name:'Facebook',href:`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`},
 {name:'WhatsApp',href:`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`},
 {name:'Telegram',href:`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`},
 {name:'Email',href:`mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`},
 {name:'Text message',href:`sms:?body=${encodeURIComponent(`${text} ${url}`)}`},
 ];}
export const gameSharePath=(slug:string)=>gamePath(slug);
