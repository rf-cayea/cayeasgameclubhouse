import {memberSession} from './member-session';
import {fetchWithSession} from './auth-fetch';
export async function supportRequest<T>(userId:string,path='/api/support',body?:unknown):Promise<T>{
 const {data,error}=await memberSession();if(error)throw error;if(!data.session||data.session.user.id!==userId)throw new Error('Sign in to the same Clubhouse account before contacting support.');
 const response=await fetchWithSession(path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})},data.session),result=await response.json();
 if(!response.ok)throw new Error(result.error??'Your support request could not be confirmed. Retry the same request.');return result;
}
