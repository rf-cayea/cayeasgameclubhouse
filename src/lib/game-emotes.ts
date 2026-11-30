const shared=[{id:'hello',icon:'👋',label:'Hello!'},{id:'your-turn',icon:'👉',label:'Your turn!'},{id:'good-game',icon:'🤝',label:'Good game!'}] as const;
const extras={
 canasta:['🃏 Nice meld!','🌟 Great canasta!','📚 Claim that pile!','🏁 Ready to go out!'],
 'go-fish':['🐟 Go fish!','📚 Nice book!','🎣 Great catch!','🍀 Lucky draw!'],
 cribbage:['🃏 Nice crib!','📍 Great pegging!','🎯 Fifteen for two!','🏁 Close finish!'],
 billiards:['🎯 Nice shot!','↗️ Great bank!','🛡️ Clever safety!','🎱 Great finish!'],
 mancala:['🌱 Nice sowing!','💎 Great capture!','🔄 Extra turn!','💡 Clever move!'],
 mahjong:['🀄 Nice pair!','🔓 Tiles unlocked!','🧩 Clever match!','🏁 Board cleared!'],
 solitaire:['🃏 Nice sequence!','👑 King on the move!','✨ Foundation growing!','🏁 Great finish!'],
 rummy:['🃏 Nice meld!','🔗 Great run!','💡 Smart discard!','☝️ One card left!'],
 spades:['♠️ Nice trick!','🎯 Great bid!','🤜 Partner power!','👀 Watch the spades!'],
 'five-dice':['🎲 Nice roll!','✋ Great hold!','🌟 Going for five!','🏆 Big score!'],
 farkle:['🔥 Hot dice!','🏦 Bank it!','🎲 Taking a chance!','😅 Ouch, Farkle!'],
 'crown-court':['👑 Royal roll!','✨ Crown worthy!','💡 Clever choice!','🏆 Great scorecard!'],
 'crown-chance':['🃏 Nice hand!','🎲 Roll again!','🏦 Safe bank!','🍀 Fortune smiles!'],
 dominoes:['🧩 Nice placement!','✌️ Double trouble!','🚧 Blocked!','🏁 Domino!'],
 backgammon:['💡 Nice move!','🎲 Great double!','🏃 Race is on!','🛡️ Clever block!'],
 carrom:['🎯 Nice shot!','↗️ Great bank!','👑 Queen covered!','😮 Close shot!'],
 poker:['🃏 Nice hand!','👏 Well played!','😎 Poker face!','✨ What a showdown!'],
 'crazy-eights':['8️⃣ Wild eight!','🔄 Nice switch!','☝️ One card left!','💡 Clever play!'],
 hearts:['💨 Nice dodge!','💔 Hearts broken!','🌙 Shooting the moon!','😮 Close round!'],
 'faith-3':['🧩 Nice match!','🕊️ Peaceful focus!','✨ One tile closer!','🏁 Level complete!'],
 '3-gems':['💎 Nice combo!','🌊 Beautiful cascade!','⭐ Star power!','🏯 Monastery restored!'],
} as const;
export type EmoteGame=keyof typeof extras;
export const EMOTE_GAMES=Object.keys(extras) as EmoteGame[];
export const isEmoteGame=(value:unknown):value is EmoteGame=>typeof value==='string'&&Object.hasOwn(extras,value);
export function gameEmotes(game:EmoteGame){return [...shared,...extras[game].map((text,index)=>{const split=text.indexOf(' ');return{id:`game-${index+1}`,icon:text.slice(0,split),label:text.slice(split+1)};})];}
export interface TableEmote{id:string;emoteId:string;name:string;createdAt:number;senderId?:string}
export interface EmoteView{events:TableEmote[];serverTime:number;players?:{id:string;name:string;self:boolean}[]}
export interface GameEmoteOptions{game:EmoteGame;roomCode?:string|null;userId:string|null}
