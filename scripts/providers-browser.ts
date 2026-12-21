// Chromium fixture; never touches live settings, history, credentials or audio.
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const session=process.argv[2];
if(!/^ses_[A-Za-z0-9]+$/.test(session??''))throw Error('Pass this thread’s screen ID');
const dir=mkdtempSync(join(tmpdir(),'voice-browser-'));
const installed=process.env.VOICE_AGENT_TEST_INSTALLED==='1',root=join(import.meta.dir,'..');
const p=(name:string,local:string)=>installed?`/usr/local/bin/ob-plugin-voice-agent-${name}`:join(root,local);
const cfg=join(dir,'config.json');
await Bun.write(cfg,JSON.stringify({settings:{provider:'xai',xai_api_key:'fixture-key'},vault:{openai:{apiKey:'another-fixture-key'}}}));
const bundle=join(dir,'bundle.html');
if(installed){
  for(const name of ['index.html','app.ts','styles.css','history.css'])await Bun.write(join(dir,name),Bun.file(p(name,`server/${name}`)));
  const b=Bun.spawnSync(['bun','build','--compile','--target=browser',join(dir,'index.html'),'--outfile',bundle],{stdout:'ignore',stderr:'inherit'});
  if(b.exitCode!==0)throw Error('Installed UI bundle build failed');
}
const pageToken=crypto.randomUUID(),ownerToken=crypto.randomUUID();
const child=Bun.spawn(['bun',p('server','server/server.ts')],{
  cwd:root,env:{PATH:process.env.PATH,HOME:dir,OPEN_BOT_PAGE_PORT:'0',OPEN_BOT_PAGE_TOKEN:pageToken,OPEN_BOT_PAGE_OWNER_TOKEN:ownerToken,
    VOICE_AGENT_CONFIG_FILE:cfg,VOICE_AGENT_DATA_DIR:dir,...(installed?{OPEN_BOT_PAGE_UI:bundle}:{}),
  },stdout:'pipe',stderr:'inherit',
});
const read=child.stdout.getReader();
let proxy: ReturnType<typeof Bun.serve>|undefined, tab=false;
const chrome=async(...args:string[])=>{
  const r=Bun.spawn(['ob-chrome','--session',session,...args],{stdout:'pipe',stderr:'ignore',signal:AbortSignal.timeout(12000)});
  const [out,code]=await Promise.all([new Response(r.stdout).text(),r.exited]);
  if(code!==0)throw Error('Chromium command failed: '+args[0]);
  return out;
};
try{
  const buf=await read.read();const port=/page server on :(\d+)/.exec(Buffer.from(buf.value??[]).toString())?.[1];
  if(!port)throw Error('Fixture did not start');
  proxy=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const u=new URL(req.url);
    if(req.method!=='GET')return new Response(null,{status:405});
    return fetch(`http://127.0.0.1:${port}${u.pathname}${u.search}`,{headers:{'x-open-bot-page-token':pageToken,'x-open-bot-owner-token':ownerToken}});
  }});
  const origin=`http://127.0.0.1:${proxy.port}`;
  await chrome('tab','new',origin+'/?lang=fr&theme=light');tab=true;
  for (const [locale,theme,width] of [['fr','light',320],['de','dark',320],['fr','dark',1024]] as const){
    await chrome('viewport',`${width}x800`,'--dpr','1');
    await chrome('navigate',`${origin}/?lang=${locale}&theme=${theme}`);
    const output=JSON.parse(await chrome('eval',`(async()=>{
      let $=id=>document.getElementById(id);
      for(let i=0;i<40&&$('voice-provider').options.length<9;i++)await new Promise(r=>setTimeout(r,50));
      const p=$('voice-provider'),mic=$('mic'), original=p.value, language=$('conversation-language');
      const initialLanguage=language.value;
      const select=v=>{p.value=v;p.dispatchEvent(new Event('change'));};
      language.value='fr';
      select('openai');const openai={live:!mic.disabled,models:$('voice-model').options.length,consent:!$('share-row').hidden,language:language.value};
      select('moshi');const moshi={setup:mic.disabled,consent:$('share-row').hidden,language:language.value,disabled:language.disabled,notice:$('conversation-language-note').textContent.length>50};
      select('nova');const model=$('voice-model'),voice=$('voice-choice');
      const novaTwo=[...language.options].map(x=>x.value).join(',');
      model.value='amazon.nova-sonic-v1:0';model.dispatchEvent(new Event('change'));
      const novaOne=[...language.options].map(x=>x.value).join(',');
      voice.value='ambre';voice.dispatchEvent(new Event('change'));
      const novaFrench=[...language.options].map(x=>x.value).join(',');
      select('xai');
      const range=document.createRange();range.selectNodeContents(mic);
      const lr=language.getBoundingClientRect();
      return {original,initialLanguage,langFit:lr.width>0&&lr.right<=innerWidth,novaTwo,novaOne,novaFrench,live:!mic.disabled,count:p.options.length,openai,moshi,theme:document.documentElement.dataset.theme,lang:document.documentElement.lang,
        viewport:innerWidth, fit:document.documentElement.scrollWidth<=innerWidth && range.getBoundingClientRect().right<=mic.getBoundingClientRect().right,
        legacy:!!$('history-list')&&!!$('log')&&!!$('thread-panel')};
    })()`)).value;
    if(output.original!=='xai'||output.initialLanguage!=='auto'||!output.langFit||output.novaTwo!=='auto,en,fr,es,de'||output.novaOne!=='auto,en'||output.novaFrench!=='auto,fr'||!output.live||output.count!==9||!output.openai.live||output.openai.models<2||!output.openai.consent||output.openai.language!=='fr'||!output.moshi.setup||!output.moshi.consent||output.moshi.language!=='auto'||!output.moshi.disabled||!output.moshi.notice||output.theme!==theme||output.lang!==locale||output.viewport!==width||!output.fit||!output.legacy)throw Error(JSON.stringify(output));
    console.log(`UI field switching, permissions and reflow: ${locale}/${theme}/${width} px OK`);
  }
}finally{
  if(tab){try{await chrome('viewport','off');await chrome('tab','close');}catch{}}
  proxy?.stop(true);child.kill();await child.exited;read.releaseLock();
  if(dir.startsWith(join(tmpdir(),'voice-browser-')))rmSync(dir,{recursive:true,force:true});
}
