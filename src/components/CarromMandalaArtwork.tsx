import {useId} from 'react';
/** Isolated SVG viewports preserve each supplied board and its matching medallion. */
export function CarromMandalaArtwork({art,x,y,size,opacity=1,board=false}:{art:number;x:number;y:number;size:number;opacity?:number;board?:boolean}) {
 const id=useId();
 let source='/carrom-art/mandala-atlas.avif',width=1536,height=1024;
 let left=art%3*512,top=Math.floor(art/3)*512,w=512,h=512;
 if(art>=6&&art<12){
  const index=art-6,column=index%3,row=Math.floor(index/3);
  source='/carrom-art/heritage-six.avif';
  left=column*512+3;top=row===0?3:494;w=506;h=row===0?486:527;
  if(!board){left=column*512+96;top=row===0?95:579;w=320;h=320;}
 }else if(art>=12){
  source='/carrom-art/heritage-two.avif';height=768;
  left=(art-12)*768+9;top=9;w=750;h=750;
  if(!board){left=(art-12)*768+139;top=134;w=490;h=490;}
 }
 return <svg x={x} y={y} width={size} height={size} viewBox={`${left} ${top} ${w} ${h}`} preserveAspectRatio="none" overflow="hidden" pointerEvents="none" opacity={opacity} data-mandala-art={art}>
  {!board&&<defs><clipPath id={id}><circle cx={left+w/2} cy={top+h/2} r={Math.min(w,h)*.488}/></clipPath></defs>}
  <image href={source} width={width} height={height} preserveAspectRatio="none" clipPath={board?undefined:`url(#${id})`}/>
 </svg>;
}
