/** Provision the prepared Brevo template. Never accepts credentials in argv or files. */
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import readline from 'node:readline';
process.stdout.write('Ready for support template JSON on stdin (input is hidden).\n');
if(process.stdin.isTTY)spawnSync('stty',['-echo'],{stdio:['inherit','inherit','inherit']});
const lines=readline.createInterface({input:process.stdin});
try{
 const input=JSON.parse(await new Promise((resolve,reject)=>{lines.once('line',resolve);lines.once('error',reject);}));lines.close();
 const valid=v=>typeof v==='string'&&/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(v)&&(!v.toLowerCase().endsWith('@gmail.com')||/^[a-z0-9.]+(?:\+[a-z0-9._-]+)?@gmail\.com$/i.test(v));
 if(!input.apiKey||!valid(input.sender)||!valid(input.inbox))throw new Error('Provide a Brevo API key, verified sender and confirmed inbox.');
 const templateName='Clubhouse · Support request received',headers={'api-key':input.apiKey,'Content-Type':'application/json',accept:'application/json'};
 const prior=await fetch('https://api.brevo.com/v3/smtp/templates?limit=100&offset=0',{headers,signal:AbortSignal.timeout(20000)});if(!prior.ok)throw new Error('Could not check Brevo templates.');
 const existing=(await prior.json()).templates?.find(t=>t.name===templateName||t.templateName===templateName);
 if(existing){process.stdout.write(JSON.stringify({templateId:existing.id,created:false})+'\n');}
 else{
  const htmlContent=await readFile(new URL('../emails/clubhouse-support-received.html',import.meta.url),'utf8');
  const response=await fetch('https://api.brevo.com/v3/smtp/templates',{method:'POST',headers,body:JSON.stringify({templateName,subject:'We received your Clubhouse support request · {{ params.TICKET_REFERENCE }}',sender:{name:'Cayea’s Game Clubhouse Support',email:input.sender},replyTo:input.inbox,isActive:true,htmlContent,tag:'clubhouse-support'}),signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error('Brevo could not create the template. Check the key and verified sender.');
  const data=await response.json();process.stdout.write(JSON.stringify({templateId:data.id,created:true})+'\n');
 }
}catch(error){process.stderr.write(error instanceof Error?error.message+'\n':'Template setup failed.\n');process.exitCode=1;}
finally{lines.close();if(process.stdin.isTTY)spawnSync('stty',['echo'],{stdio:['inherit','inherit','inherit']});}
