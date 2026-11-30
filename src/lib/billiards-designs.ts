import type { EconomyWallet } from './economy-protocol';
export type PoolDesign = { id:string; name:string; slot:string; price:number; wood:string; felt:string; shade:string; gold:string; motif:number; description:string };
const themes = [
 ['versailles','Versailles Filigree','#513226','#145747','#082d26','#e4bf73','Gilded acanthus scrollwork and walnut marquetry'],
 ['celestial','Celestial Observatory','#19233f','#293e74','#111c3d','#d1dafa','Star charts, silver constellations and midnight lacquer'],
 ['dragon','Imperial Dragon','#481d22','#7b2931','#351217','#efc16a','Dragon-scale inlays and crimson lacquer'],
 ['lotus','Jade Lotus','#173f37','#287d72','#103c37','#ead7a1','Lotus petal carving and jade enamel'],
 ['art-deco','Art Deco Royale','#26212e','#4a375d','#21192f','#efcd80','Stepped sunbursts and geometric brass inlay'],
 ['ocean','Oceanic Pearl','#183b4c','#18647c','#0b3245','#bce8e5','Mother-of-pearl shells and curling ocean waves'],
 ['phoenix','Phoenix Ember','#4c261e','#8a3c22','#401d18','#ffcd78','Flame feather engraving and copper leaf'],
 ['frost','Frost Palace','#243546','#4d7d94','#203c55','#dcf1ff','Crystal snowflakes and silver frost tracery'],
 ['gothic','Gothic Cathedral','#28212f','#493057','#23152f','#bda6d9','Pointed arches and violet stained-glass inlay'],
 ['sakura','Sakura Silk','#422b35','#84485d','#3c2033','#f2c6cb','Cherry blossom branches and rose-gold detailing'],
 ['safari','Savanna Crown','#463324','#6e602c','#342f1a','#e6cd87','Interlaced chevrons and golden sun medallions'],
 ['peacock','Peacock Pavilion','#193b3e','#226758','#10342e','#73d6c3','Feather-eye mosaics and turquoise jewels'],
 ['arabesque','Sultan’s Arabesque','#39304a','#303b78','#191e42','#e8c991','Interlocking rosettes and intricate star tessellation'],
 ['steampunk','Clockwork Atelier','#402d24','#476047','#202e24','#d7a76c','Meshing gear rosettes and antique brass bands'],
 ['aurora','Aurora Opal','#22283f','#4a4a84','#22213f','#c1e7ed','Flowing opal ribbons and northern-light facets'],
] as const;
export const CLASSIC_POOL:PoolDesign={id:'billiards-table-classic',name:'Classic Walnut',slot:'billiards_table',price:0,wood:'#59382b',felt:'#188b70',shade:'#094436',gold:'#bd9875',motif:0,description:'Walnut rails and tournament green cloth'};
export const CLASSIC_CUE:PoolDesign={...CLASSIC_POOL,id:'billiards-cue-classic',name:'Classic Maple',slot:'billiards_cue',description:'Maple shaft, wrapped handle and chalked leather tip'};
export const POOL_TABLES:PoolDesign[]=themes.map(([key,name,wood,felt,shade,gold,description],motif)=>({id:`billiards-table-${key}`,name:`${name} Table`,slot:'billiards_table',price:500,wood,felt,shade,gold,motif:motif+1,description}));
export const POOL_CUES:PoolDesign[]=themes.map(([key,name,wood,felt,shade,gold,description],motif)=>({id:`billiards-cue-${key}`,name:`${name} Cue`,slot:'billiards_cue',price:200,wood,felt,shade,gold,motif:motif+1,description}));
export function equippedPool(wallet:Pick<EconomyWallet,'owned'|'equipped'>|null){
 const find=(items:PoolDesign[],fallback:PoolDesign)=>items.find(d=>wallet?.equipped[d.slot]===d.id&&wallet.owned.includes(d.id))??fallback;
 return {tableDesign:find(POOL_TABLES,CLASSIC_POOL),cueDesign:find(POOL_CUES,CLASSIC_CUE)};
}
