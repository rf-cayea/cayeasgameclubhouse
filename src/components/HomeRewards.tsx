import {DAILY_MISSIONS} from '@/lib/daily-missions';
import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {GamePanel} from './GameChrome';
import {LoginRewards} from './LoginRewards';
import {DailyPlayRewards} from './DailyPlayRewards';
import '@/styles/home-shortcuts.css';
export function HomeRewards(){
 const [panel,setPanel]=useState<'login'|'quests'|null>(null);
 return <><nav className="home-shortcuts" aria-label="Quick access">
  <Link to="/my-games"><span aria-hidden="true">▷</span><span><strong>My games</strong><small>Only games you’ve opened</small></span><b aria-hidden="true">→</b></Link>
  <button onClick={()=>setPanel('login')} aria-haspopup="dialog"><span aria-hidden="true">✧</span><span><strong>Daily login rewards</strong><small>Your 7-day crate track</small></span><b aria-hidden="true">↗</b></button>
  <button onClick={()=>setPanel('quests')} aria-haspopup="dialog"><span aria-hidden="true">✓</span><span><strong>Daily quests</strong><small>2 easy + 2 hard · {DAILY_MISSIONS.length} missions · 4 refreshes</small></span><b aria-hidden="true">↗</b></button>
 </nav>{panel&&<GamePanel title={panel==='login'?'Daily login rewards · Days 1–7':'Daily quests & game bonuses'} closeLabel="Close" close={()=>setPanel(null)}><div className="home-rewards-popup">{panel==='login'?<LoginRewards/>:<DailyPlayRewards/>}</div></GamePanel>}</>;
}
