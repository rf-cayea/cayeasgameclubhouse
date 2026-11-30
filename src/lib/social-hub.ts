import { socialRequest } from './social';
import type { SocialCommand } from './social-protocol';
export type HubCommand = {operation:'presence';visible:boolean;active:boolean}|{operation:'read'}|{operation:'subscribe'|'unsubscribe';endpoint:string}|{operation:'mention';source:'chat'|'post';id:string};
export interface SocialInbox {items:{id:string;title:string;kind:string;href:string;createdAt:number;read:boolean}[];visible:boolean;pushKey:string|null}
export const hubRequest=(userId:string,command:HubCommand)=>socialRequest('/api/social/hub',userId,command as unknown as SocialCommand);
export async function notifyMention(userId:string,id:string,source:'chat'|'post') {try{await hubRequest(userId,{operation:'mention',source,id});return true;}catch{return false;}}
