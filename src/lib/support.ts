export const SUPPORT_SUBJECTS=[{id:'report-user',label:'Report a user'},{id:'bugs',label:'Errors or bugs'},{id:'feedback',label:'Feedback on something'},{id:'account',label:'Account errors'},{id:'business',label:'Business related'}] as const;
export type SupportSubject=typeof SUPPORT_SUBJECTS[number]['id'];
export interface SupportTicketView {id:string;subject:SupportSubject;createdAt:number;status:'queued'|'sent'|'retry';acknowledgement:'queued'|'sent'|'retry';emailConfigured:boolean}
export interface SupportInput {requestId:string;subject:SupportSubject;message:string;area:string;reportedUser?:string;device?:string;email?:string}
export const supportSubject=(id:string)=>SUPPORT_SUBJECTS.find(s=>s.id===id)?.label??'Support request';
