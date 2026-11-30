import { spawn } from 'node:child_process';
const api=spawn(process.execPath,['--import','tsx','server/private-preview.ts'],{stdio:'inherit'});
let vite,stopping=false;
const stop=()=>{if(stopping)return;stopping=true;api.kill('SIGTERM');vite?.kill('SIGTERM');};
api.on('exit',code=>{if(!stopping){stop();process.exitCode=code??1;}});
let ready=false;
for(let i=0;i<80;i++){try{const r=await fetch('http://127.0.0.1:8788/api/member');if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
if(!ready){stop();throw new Error('Private preview API failed to start.');}
vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','0.0.0.0',...process.argv.slice(2)],{stdio:'inherit'});
vite.on('exit',code=>{stop();process.exitCode=code??0;});process.on('SIGINT',stop);process.on('SIGTERM',stop);
