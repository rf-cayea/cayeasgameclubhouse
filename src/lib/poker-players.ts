/** Seat numbers stay fixed while the dealer and action move around the table. */
export function pokerSeatLabel(player:{name:string;bot?:boolean},seat:number){
 return player.bot?`${player.name} (CPU ${seat})`:player.name;
}
const nameKey=(name:string)=>name.normalize('NFKC').trim().toLocaleLowerCase('en-US');
export function pokerComputerName(used:string[]){
 const taken=new Set(used.map(nameKey));
 for(const name of ['Nova','Orion','Vega','Atlas','Luna','Sol','Lyra','Cosmo','Sirius'])if(!taken.has(nameKey(name)))return name;
 let suffix=1;while(taken.has(nameKey(`Computer ${suffix}`)))suffix++;
 return `Computer ${suffix}`;
}
