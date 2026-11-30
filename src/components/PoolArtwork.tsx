import type { PoolDesign } from '@/lib/billiards-designs';

const paths=[
 'M-10 0Q-6 -10 0 0Q6 10 10 0M-10 0Q-6 10 0 0Q6 -10 10 0',
 'M0 -7L2 -2 8 0 2 2 0 7 -2 2 -8 0 -2 -2Z',
 'M-10 4Q-5 -8 0 0T10 -4M-8 4l3 -4 3 4 3 -4 3 4',
 'M0 6Q-12 0 -5 -6Q0 -4 0 6Q12 0 5 -6Q0 -4 0 6Z',
 'M-10 5V1h4v-4h4v-4h4v4h4v4h4v4M-7 5V2h14v3',
 'M-10 2Q-5 -6 0 2T10 2M-10 5Q-5 -3 0 5T10 5',
 'M-9 5Q-3 2 -4 -6Q4 -2 1 3Q8 -5 9 -1Q12 5 0 6Z',
 'M-8 -5L8 5M-8 5L8 -5M0 -7V7M-7 0H7M-5 -5l0 3 -3 0M5 5V2h3',
 'M-8 6V0Q-5 -6 0 -7Q5 -6 8 0V6M-4 6V0L0 -4 4 0V6',
 'M-9 5L8 -5M-3 1Q-12 -5 -5 -6Q1 -6 -3 1ZM3 -2Q0 -10 7 -7Q12 -2 3 -2Z',
 'M-10 4L-5 -3 0 4 5 -3 10 4M-10 0L-5 -7 0 0 5 -7 10 0',
 'M0 7Q-14 0 -6 -6Q0 -10 6 -6Q14 0 0 7ZM0 3Q-6 -2 0 -5Q6 -2 0 3Z',
 'M0 -7L3 -3 7 -3 5 1 7 5 2 5 0 8 -2 5 -7 5 -5 1 -7 -3 -3 -3Z',
 'M-8 -3h3v-3h4v-2h3v3h4v3h3v4h-3v3h-4v2h-3v-3h-4v-3h-3ZM-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 'M-10 5Q-5 -9 0 0T10 -5M-10 -2Q-5 9 0 0T10 2M-6 0L0 -6 6 0 0 6Z',
 ];

// Engraved motifs stay on the rails, outside the playable cloth.
export function PoolOrnament({design:d}:{design:PoolDesign}) {
 if(!d.motif)return null;

 return <g fill="none" stroke={d.gold} strokeWidth=".65" opacity=".9">
 {[...Array(18)].flatMap((_,i)=>[-15,375].map(y=><g key={`${i}-${y}`} transform={`translate(${30+i*38} ${y})`}><path d={paths[(d.motif-1)%15]}/><circle cx="15" r=".9" fill={d.gold}/></g>))}
 {[...Array(8)].flatMap((_,i)=>[-15,735].map(x=><g key={`${x}-${i}`} transform={`translate(${x} ${30+i*42}) rotate(90)`}><path d={paths[(d.motif-1)%15]}/></g>))}
 </g>;
}
export function PoolCue({design:d}:{design:PoolDesign}) {
 return <g>
 <path d="M-13 -1.4L-143 -4v8L-13 1.4Z" fill="#dbb982" stroke="#241b16" strokeWidth=".6"/>
 <path d="M-70 -2.6L-143 -4v8L-70 2.6Z" fill={d.wood}/>
 <path d="M-103 -3.3h-25v6.6h25Z" fill={d.shade}/>
 {Array.from({length:12},(_,i)=><path key={i} d={`M${-105-i*1.8} -3.4l-1.4 6.8`} stroke={d.gold} strokeWidth=".45" opacity=".65"/>)}
 <path d="M-70 -2.6v5.2M-100 -3.2v6.4M-130 -3.7v7.4M-139 -3.9v7.8" stroke={d.gold} strokeWidth="1.7"/>
 {d.motif>0&&Array.from({length:3},(_,i)=><g key={i} transform={`translate(${-76-i*9} 0) scale(.36)`} fill="none" stroke={d.gold} strokeWidth="1.2"><path d={paths[(d.motif-1)%15]}/></g>)}
 <path d="M-64 -1.8L-22 -.6" stroke="#fff0c3" opacity=".45" strokeWidth=".6"/>
 <path d="M-14 0h-5" stroke="#f4efe0" strokeWidth="3"/>
 <path d="M-13 0h-1.8" stroke="#4ca9c2" strokeWidth="3"/>
 </g>;
}
