import { Link } from '@tanstack/react-router';
import { GAMES } from '@/lib/clubhouse';
import { GAME_LIBRARY, gamePath } from '@/lib/game-library';
import { DAILY_GAMES, DAILY_GAME_CASH } from '@/lib/daily-missions';
import { CARD_WIN_POINTS, puzzleLevelPoints } from '@/lib/reward-rates';
import { TOTAL_LEVELS } from '@/lib/game';
import { GEMS_LEVEL_COUNT } from '@/lib/gems-levels';
import { CRATE_POLICY } from '@/lib/dice-crates';
const standard = `Verified wins earn ${CARD_WIN_POINTS.easy} points against Easy computers, ${CARD_WIN_POINTS.normal} against Normal, ${CARD_WIN_POINTS.hard} against Hard, or ${CARD_WIN_POINTS.humans} against signed-in online players. Matching crates arrive every ${CRATE_POLICY.bot.wins} computer wins or ${CRATE_POLICY.human.wins} real-player wins.`;
function description(game:string) {
 switch(game){
  case 'go-fish': return 'Play a computer or online match. Wins earn 40 / 60 Go Fish points and every five verified wins earn a shared poker-deck fragment crate. Completed matches count toward Go Fish daily bonuses, daily quests, win milestones and achievements.';
  case 'canasta': return 'Two-player and partnership match wins earn 25 / 40 / 60 Rummy+ points against Easy / Normal / Hard computers or 85 against signed-in online players. Earn a Canasta crate with CH Cash and shared poker-deck fragments every 7 computer wins or 5 real-player wins, plus match milestones and victory achievements. Hints and Best Sort are free.';
  case 'faith-3': return `${puzzleLevelPoints('faith-3',1)}–${puzzleLevelPoints('faith-3',TOTAL_LEVELS)} points per verified first clear, plus level and chapter achievements.`;
  case '3-gems': return `${puzzleLevelPoints('3-gems',1)}–${puzzleLevelPoints('3-gems',GEMS_LEVEL_COUNT)} points per verified first clear, restoration stars, and level and star milestones.`;
  case 'poker': return '100,000 Poker Gold on your first visit and a claimable daily 1,000 Gold before buy-in. Earn a Gold-and-deck-fragment crate every 7 computer wins or 5 real-player wins in matches lasting at least five hands. Poker+ also has match, win, online-win and hand-count achievements.';
  case 'solitaire': return 'Earn a shared poker-deck crate every 5 verified wins across Klondike, FreeCell, Pyramid and TriPeaks. Collect overall and mode-specific milestones. Each rewarded deal counts once.';
  case 'mahjong': return 'Earn 30 Mahjong points per verified layout clear, with tile-set crates every 7 clears, daily play bonuses and clear-count milestones.';
  case 'cribbage': return 'Verified wins earn 30 Cribbage points against computers or 60 against real players. Crates can contain board-and-peg sets or shared poker decks. Completed member games also count toward match milestones.';
  case 'billiards': return 'Earn table and cue crates every 7 verified computer wins or 5 real-player wins in 8-Ball, 9-Ball or 10-Ball. Completed member racks also build daily bonus, quest and milestone progress.';
  case 'mancala': return 'Earn board, gem and marble crates every 7 verified computer wins or 5 real-player wins across Classic Kalah, Deep Kalah and Avalanche. Completed member games also build daily bonus, quest and milestone progress.';
  case 'hearts': case 'crazy-eights': return `Verified solo wins earn ${CARD_WIN_POINTS.normal} game points; eligible online wins earn ${CARD_WIN_POINTS.humans}. Share card-deck crate progress with Rummy+ and Spades. Each game has six win milestones and three online-win achievements.`;
  default: return standard;
 }
}
export function GameRewardGuide(){
 return <section className="reward-earning-guide" aria-labelledby="reward-guide-title"><div><p className="reward-eyebrow">PLAY YOUR WAY</p><h2 id="reward-guide-title">Rewards across all {GAMES.length} games.</h2><p>Sign in before starting a reward game. Each of the {DAILY_GAMES.length} games offers a claimable daily first-match or puzzle-clear bonus of {DAILY_GAME_CASH} CH Cash. Complete two easy and two hard daily quests, with four free refreshes shared between them.</p></div><div className="reward-game-guide">{GAMES.map((game,index)=><article key={game.slug}><span>{String(index+1).padStart(2,'0')}</span><h3>{GAME_LIBRARY[game.slug]?.label??game.name}</h3><p>{description(game.slug)}</p><Link to={gamePath(game.slug)}>Play {GAME_LIBRARY[game.slug]?.label??game.name}</Link></article>)}</div><p>Guest practice, abandoned games and pass-and-play do not earn member match rewards. Daily bonuses and quests reset at midnight Eastern; collect unclaimed daily rewards before that reset. Unclaimed achievement bonuses remain available. Read the Player Guide for crate contents, currencies and eligibility.</p><Link to="/about" hash="crates">Read the complete reward guide</Link></section>;
}
