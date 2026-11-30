import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const sharp=createRequire(join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES!,'package.json'))('sharp');
import {CribbageBoard} from '../src/components/CribbageBoard';
import {BilliardsTable} from '../src/components/BilliardsTable';
import {CardArtwork} from '../src/components/CardArtwork';
import {SHARED_DECKS} from '../src/lib/playing-decks';
import {deal} from '../src/lib/cribbage';
import {rack} from '../src/lib/billiards';
const folder=mkdtempSync(join(tmpdir(),'clubhouse-shares-'));
const noop=()=>{};
function header(title:string,subtitle:string){
 return <><rect width="1200" height="630" fill="#0a2427"/><rect width="1200" height="65" fill="#1b302e"/><text x="45" y="40" fontFamily="DejaVu Sans" fontSize="22" fill="#ecd29a">Cayea’s Game Clubhouse</text><text x="45" y="116" fontFamily="DejaVu Serif" fontWeight="bold" fontSize="34" fill="#f4e3ba">{title}</text><text x="45" y="148" fontFamily="DejaVu Sans" fontSize="17" fill="#c1d7cd">{subtitle}</text></>;
}
const board=deal(3);board.scores=[42,37,29];board.previous=[36,33,23];
const table=rack(8);
try{
 for(const game of ['cribbage','billiards']){
  const content=game==='cribbage'?<>{header('Clubhouse Cribbage','Three tracks · standard 52-card deck · race to 121')}<svg x="50" y="180" width="1100" height="275" viewBox="0 0 680 175"><CribbageBoard s={board}/></svg>{['5H','6D','7C','8S'].map((c,i)=><svg key={c} x={405+i*93} y="453" width="78" height="110" viewBox="0 0 100 140"><CardArtwork card={c} deck={SHARED_DECKS[0]}/></svg>)}<text x="55" y="514" fontSize="22" fill="#e7d39b" fontFamily="DejaVu Sans">Red · White · Blue</text></>:<>{header('Clubhouse Billiards','8-Ball · 9-Ball · 10-Ball · touch and mouse controls')}<svg x="160" y="166" width="880" height="420" viewBox="-25 -25 770 410"><BilliardsTable state={table} balls={table.balls} aim={0} active={true} portrait={false} placing={false} showCall={false} pocket={2} power={0} onAim={noop} onPlace={noop} onPocket={noop}/></svg></>;
  const svg=renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">{content}<text x="1150" y="607" textAnchor="end" fontFamily="DejaVu Sans" fontSize="16" fill="#abc6be">Sample gameplay · Play with friends</text></svg>);
  const file=join(folder,game+'.svg');writeFileSync(file,svg);
  await sharp(Buffer.from(svg)).jpeg({quality:88}).toFile(join('public','sharing',game+'.jpg'));
 }
}finally{rmSync(folder,{recursive:true,force:true});}
