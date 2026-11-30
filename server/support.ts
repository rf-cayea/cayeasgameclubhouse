import type {D1Binding} from './database';
import {RummyError} from '../src/lib/rummy-protocol';
import {SUPPORT_SUBJECTS,supportSubject,type SupportInput,type SupportTicketView} from '../src/lib/support';
import {supportAcknowledgement,supportInboxEmail} from './support-template';
export interface SupportEnvironment {
 BREVO_API_KEY?:string;
 SUPPORT_INBOX_EMAIL?:string;
 SUPPORT_FROM_EMAIL?:string;
 BREVO_ABUSE_TEMPLATE_ID?:string;
 BREVO_BUG_TEMPLATE_ID?:string;
 BREVO_ACK_TEMPLATE_ID?:string;
}
export interface SupportActor {id:string;email?:string;email_confirmed_at?:string}
interface Ticket {id:string;user_id:string;account_email:string;subject:SupportInput['subject'];message:string;area:string;reported_user:string;reported_user_id:string|null;device:string;created_at:number}
export function deliverableEmail(value:unknown):value is string {if(typeof value!=='string'||value.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(value)||/[\r\n<>]/.test(value))return false;const [name,domain]=value.toLowerCase().split('@');return domain!=='gmail.com'||/^[a-z0-9.]+(?:\+[a-z0-9._-]+)?$/.test(name);}
export function supportEmailConfigured(env:SupportEnvironment){return !!env.BREVO_API_KEY&&deliverableEmail(env.SUPPORT_FROM_EMAIL)&&deliverableEmail(env.SUPPORT_INBOX_EMAIL);}
function actorEmail(actor:SupportActor){if(!actor.email_confirmed_at||!deliverableEmail(actor.email))throw new RummyError('Sign in with the verified email on your Clubhouse account before contacting support.',403,'verified_email_required');return actor.email.toLowerCase();}
const clean=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
export class SupportStore {
 constructor(private readonly db:D1Binding,private readonly env:SupportEnvironment,private readonly send:typeof fetch=fetch,private readonly now=Date.now){}
 private stmt(sql:string,...v:unknown[]){return this.db.prepare(sql).bind(...v);}
 async create(actor:SupportActor,input:Record<string,unknown>):Promise<SupportTicketView>{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RummyError('Send a valid form.');
  const email=actorEmail(actor),id=String(input.requestId??'').toLowerCase();
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw new RummyError('Send a valid support reference.');
  if(input.email!==undefined&&String(input.email).trim().toLowerCase()!==email)throw new RummyError('Support must use the same email as your signed-in Clubhouse account.',403,'support_email_mismatch');
  const prior=await this.stmt('SELECT user_id FROM support_tickets WHERE id=?',id).first<{user_id:string}>();
  if(prior){if(prior.user_id!==actor.id)throw new RummyError('This support reference is unavailable.',409);return this.read(actor,id);}
  if(!SUPPORT_SUBJECTS.some(s=>s.id===input.subject))throw new RummyError('Choose a support subject.');
  if(typeof input.message!=='string'||input.message.trim().length<10||input.message.length>500)throw new RummyError('Describe your request in 10–500 characters.');
  const subject=input.subject as SupportInput['subject'],reported=clean(input.reportedUser,80);
  if(subject==='report-user'&&!reported)throw new RummyError('Enter the gamer name of the player you are reporting.');
  const target=subject==='report-user'?await this.stmt('SELECT user_id FROM social_profiles WHERE name_key=?',reported.normalize('NFKC').toLowerCase()).first<{user_id:string}>():null;
  if(subject==='report-user'&&!target)throw new RummyError("That username you reported doesn't exist. Check spelling and try again.",400,'reported_user_not_found');
  const rate=await this.stmt('SELECT count(*) n FROM support_tickets WHERE user_id=? AND created_at>?',actor.id,this.now()-3600000).first<{n:number}>();
  if(Number(rate?.n??0)>=5)throw new RummyError('You have sent several requests. Wait before sending another; your existing requests remain saved.',429,'support_rate_limited');
  await this.db.batch([
   this.stmt('INSERT INTO support_tickets(id,user_id,account_email,subject,message,area,reported_user,device,created_at,reported_user_id) VALUES(?,?,?,?,?,?,?,?,?,?)',id,actor.id,email,subject,input.message.trim(),clean(input.area,100),reported,clean(input.device,200),this.now(),target?.user_id??null),
   ...['inbox','ack'].map(kind=>this.stmt("INSERT INTO support_mail(ticket_id,kind,status,attempts,retry_at,lease_until) VALUES(?,?,'queued',0,0,0)",id,kind)),
  ]);
  return this.read(actor,id);
 }
 async recent(actor:SupportActor){const row=await this.stmt("SELECT json_group_array(id) ids FROM (SELECT id FROM support_tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 5)",actor.id).first<{ids:string}>();return Promise.all((JSON.parse(row?.ids??'[]') as string[]).map(id=>this.read(actor,id)));}
 async read(actor:SupportActor,id:string):Promise<SupportTicketView>{
  const row=await this.stmt('SELECT * FROM support_tickets WHERE id=? AND user_id=?',id,actor.id).first<Ticket>();
  if(!row)throw new RummyError('Support request not found.',404);
  const state=await this.stmt("SELECT json_group_object(kind,status) status FROM support_mail WHERE ticket_id=?",id).first<{status:string}>(),mail=JSON.parse(state?.status??'{}');
  const status=(s:string)=>s==='sent'?'sent':s==='retry'?'retry':'queued';
  return {id:row.id,subject:row.subject,createdAt:row.created_at,status:status(mail.inbox),acknowledgement:status(mail.ack),emailConfigured:supportEmailConfigured(this.env)};
 }
 async deliverPending(){
  if(!supportEmailConfigured(this.env))return;
  const now=this.now();
  const pending=await this.stmt(`SELECT json_group_array(ticket_id) AS ids FROM (
    SELECT mail.ticket_id FROM support_mail mail
    WHERE mail.status<>'sent' AND mail.retry_at<=? AND mail.lease_until<=?
    AND (mail.kind='inbox' OR EXISTS (SELECT 1 FROM support_mail inbox
      WHERE inbox.ticket_id=mail.ticket_id AND inbox.kind='inbox' AND inbox.status='sent'))
    GROUP BY mail.ticket_id ORDER BY MIN(mail.retry_at) LIMIT 5
   )`,now,now).first<{ids:string}>();
  const ids=JSON.parse(pending?.ids??'[]') as string[];
  await Promise.all(ids.map(id=>this.deliver(id)));
 }
 async deliver(id:string){
  if(!supportEmailConfigured(this.env))return;
  const ticket=await this.stmt('SELECT * FROM support_tickets WHERE id=?',id).first<Ticket>();if(!ticket)return;
  for(const kind of ['inbox','ack']){
   if(kind==='ack'&&!await this.stmt("SELECT ticket_id FROM support_mail WHERE ticket_id=? AND kind='inbox' AND status='sent'",id).first())continue;
   const lease=await this.stmt("UPDATE support_mail SET status='sending',lease_until=?,attempts=attempts+1 WHERE ticket_id=? AND kind=? AND status<>'sent' AND retry_at<=? AND lease_until<=? RETURNING attempts",this.now()+60000,id,kind,this.now(),this.now()).first<{attempts:number}>();if(!lease)continue;
   const subject=supportSubject(ticket.subject),reference='CGC-'+ticket.id.slice(0,8).toUpperCase(),sender={name:'Cayea’s Game Clubhouse Support',email:this.env.SUPPORT_FROM_EMAIL!};
   const templateId=ticket.subject==='report-user'?this.env.BREVO_ABUSE_TEMPLATE_ID:ticket.subject==='bugs'?this.env.BREVO_BUG_TEMPLATE_ID:undefined;
   const inboxSubject=ticket.subject==='report-user'?'Clubhouse abuse report':ticket.subject==='bugs'?'Clubhouse bug report':subject;
   const inboxAddress={sender,to:[{email:this.env.SUPPORT_INBOX_EMAIL!}],replyTo:{email:ticket.account_email},subject:`[${reference}] ${inboxSubject}`};
   const inboxContent={
    textContent:`Clubhouse support request ${reference}\nSubject: ${subject}\nAccount email: ${ticket.account_email}\nAccount ID: ${ticket.user_id}\nGame or area: ${ticket.area||'General'}\nReported player: ${ticket.reported_user||'Not applicable'}\nReported account ID: ${ticket.reported_user_id||'Not applicable'}\nDevice/browser: ${ticket.device||'Not supplied'}\n\n${ticket.message}`,
    htmlContent:supportInboxEmail({reference,subject,accountEmail:ticket.account_email,accountId:ticket.user_id,area:ticket.area,reportedUser:ticket.reported_user,reportedUserId:ticket.reported_user_id,device:ticket.device,message:ticket.message}),
   };
   const payload=kind==='inbox'?{
    ...inboxAddress,
    ...(/^[1-9]\d*$/.test(templateId??'')?{templateId:Number(templateId),params:{
     TICKET_REFERENCE:reference,ACCOUNT_EMAIL:ticket.account_email,AREA:ticket.area||'General',
     REPORTED_USER:ticket.reported_user,REPORTED_USER_ID:ticket.reported_user_id??'',
     DEVICE:ticket.device||'Not supplied',MESSAGE:ticket.message,
    }}:inboxContent),
   }:{
    sender,to:[{email:ticket.account_email}],replyTo:{email:this.env.SUPPORT_INBOX_EMAIL!},subject:`We received your Clubhouse support request · ${reference}`,
    ...(/^[1-9]\d*$/.test(this.env.BREVO_ACK_TEMPLATE_ID??'')?{
     templateId:Number(this.env.BREVO_ACK_TEMPLATE_ID),params:{TICKET_REFERENCE:reference,SUPPORT_SUBJECT:subject},
    }:{htmlContent:supportAcknowledgement(reference,subject)}),
   };
   try{
    const result=await this.send('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':this.env.BREVO_API_KEY!,'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({...payload,headers:{idempotencyKey:`clubhouse-support-${id}-${kind}`},tags:['clubhouse-support']}),signal:AbortSignal.timeout(15000)});
    if(!result.ok){
     console.error('Brevo rejected Clubhouse support mail.',{kind,status:result.status});
     throw new Error('mail_delivery_failed');
    }
    const data=await result.json() as {messageId?:unknown};if(typeof data.messageId!=='string')throw new Error('mail_delivery_unconfirmed');
    await this.stmt("UPDATE support_mail SET status='sent',sent_at=?,message_id=?,lease_until=0 WHERE ticket_id=? AND kind=?",this.now(),data.messageId,id,kind).run();
   }catch{
    // Do not log mail payloads, addresses, API keys or provider error bodies.
    await this.stmt("UPDATE support_mail SET status='retry',retry_at=?,lease_until=0 WHERE ticket_id=? AND kind=?",this.now()+Math.min(3600000,30000*2**Math.min(lease.attempts,7)),id,kind).run();
   }
  }
 }
}
