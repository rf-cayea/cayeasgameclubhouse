import {POINT_FIELDS} from './economy-protocol';
import { reducedGameReward, gameAchievementCash } from './reward-rates';
import type { AchievementDefinition, AchievementGroup, Currency, EconomyStats } from './economy-protocol';

const awards: AchievementDefinition[] = [];
function chain(group: AchievementGroup, stat: keyof EconomyStats, currency: Currency, icon: string, prefix: string, rows: [number, number, string][], description: (n: number) => string) {
  rows.forEach(([goal, previousReward, name], n) => { const reward = group === 'clubhouse' ? previousReward : Math.max(5,Math.floor(previousReward/5)); awards.push({ id: `${prefix}-${goal}`, name, description: description(goal), group, icon, stat, goal, reward, currency, cashReward: currency === 'points' ? reward : gameAchievementCash(reward), tier: n < 2 ? 'bronze' : n < 4 ? 'silver' : n < 6 ? 'gold' : 'platinum' }); });
}
chain('go-fish','goFishWins','go_fish_points','cards','go-fish-milestone',[[10,200,'Pond Explorer'],[25,500,'Book Keeper'],[50,1000,'Deep Water'],[100,2500,'Ocean Master']],n=>`Reach ${n} Go Fish wins.`);
chain('go-fish','goFishWins','go_fish_points','cards','go-fish-victory',[[1,100,'First Catch'],[5,250,'Book Collector'],[10,500,'Fish Pond Regular'],[25,1000,'Go Fish Champion'],[50,2000,'Master Angler'],[100,5000,'Go Fish Legend']],n=>`Win ${n} verified Go Fish games.`);
chain('faith-3', 'faithLevels', 'f3_points', 'lotus', 'faith-clear', [[1,50,'First Light'],[10,150,'Pilgrim'],[25,300,'Sacred Steps'],[50,600,'Devoted'],[100,1500,'Keeper of Faith'],[200,3000,'World of Belief'],[280,5000,'Faith Grandmaster']], n => `Clear ${n} different Faith 3 ${n === 1 ? 'level' : 'levels'}.`);
chain('faith-3','faithChapters','f3_points','temple','faith-chapter',[[1,200,'A Complete Chapter'],[5,1000,'Spiritual Explorer'],[14,4000,'Every Sacred Path']],n=>`Complete ${n} full ${n===1?'chapter':'chapters'} of 20 Faith 3 levels.`);
chain('3-gems','gemsLevels','gems_points','gem','gems-clear',[[1,60,'A Seed of Hope'],[15,200,'Courtyard Restorer'],[30,500,'Garden Guardian'],[60,1200,'Monastery Builder'],[100,2500,'Light in the Halls'],[150,5000,'Mountain Sanctuary Keeper'],[200,6500,'Four Communities Flourish']],n=>`Clear ${n} different 3 Gems ${n===1?'level':'levels'}.`);
chain('3-gems','gemsStars','gems_points','star','gems-star',[[30,250,'Starlit Garden'],[150,1000,'Constellation Keeper'],[450,4000,'Perfect Sanctuary'],[600,5500,'Four Starlit Sanctuaries']],n=>`Earn ${n} verified stars in 3 Gems.`);
for (const [game,label,icon] of [['carrom','Carrom & Disc Pool','target'],['backgammon','Backgammon','dice'],['rummy','Rummy+','cards'],['spades','Spades','spade'],['five-dice','Quintsee','dice'],['farkle','Farkle','dice'],['dominoes','Dominoes','domino']] as const) {
  const currency = POINT_FIELDS[game];
  const stat = game === 'five-dice' ? 'dice' : game === 'dominoes' ? 'domino' : game;
  chain(game,`${stat}Wins`,currency,icon,`${game}-victory`,[[1,100,'First Victory'],[5,250,'Table Regular'],[10,500,'Skilled Contender'],[25,1000,'Club Champion'],[50,2000,'Master of the Table'],[100,5000,'Legendary Player']],n=>`Win ${n} verified full ${label} ${n===1?'match':'matches'}.`);
  chain(game,`${stat}HardWins`,currency,'crown',`${game}-hard`,[[1,200,'Challenge Accepted'],[10,1500,'Hard Table Hero'],[50,5000,'Expert Conqueror']],n=>`Win ${n} full ${label} ${n===1?'match':'matches'} against Hard computer opponents.`);
  chain(game,`${stat}HumanWins`,currency,'rivals',`${game}-rivals`,[[1,200,'Friendly Rival'],[10,1500,'Online Champion'],[50,5000,'Multiplayer Legend']],n=>`Win ${n} verified online ${label} ${n===1?'match':'matches'} against signed-in players.`);
}
for (const [game,label,stat,currency] of [['crazy-eights','Crazy 8’s','eights','crazy_eights_points'],['hearts','Hearts','hearts','hearts_points']] as const) {
  chain(game,`${stat}Wins`,currency,'cards',`${game}-victory`,[[1,100,'First Victory'],[5,250,'Table Regular'],[10,500,'Skilled Contender'],[25,1000,'Club Champion'],[50,2000,'Master of the Table'],[100,5000,'Legendary Player']],n=>`Win ${n} verified ${label} ${n===1?'match':'matches'}.`);
  chain(game,`${stat}HumanWins`,currency,'rivals',`${game}-rivals`,[[1,200,'Friendly Rival'],[10,1500,'Online Champion'],[50,5000,'Multiplayer Legend']],n=>`Win ${n} verified online ${label} ${n===1?'match':'matches'} against signed-in players.`);
}
chain('clubhouse','lifetime','points','coin','member-points',[[100,5,'Welcome In'],[1000,15,'Clubhouse Regular'],[5000,40,'Rising Star'],[25000,100,'Clubhouse Legend']],n=>`Earn ${n.toLocaleString()} lifetime reward points.`);
chain('clubhouse','visits','points','calendar','member-visits',[[3,5,'Good Company'],[7,15,'A Familiar Face'],[30,45,'Clubhouse Companion'],[90,120,'Part of the Club']],n=>`Visit while signed in on ${n} different UTC days.`);
chain('clubhouse','memberDays','points','anniversary','member-days',[[30,25,'One Month Together'],[365,200,'Clubhouse Anniversary']],n=>`Reach ${n} days of Clubhouse membership.`);
chain('clubhouse','friends','points','friends','member-friends',[[1,5,'A Friendly Beginning'],[5,20,'Circle of Friends']],n=>`Have ${n} accepted Clubhouse ${n===1?'friend':'friends'}.`);
chain('clubhouse','profileComplete','points','emblem','member-profile',[[1,10,'Make Yourself at Home']],()=> 'Choose a personal gamer name and add a short profile bio.');
chain('clubhouse','gamesPlayed','points','compass','member-explorer',[[2,10,'Game Explorer'],[4,20,'All-Around Club Champion'],[5,25,'Five-Game Explorer'],[6,30,'Six-Game Explorer'],[7,35,'Seven-Game Explorer'],[8,40,'Eight-Game Explorer'],[9,50,'Nine-Game Explorer'],[10,60,'Ten-Game Explorer']],n=>`Record verified level clears or full matches in ${n} different games.`);
chain('clubhouse','cosmetics','points','palette','member-collection',[[1,5,'A Personal Touch'],[5,20,'Artist Collection']],n=>`Own ${n} store ${n===1?'cosmetic':'cosmetics'}.`);
for(const [group,stat,label,currency] of [
 ['canasta','canastaMatches','Canasta','canasta_points'],['solitaire','solitaireWins','Card Solitaire','solitaire_points'],['mancala','mancalaMatches','Mancala','mancala_points'],['billiards','billiardsMatches','Billiards','billiards_points'],['cribbage','cribbageMatches','Cribbage','cribbage_points'],['mahjong','mahjongClears','Mahjong Solitaire','mahjong_points'],
] as const){
 chain(group,stat,currency,'cards',`${group}-milestone`,[[1,50,'A New Table'],[5,100,'Finding Your Rhythm'],[10,150,'Club Regular'],[25,300,'Practiced Hands'],[50,600,'Seasoned Player'],[100,1000,'Table Master']],n=>group==='solitaire'?`Win ${n} verified Card Solitaire deals across any mode.`:group==='mahjong'?`Clear ${n} verified Mahjong Solitaire layouts.`:`Complete ${n} verified ${label} matches. Wins, losses and ties count; abandoned games do not.`);
}
for(const [mode,stat,label] of [['klondike','klondikeWins','Klondike'],['freecell','freecellWins','FreeCell'],['pyramid','pyramidWins','Pyramid'],['tripeaks','tripeaksWins','TriPeaks']] as const){
 chain('solitaire',stat,'points','cards',`solitaire-${mode}`,[[1,25,`${label} First Clear`],[10,100,`${label} Specialist`],[50,400,`${label} Master`]],n=>`Win ${n} verified ${label} deals. Each deal counts once.`);
}
chain('clubhouse','newGameMatches','points','compass','clubhouse-new-tables',[[5,10,'Fresh Tables'],[25,30,'A Wider World'],[100,80,'Every Table Feels Like Home']],n=>`Complete ${n} verified games across Canasta, Solitaire, Mancala, Mahjong, Cribbage and Billiards.`);
chain('clubhouse','totalFinishes','points','crown','clubhouse-full-games',[[50,20,'Fifty Good Games'],[250,75,'Game Night Veteran'],[1000,200,'A Thousand Clubhouse Stories']],n=>`Complete ${n} verified matches or puzzle clears across the Clubhouse.`);
chain('clubhouse','solitaireModes','points','cards','clubhouse-solitaire-tour',[[4,25,'The Solitaire Grand Tour']],()=> 'Win at least one verified deal in all four Card Solitaire modes.');
chain('poker','pokerMatches','points','cards','poker-milestone',[[1,50,'First Poker Table'],[5,100,'Poker Regular'],[10,150,'Committed Player'],[25,300,'Seasoned Poker Player'],[50,600,'Poker Veteran'],[100,1000,'Poker Table Master']],n=>`Complete ${n} verified Poker+ ${n===1?'match':'matches'}. Leaving a table early does not count.`);
chain('poker','pokerWins','points','crown','poker-victory',[[1,20,'First Poker Victory'],[5,50,'Winning Instinct'],[10,100,'Reading the Table'],[25,200,'Poker Champion'],[50,400,'Master of the Pot'],[100,1000,'Poker Legend']],n=>`Win ${n} verified Poker+ ${n===1?'match':'matches'} of at least five hands. Tied finishes do not count.`);
chain('poker','pokerHumanWins','points','rivals','poker-rivals',[[1,40,'Poker Rival'],[10,300,'Online Poker Champion'],[50,1000,'Multiplayer Poker Legend']],n=>`Win ${n} verified online Poker+ ${n===1?'match':'matches'} of at least five hands against signed-in players.`);
chain('poker','pokerHands','points','cards','poker-hands',[[50,20,'Fifty Hands Played'],[250,60,'Poker Endurance'],[1000,200,'A Thousand Poker Hands']],n=>`Play ${n} hands in completed Poker+ matches. Abandoned tables do not count.`);
chain('canasta','canastaWins','canasta_points','cards','canasta-victory',[[1,100,'First Canasta Victory'],[5,250,'Canasta Regular'],[10,500,'Skilled Melder'],[25,1000,'Canasta Champion'],[50,2000,'Canasta Master'],[100,5000,'Canasta Legend']],n=>`Win ${n} verified full Canasta matches. Partnership wins count for both teammates.`);
chain('canasta','canastaHumanWins','canasta_points','rivals','canasta-rivals',[[1,200,'Canasta Rival'],[10,1500,'Online Canasta Champion'],[50,5000,'Partnership Legend']],n=>`Win ${n} verified Canasta matches against signed-in online players.`);
chain('canasta','canastaHardWins','canasta_points','crown','canasta-hard',[[1,200,'Canasta Challenge Accepted'],[10,1500,'Hard Table Melder'],[50,5000,'Expert Canasta Champion']],n=>`Win ${n} verified full Canasta matches against Hard computers.`);
// New claims pay 50% more. Existing receipts remain the record of past payouts.
export const ACHIEVEMENTS: readonly AchievementDefinition[] = awards.map(item=>({...item,reward:Math.ceil(item.reward*1.5),cashReward:Math.ceil(item.cashReward*1.5)}));
