// @description Last.fm Rich Presence with native automatic publishing
// @version 0.3.6
// @author Community
// @enabled false
// @permissions http discord hooks
// @warning Automatically binds to the signed-in account for this load; requires verified activity sharing. Clear before uninstalling.
// SPDX-License-Identifier: GPL-3.0-or-later
// Historical development snapshot, archived 2026-12-02; NOT recommended for installation.
// Original implementation retained; archival warning and license notices added.
// Adapted from / inspired by Vencord MusicRichPresence (https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence).
// Upstream copyright notice: Copyright (c) 2022 Sofia Lima.
// Upstream authors: Rini, Ven, angelcube, RuiNtD, blahajZip, archeruwu; Vencord contributors.
// Distributed under GPL-3.0-or-later, without warranty; complete license follows the code.
// Old application identifiers, profile scraping, and privacy behavior are historical, not endorsed for current use.
(() => {
  'use strict';
  const APP='1108588077900898414';
  const ROOT='https://www.last.fm';
  const API='https://ws.audioscrobbler.com/2.0/';
  const desktop=['windows','macos','linux'].includes(phoenix.platform);
  const placeholder='2a96cbd8b46e442fc41c2b86b821562f';
  const cache=new Map();
  let alive=true, epoch=0, due=0, busy=false, failures=0;
  let track=null, activity=null, checked=0, sent='clear';
  let attemptKey='', attempts=0, nextSend=0, force=false;
  let frames=0, injected=0, nativeCalls=0, polls=0;
  let pollState='Waiting', nativeState='Waiting', artState='Waiting';
  let imageState='Waiting', proxyState='Waiting', hookState='Waiting', profileState='Not requested';
  let removeHook, removeCommand;
  let paused=false, account='', accountAt=0, privacyAt=0, privacyAllowed=false;
  let authState='Not checked', authDue=0, authEpoch=0, authBusy=false;
  let nativeBusy=false, clearRequested=false, lastOwner='';
  let authFailures=0, sessionAccount='';
  try{paused=phoenix.storage?.get('paused')===true;}catch(_){}
  function savePause(){try{phoenix.storage?.set('paused',paused);}catch(_){}}
  const pending=new Map(), rateUntil=new Map();
  const LIMITS={api:262144,settings:262144,identity:65536,profile:1500000,proxy:65536,named:262144};
  const validId=v=>typeof v==='string'&&/^\d{17,20}$/.test(v);
  const clean=v=>typeof v==='string'?Array.from(v.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,128).join(''):'';
  const text=v=>clean(typeof v==='string'?v:v?.['#text']);
  const enc=v=>encodeURIComponent(Array.from(String(v),c=>c.length===1&&/[\uD800-\uDFFF]/.test(c)?'\uFFFD':c).join('')).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  const part=v=>enc(v).replace(/^\.{1,2}$/,'_');
  function invalidateAuth(){authEpoch++;account='';accountAt=privacyAt=0;privacyAllowed=false;authDue=0;authState='Rechecking';}
  function reset(){epoch++;due=0;attemptKey='';attempts=0;activity=null;checked=0;failures=0;}
  function securityReset(){reset();invalidateAuth();}
  function stop(){paused=true;savePause();reset();clearRequested=true;force=false;phoenix.ui.toast('Publishing paused. Verify clearing before uninstalling.');}
  function resume(){paused=false;savePause();clearRequested=false;securityReset();phoenix.ui.toast('Rechecking account and activity privacy');}
  function publishingChanged(value){if(value===true)resume();else stop();}
  const sw=(title,value,description)=>({type:'switch',title,default:value,description,onChange:reset});
  const tx=(title,value)=>({type:'text',title,default:value,onChange:reset});
  const sel=(title,value,options)=>({type:'select',title,default:value,options:options.map(([value,label])=>({value,label})),onChange:reset});
  const s=phoenix.settings.define({
    username:tx('Last.fm username',''),
    apiKey:{type:'secret',title:'Last.fm API key',default:'',onChange:reset},
    publish:{type:'switch',title:'Publish Rich Presence',default:false,description:'Requires verified Discord activity sharing. The signed-in account is detected automatically.',onChange:publishingChanged},
    automatic:sw('Automatic native publishing',true),
    applicationId:tx('Discord application ID',APP),
    format:sel('Activity heading','song-first',[['song-first','Song - artist'],['artist-first','Artist - song'],['song','Song'],['artist','Artist'],['album','Album'],['service','Last.fm'],['custom','Custom']]),
    customName:tx('Custom heading','{title} - {artist}'),
    display:sel('Member list display','name',[['name','Heading'],['artist','Artist'],['track','Song']]),
    listening:sw('Listening instead of Playing',true),
    hideWithMusic:sw('Hide when other music activity exists',true),
    hideWithActivity:sw('Hide when other activity exists',false),
    albumArt:sw('Show album artwork',true),
    profileArt:sw('Public Last.fm profile artwork fallback',true,'Fetches your public Last.fm profile when API artwork fails.'),
    showLogo:sw('Show Last.fm logo',true),
    clickable:sw('Clickable song, artist and album',true),
    shareProfile:sw('Show Last.fm profile button',false),
    trackLink:sw('Show track button',false),
    elapsed:sw('Show elapsed timer',true),
    interval:sel('Refresh interval','16',[['16','16 seconds'],['30','30 seconds'],['60','60 seconds']]),
    refresh:{type:'button',title:'Refresh now',onPress:()=>{due=0;authDue=0;}},
    stop:{type:'button',title:'Pause and clear presence',onPress:stop},
    resume:{type:'button',title:'Resume publishing',onPress:resume},
    publishNow:{type:'button',title:'Test native publishing now',onPress:()=>{force=true;attempts=0;due=0;authDue=0;}},
    clearCache:{type:'button',title:'Clear artwork cache',onPress:()=>{cache.clear();reset();}},
    diagnostics:{type:'button',title:'Show connection status',onPress:()=>{void report();}}
  });
  const interval=()=>({16:16000,30:30000,60:60000})[s.interval]||16000;
  const cfg=()=>({user:String(s.username||'').trim(),key:String(s.apiKey||'').trim(),app:String(s.applicationId||APP).trim()||APP});
  const enabled=()=>alive&&desktop&&s.publish===true&&!paused;
  const bound=()=>sessionAccount;
  const accountOK=()=>validId(bound())&&account===bound()&&Date.now()-accountAt<=12000;
  const allowed=()=>enabled()&&accountOK()&&privacyAllowed&&Date.now()-privacyAt<=45000;
  const ready=()=>allowed()&&activity&&checked&&Date.now()-checked<=Math.max(45000,2*interval()+10000)?activity:null;
  // Deadlines bound JS waiting, not the native operation. Never start a second
  // operation in the same lane while the original is still outstanding.
  async function bounded(lane,fn,ms=8000){
    if(!alive)throw Error('Unloaded');
    if(pending.has(lane))throw Error('Request still pending');
    if(Date.now()<(rateUntil.get(lane)||0))throw Error('Rate limited');
    if(['privacy','proxy','named'].includes(lane)&&Date.now()<(rateUntil.get('discord-global')||0))throw Error('Discord rate limited');
    let job=Promise.resolve().then(()=>{if(!alive)throw Error('Unloaded');return fn();});
    pending.set(lane,job);
    const release=()=>{if(pending.get(lane)===job)pending.delete(lane);};
    job.then(release,release);
    return Promise.race([job,phoenix.sleep(ms).then(()=>{throw Error('Deadline exceeded');})]);
  }
  async function jsonBody(r,lane){
    const raw=await r.text();
    if(typeof raw!=='string'||raw.length>(LIMITS[lane]||262144))throw Error('Response too large');
    return JSON.parse(raw);
  }
  async function checkedResponse(r,lane){
    if(r.status===429){
      let delay=120000;
      try{const j=await jsonBody(r,lane);const sec=Number(j?.retry_after);if(Number.isFinite(sec)&&sec>0)delay=Math.max(delay,sec*1000);if(j?.global===true&&['identity','settings','proxy','named'].includes(lane))rateUntil.set('discord-global',Date.now()+delay);}catch(_){}
      rateUntil.set(lane,Date.now()+delay);throw Error('Rate limited');
    }
    if(!r.ok)throw Error('HTTP '+Number(r.status));
    return r;
  }
  // No private response fields are retained except the account ID and a boolean.
  async function verifyAuth(){
    if(!desktop||authBusy||Date.now()<authDue)return;
    if(!enabled()&&sent==='clear'&&!clearRequested&&!force)return;
    authBusy=true;authDue=Date.now()+5000;
    const e=authEpoch;
    let expected=bound();
    const current=()=>alive&&authEpoch===e&&bound()===expected;
    try{
      const me=await bounded('me',()=>phoenix.discord.me(),5000);
      if(!current())return;
      if(!validId(me?.id)){account='';accountAt=privacyAt=0;privacyAllowed=false;authState='Blocked: signed-in account unavailable';return;}
      if(!expected){sessionAccount=me.id;expected=sessionAccount;}
      if(me.id!==expected){account='';accountAt=privacyAt=0;privacyAllowed=false;authState='Account changed; reload plugin to use another account';return;}
      account=expected;accountAt=Date.now();
      // Even if privacy is unknown, a verified owner can clear existing activity.
      if(!enabled()){authState='Paused or disabled';return;}
      if(privacyAt&&Date.now()-privacyAt<30000)return;
      const result=await bounded('privacy',async()=>{
        const deadline=Date.now()+8000;
        if(Date.now()<Math.max(rateUntil.get('identity')||0,rateUntil.get('settings')||0))throw Error('Rate limited');
        const id=await jsonBody(await checkedResponse(await phoenix.discord.get('/users/@me'),'identity'),'identity');
        if(!current()||Date.now()>=deadline)throw Error('Authorization changed');
        if(id?.id!==expected){account='';accountAt=0;throw Error('Account mismatch');}
        if(Date.now()<(rateUntil.get('settings')||0))throw Error('Rate limited');
        const p=await jsonBody(await checkedResponse(await phoenix.discord.get('/users/@me/settings'),'settings'),'settings');
        return p?.show_current_game===true && !['invisible','offline'].includes(p?.status);
      });
      if(!current())return;
      const again=await bounded('me',()=>phoenix.discord.me(),5000);
      if(!current())return;
      if(again?.id!==expected){account='';accountAt=0;throw Error('Account mismatch');}
      const wasAllowed=privacyAllowed;accountAt=Date.now();privacyAt=Date.now();privacyAllowed=result===true;authFailures=0;if(privacyAllowed&&!wasAllowed)due=0;
      authState=privacyAllowed?'Verified: activity sharing enabled':'Blocked: activity sharing off or unknown';
    }catch(_){if(current()){privacyAllowed=false;privacyAt=0;authState='Blocked: privacy or identity check failed';authDue=Date.now()+Math.min(120000,5000*2**Math.min(++authFailures,5));}}
    finally{authBusy=false;}
  }
  // READY and settings changes invalidate cached authorization immediately when exposed.
  if(desktop&&typeof phoenix.on==='function'){
    for(const name of ['ready','userSettingsUpdate','userSettingsProtoUpdate']){
      try{if(phoenix.gateway[name])phoenix.on(phoenix.gateway[name],()=>{invalidateAuth();});}catch(_){}
    }
  }
  const keyOf=a=>a?JSON.stringify(a):'clear';
  function cover(v){
    if(typeof v!=='string'||v.length>512||v.toLowerCase().includes(placeholder))return;
    return /^https:\/\/(?:lastfm(?:-img)?\.freetls\.fastly\.net|lastfm-img2\.akamaized\.net|lastfm\.imgix\.net)\/i\/u\/(?:[a-z0-9_-]{1,24}\/)?[a-f0-9]{32,64}(?:\.(?:png|jpe?g|webp|gif))?$/i.test(v)?v:undefined;
  }
  function imageFrom(rows){
    if(!Array.isArray(rows))return;
    rows=rows.slice(0,16);
    for(const size of ['large','extralarge','mega','medium','small']){
      const u=cover(rows.find(x=>x?.size===size)?.['#text']);if(u)return u;
    }
    return rows.map(x=>cover(x?.['#text'])).find(Boolean);
  }
  function describeImages(rows){
    if(!Array.isArray(rows))return 'No image array';
    return rows.slice(0,5).map(x=>{
      const v=x?.['#text'];
      if(typeof v!=='string'||!v)return 'empty';
      if(v.toLowerCase().includes(placeholder))return 'placeholder';
      if(cover(v))return 'accepted';
      return 'rejected host: '+(v.match(/^https:\/\/([a-z0-9.-]+)\//i)?.[1]||'invalid URL');
    }).join(', ');
  }
  async function cached(k,fn){
    const old=cache.get(k);if(old&&old.until>Date.now())return old.value;
    const e=epoch;let value;try{value=await fn();}catch(_){}
    if(alive&&e===epoch){if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(k,{value,until:Date.now()+(value?3600000:60000)});}
    return value;
  }
  async function api(c,method,args){
    const query=Object.entries({method,format:'json',api_key:c.key,...args}).map(([k,v])=>enc(k)+'='+enc(v)).join('&');
    return bounded('api',async()=>{
      const r=await checkedResponse(await phoenix.fetch(API+'?'+query),'api');
      const j=await jsonBody(r,'api');
      if(j?.error){if(Number(j.error)===29)rateUntil.set('api',Date.now()+120000);throw Error('Last.fm error '+Number(j.error));}return j;
    });
  }
  function parse(j){
    if(!Array.isArray(j?.recenttracks?.track))throw Error('Invalid response');
    const r=j.recenttracks.track.slice(0,10).find(x=>x?.['@attr']?.nowplaying===true||x?.['@attr']?.nowplaying==='true');
    if(!r)return null;
    const name=text(r.name),artist=text(r.artist),album=text(r.album);if(!name||!artist)throw Error('Invalid track');
    imageState=describeImages(r.image);
    return {name,artist,album,image:imageFrom(r.image),start:Date.now(),trackPath:'/music/'+part(artist)+'/_/'+part(name)};
  }
  function attr(tag,k){const m=tag.match(new RegExp('(?:^|\\s)'+k+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));return m?.[1]??m?.[2]??'';}
  function normalizedPath(v){try{return decodeURIComponent(v.replace(/^https:\/\/www\.last\.fm/i,'').replace(/\+/g,' ').replace(/&amp;/g,'&')).toLowerCase();}catch(_){return '';}}
  function profileCover(html,t){
    if(typeof html!=='string'||html.length>LIMITS.profile)return;
    // Scan sequentially; never run a whole-document nested row regex.
    const lower=html.toLowerCase();let pos=0;
    for(let count=0;count<250;count++){
      const start=lower.indexOf('<tr',pos);if(start<0)break;
      const end=lower.indexOf('</tr',start+3);if(end<0)break;
      pos=end+4;if(end-start>16384)continue;
      const row=html.slice(start,end+4);
      if(!/\bchartlist-row--now-scrobbling\b/.test(attr(row.match(/^<tr\b[^>]*>/i)?.[0]||'','class')))continue;
      const anchors=row.match(/<a\b[^>]*>/gi)||[];
      if(!anchors.some(a=>normalizedPath(attr(a,'href'))===normalizedPath(t.trackPath)))continue;
      const covers=row.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi)||[];
      for(const a of covers){
        if(!/\bcover-art\b/.test(attr(a.match(/^<a\b[^>]*>/i)?.[0]||'','class')))continue;
        const img=a.match(/<img\b[^>]*>/i)?.[0]||'';
        const url=cover(attr(img,'data-src'))||cover(attr(img,'src'));if(url)return url;
      }
    }
  }
  async function profileImage(t,c){
    return cached('profile:'+c.user+':'+JSON.stringify([t.artist,t.name,t.album]),async()=>{
      try{return await bounded('profile',async()=>{
        const r=await checkedResponse(await phoenix.fetch(ROOT+'/user/'+enc(c.user)),'profile');
        const html=await r.text();const u=profileCover(html,t);
        profileState=u?'Profile artwork found':'No matching public now-playing cover';return u;
      });}catch(_){profileState='Profile request unavailable';}
    });
  }
  async function proxy(app,url){
    if(!validId(app)||!cover(url))return;
    return cached('proxy:'+app+':'+url,async()=>{
      try{
        if(!allowed())return;
        const data=await bounded('proxy',async()=>jsonBody(await checkedResponse(await phoenix.discord.post('/applications/'+app+'/external-assets',{urls:[url]}),'proxy'),'proxy'));
        const x=Array.isArray(data)?data.find(i=>i?.url===url)||(data.length===1&&data[0]?.url==null?data[0]:null):null;
        const p=x?.external_asset_path;
        if(typeof p==='string'&&p.length<=1024&&/^external\/[A-Za-z0-9_-]+\/https\//.test(p)&&p.endsWith('/https/'+url.slice(8))){proxyState='Resolved';return 'mp:'+p;}
        proxyState='Unexpected proxy response';
      }catch(_){proxyState='Proxy request failed';}
    });
  }
  async function named(app){
    return cached('named:'+app,async()=>{
      const j=await bounded('named',async()=>jsonBody(await checkedResponse(await phoenix.fetch('https://discord.com/api/v10/oauth2/applications/'+app+'/assets'),'named'),'named'));if(!Array.isArray(j))return;
      const result=Object.create(null);for(const x of j)if(['lastfm-large','lastfm-small','placeholder'].includes(x?.name)&&validId(x.id))result[x.name]=x.id;return result;
    });
  }
  async function build(t,c,e){
    if(!t||!allowed()||!validId(c.app))return null;
    const names={'song-first':t.name+' - '+t.artist,'artist-first':t.artist+' - '+t.name,song:t.name,artist:t.artist,album:t.album||t.name,service:'Last.fm'};
    const heading=s.format==='custom'?String(s.customName||'').replace(/\{(title|artist|album)\}/g,(_,k)=>({title:t.name,artist:t.artist,album:t.album})[k]):names[s.format];
    const a={application_id:c.app,name:clean(heading)||'Last.fm',details:t.name,state:t.artist,type:s.listening?2:0,flags:1,status_display_type:({name:0,artist:1,track:2})[s.display]??0};
    const artistUrl=ROOT+'/music/'+part(t.artist),trackUrl=ROOT+t.trackPath;
    if(s.elapsed)a.timestamps={start:t.start};
    if(s.clickable){if(trackUrl.length<=512)a.details_url=trackUrl;if(artistUrl.length<=512)a.state_url=artistUrl;}
    const buttons=[],urls=[];
    if(s.shareProfile){buttons.push('Last.FM Profile');urls.push(ROOT+'/user/'+enc(c.user));}
    if(s.trackLink){buttons.push('View track');urls.push(trackUrl);}
    const links=buttons.map((label,i)=>({label,url:urls[i]})).filter(x=>x.url.length<=512&&x.url.startsWith(ROOT+'/')).slice(0,2);
    if(links.length){a.buttons=links.map(x=>x.label);a.metadata={button_urls:links.map(x=>x.url)};}
    let image;
    if(s.albumArt){
      if(t.image)image=await proxy(c.app,t.image);
      if(!alive||e!==epoch)return null;
      if(!image&&s.profileArt&&allowed()){const url=await profileImage(t,c);if(!alive||e!==epoch)return null;if(url&&url!==t.image)image=await proxy(c.app,url);}
    }
    if(!alive||e!==epoch)return null;
    const logos=s.showLogo&&allowed()?await named(c.app):null;
    if(!alive||e!==epoch)return null;
    const large=image||logos?.['lastfm-large'];
    if(large){a.assets={large_image:large,large_text:t.album||'Last.fm'};if(s.clickable&&t.album&&(artistUrl+'/'+part(t.album)).length<=512)a.assets.large_url=artistUrl+'/'+part(t.album);if(image&&logos?.['lastfm-small']){a.assets.small_image=logos['lastfm-small'];a.assets.small_text='Last.fm';if(s.shareProfile)a.assets.small_url=ROOT+'/user/'+enc(c.user);}}
    artState=image?'Actual cover resolved':large?'Fallback logo; no cover resolved':'No artwork resolved';
    return a;
  }
  async function poll(){
    const c=cfg(),e=epoch;polls++;due=Date.now()+interval();
    if(paused){track=activity=null;checked=0;pollState='Publishing paused';return;}
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(c.user)||! /^[a-f0-9]{32}$/i.test(c.key)){track=activity=null;checked=0;pollState='Invalid or missing credentials';return;}
    try{
      const j=await api(c,'user.getrecenttracks',{user:c.user,limit:'1'});if(!alive||e!==epoch)return;
      const t=parse(j);if(t&&track&&t.name===track.name&&t.artist===track.artist&&t.album===track.album)t.start=track.start;
      if(!t){activity=null;track=null;checked=0;pollState='Nothing currently playing';failures=0;return;}
      const next=await build(t,c,e);if(!alive||e!==epoch)return;track=t;activity=next;
      checked=Date.now();failures=0;pollState=t?'Now playing found':'Nothing currently playing';
    }catch(_){if(!alive||e!==epoch)return;track=activity=null;checked=0;pollState='Last.fm request failed';due=Date.now()+Math.min(300000,interval()*2**Math.min(++failures,5));}
  }
  if(desktop&&typeof phoenix.gateway?.onSend==='function'){
    try{removeHook=phoenix.gateway.onSend(3,p=>{
      frames++;if(!p||!Array.isArray(p.activities)){hookState='Unsupported frame';return;}
      const a=ready(),other=p.activities;
      if(!a||!['online','idle','dnd'].includes(p.status)||other.some(x=>x?.application_id===a.application_id)||(s.hideWithMusic&&other.some(x=>x?.type===2))||(s.hideWithActivity&&other.some(x=>x?.type!==4))){if(accountOK()&&(!lastOwner||lastOwner===account)){sent='clear';clearRequested=false;}hookState='Passed native activities unchanged';return;}
      sent=keyOf(a);lastOwner=account;injected++;hookState='Last.fm injected';return {...p,activities:[...other,a]};
    });hookState='Registered';}catch(_){hookState='Registration failed';}
  }
  async function publish(){
    if(!alive||nativeBusy||!desktop||typeof removeHook!=='function'||typeof phoenix.discord?.command!=='function')return;
    if(!accountOK()||(sent!=='clear'&&lastOwner!==account)){nativeState='Waiting for verified activity owner';return;}
    if(!force&&!s.automatic&&!clearRequested&&!(sent!=='clear'&&!allowed()))return;
    const wanted=keyOf(ready());
    if(wanted!==attemptKey){attemptKey=wanted;attempts=0;}
    if(wanted==='clear'&&sent==='clear'){force=false;clearRequested=false;return;}
    if(Date.now()<nextSend||(!force&&wanted===sent))return;
    if(!force&&attempts>=3){
      if(wanted!=='clear'||Date.now()<nextSend+270000)return;
      attempts=0; // Slow retry for a still-pending clear only.
    }
    if(pending.has('native')){nativeState='Previous native call still pending';return;}
    force=false;attempts++;nativeCalls++;nextSend=Date.now()+30000;nativeBusy=true;
    const before=frames,prev=injected;nativeState='Calling publish_presence';
    try{
      const result=await bounded('native',async()=>{
        const expected=bound(),e=authEpoch,deadline=Date.now()+8000;
        const me=await phoenix.discord.me();
        if(!alive||Date.now()>=deadline||e!==authEpoch||!accountOK()||me?.id!==expected||expected!==bound()||(lastOwner&&sent!=='clear'&&account!==lastOwner))throw Error('Account changed');
        return phoenix.discord.command('publish_presence',{});
      },8000);
      if(result===false||result?.ok===false||result?.error)throw Error('Rejected');
      await phoenix.sleep(2000);
      if(!alive)return;
      nativeState=frames===before?'No outgoing frame':wanted==='clear'&&sent==='clear'?'Clear frame observed':injected>prev&&sent===wanted?'Injection observed':'Frame observed but desired activity not injected';
    }catch(_){nativeState='Native command failed or timed out';}finally{nativeBusy=false;}
  }
  async function report(){
    await phoenix.ui.showSheet({title:'Last.fm diagnostics',monospace:true,text:[pollState,'Track: '+(track?.name||'None'),'Artist: '+(track?.artist||'None'),'Polls: '+polls,'Artwork: '+artState,'API images: '+imageState,'Profile fallback: '+profileState,'Proxy: '+proxyState,'Presence: '+hookState,'Frames: '+frames,'Injections: '+injected,'Native calls: '+nativeCalls,'Native: '+nativeState,'Attempts for current activity: '+attempts+'/3','Automatic enabled: '+Boolean(s.automatic),'Publishing enabled: '+Boolean(s.publish),'Paused: '+paused,'Privacy: '+authState,'Account automatically detected: '+accountOK(),'Pending operations: '+[...pending.keys()].join(', '),'Clear pending: '+(sent!=='clear'&&!ready()),'Desired activity matches last injected: '+(keyOf(ready())===sent)].join('\n')});
  }
  try{removeCommand=phoenix.commands.register({name:'lastfm-nowplaying',description:'Show current track locally',execute:()=>{phoenix.ui.toast(track?track.name+' — '+track.artist:pollState);}});}catch(_){}
  phoenix.onUnload(()=>{
    const needsClear=sent!=='clear';const canClear=accountOK()&&lastOwner===account&&!nativeBusy&&!pending.has('native');
    alive=false;epoch++;authEpoch++;activity=null;track=null;privacyAllowed=false;cache.clear();
    if(typeof removeHook==='function')removeHook();if(typeof removeCommand==='function')removeCommand();
    // Best effort only: the runtime may cancel async work on unload.
    if(needsClear&&canClear){try{Promise.resolve(phoenix.discord.command('publish_presence',{})).catch(()=>{});}catch(_){}}
    if(needsClear)phoenix.log.warn('Last.fm unloaded; verify remote activity cleared');
  });
  // Separate loops so slow artwork requests cannot stall privacy checks or clearing.
  void(async()=>{while(alive){if(!busy&&Date.now()>=due){busy=true;try{await poll();}finally{busy=false;}}if(alive)await phoenix.sleep(1000);}})().catch(()=>{if(alive){activity=null;checked=0;pollState='Polling loop stopped';}});
  void(async()=>{while(alive){await verifyAuth();if(alive)await phoenix.sleep(1000);}})().catch(()=>{if(alive){privacyAllowed=false;authState='Privacy loop stopped';}});
  void(async()=>{while(alive){await publish();if(alive)await phoenix.sleep(1000);}})().catch(()=>{if(alive){activity=null;nativeState='Publishing loop stopped';}});
})();

/*
                    GNU GENERAL PUBLIC LICENSE
                       Version 3, 29 June 2007

 Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

                            Preamble

  The GNU General Public License is a free, copyleft license for
software and other kinds of works.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
the GNU General Public License is intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.  We, the Free Software Foundation, use the
GNU General Public License for most of our software; it applies also to
any other work released this way by its authors.  You can apply it to
your programs, too.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  To protect your rights, we need to prevent others from denying you
these rights or asking you to surrender the rights.  Therefore, you have
certain responsibilities if you distribute copies of the software, or if
you modify it: responsibilities to respect the freedom of others.

  For example, if you distribute copies of such a program, whether
gratis or for a fee, you must pass on to the recipients the same
freedoms that you received.  You must make sure that they, too, receive
or can get the source code.  And you must show them these terms so they
know their rights.

  Developers that use the GNU GPL protect your rights with two steps:
(1) assert copyright on the software, and (2) offer you this License
giving you legal permission to copy, distribute and/or modify it.

  For the developers' and authors' protection, the GPL clearly explains
that there is no warranty for this free software.  For both users' and
authors' sake, the GPL requires that modified versions be marked as
changed, so that their problems will not be attributed erroneously to
authors of previous versions.

  Some devices are designed to deny users access to install or run
modified versions of the software inside them, although the manufacturer
can do so.  This is fundamentally incompatible with the aim of
protecting users' freedom to change the software.  The systematic
pattern of such abuse occurs in the area of products for individuals to
use, which is precisely where it is most unacceptable.  Therefore, we
have designed this version of the GPL to prohibit the practice for those
products.  If such problems arise substantially in other domains, we
stand ready to extend this provision to those domains in future versions
of the GPL, as needed to protect the freedom of users.

  Finally, every program is threatened constantly by software patents.
States should not allow patents to restrict development and use of
software on general-purpose computers, but in those that do, we wish to
avoid the special danger that patents applied to a free program could
make it effectively proprietary.  To prevent this, the GPL assures that
patents cannot be used to render the program non-free.

  The precise terms and conditions for copying, distribution and
modification follow.

                       TERMS AND CONDITIONS

  0. Definitions.

  "This License" refers to version 3 of the GNU General Public License.

  "Copyright" also means copyright-like laws that apply to other kinds of
works, such as semiconductor masks.

  "The Program" refers to any copyrightable work licensed under this
License.  Each licensee is addressed as "you".  "Licensees" and
"recipients" may be individuals or organizations.

  To "modify" a work means to copy from or adapt all or part of the work
in a fashion requiring copyright permission, other than the making of an
exact copy.  The resulting work is called a "modified version" of the
earlier work or a work "based on" the earlier work.

  A "covered work" means either the unmodified Program or a work based
on the Program.

  To "propagate" a work means to do anything with it that, without
permission, would make you directly or secondarily liable for
infringement under applicable copyright law, except executing it on a
computer or modifying a private copy.  Propagation includes copying,
distribution (with or without modification), making available to the
public, and in some countries other activities as well.

  To "convey" a work means any kind of propagation that enables other
parties to make or receive copies.  Mere interaction with a user through
a computer network, with no transfer of a copy, is not conveying.

  An interactive user interface displays "Appropriate Legal Notices"
to the extent that it includes a convenient and prominently visible
feature that (1) displays an appropriate copyright notice, and (2)
tells the user that there is no warranty for the work (except to the
extent that warranties are provided), that licensees may convey the
work under this License, and how to view a copy of this License.  If
the interface presents a list of user commands or options, such as a
menu, a prominent item in the list meets this criterion.

  1. Source Code.

  The "source code" for a work means the preferred form of the work
for making modifications to it.  "Object code" means any non-source
form of a work.

  A "Standard Interface" means an interface that either is an official
standard defined by a recognized standards body, or, in the case of
interfaces specified for a particular programming language, one that
is widely used among developers working in that language.

  The "System Libraries" of an executable work include anything, other
than the work as a whole, that (a) is included in the normal form of
packaging a Major Component, but which is not part of that Major
Component, and (b) serves only to enable use of the work with that
Major Component, or to implement a Standard Interface for which an
implementation is available to the public in source code form.  A
"Major Component", in this context, means a major essential component
(kernel, window system, and so on) of the specific operating system
(if any) on which the executable work runs, or a compiler used to
produce the work, or an object code interpreter used to run it.

  The "Corresponding Source" for a work in object code form means all
the source code needed to generate, install, and (for an executable
work) run the object code and to modify the work, including scripts to
control those activities.  However, it does not include the work's
System Libraries, or general-purpose tools or generally available free
programs which are used unmodified in performing those activities but
which are not part of the work.  For example, Corresponding Source
includes interface definition files associated with source files for
the work, and the source code for shared libraries and dynamically
linked subprograms that the work is specifically designed to require,
such as by intimate data communication or control flow between those
subprograms and other parts of the work.

  The Corresponding Source need not include anything that users
can regenerate automatically from other parts of the Corresponding
Source.

  The Corresponding Source for a work in source code form is that
same work.

  2. Basic Permissions.

  All rights granted under this License are granted for the term of
copyright on the Program, and are irrevocable provided the stated
conditions are met.  This License explicitly affirms your unlimited
permission to run the unmodified Program.  The output from running a
covered work is covered by this License only if the output, given its
content, constitutes a covered work.  This License acknowledges your
rights of fair use or other equivalent, as provided by copyright law.

  You may make, run and propagate covered works that you do not
convey, without conditions so long as your license otherwise remains
in force.  You may convey covered works to others for the sole purpose
of having them make modifications exclusively for you, or provide you
with facilities for running those works, provided that you comply with
the terms of this License in conveying all material for which you do
not control copyright.  Those thus making or running the covered works
for you must do so exclusively on your behalf, under your direction
and control, on terms that prohibit them from making any copies of
your copyrighted material outside their relationship with you.

  Conveying under any other circumstances is permitted solely under
the conditions stated below.  Sublicensing is not allowed; section 10
makes it unnecessary.

  3. Protecting Users' Legal Rights From Anti-Circumvention Law.

  No covered work shall be deemed part of an effective technological
measure under any applicable law fulfilling obligations under article
11 of the WIPO copyright treaty adopted on 20 December 1996, or
similar laws prohibiting or restricting circumvention of such
measures.

  When you convey a covered work, you waive any legal power to forbid
circumvention of technological measures to the extent such circumvention
is effected by exercising rights under this License with respect to
the covered work, and you disclaim any intention to limit operation or
modification of the work as a means of enforcing, against the work's
users, your or third parties' legal rights to forbid circumvention of
technological measures.

  4. Conveying Verbatim Copies.

  You may convey verbatim copies of the Program's source code as you
receive it, in any medium, provided that you conspicuously and
appropriately publish on each copy an appropriate copyright notice;
keep intact all notices stating that this License and any
non-permissive terms added in accord with section 7 apply to the code;
keep intact all notices of the absence of any warranty; and give all
recipients a copy of this License along with the Program.

  You may charge any price or no price for each copy that you convey,
and you may offer support or warranty protection for a fee.

  5. Conveying Modified Source Versions.

  You may convey a work based on the Program, or the modifications to
produce it from the Program, in the form of source code under the
terms of section 4, provided that you also meet all of these conditions:

    a) The work must carry prominent notices stating that you modified
    it, and giving a relevant date.

    b) The work must carry prominent notices stating that it is
    released under this License and any conditions added under section
    7.  This requirement modifies the requirement in section 4 to
    "keep intact all notices".

    c) You must license the entire work, as a whole, under this
    License to anyone who comes into possession of a copy.  This
    License will therefore apply, along with any applicable section 7
    additional terms, to the whole of the work, and all its parts,
    regardless of how they are packaged.  This License gives no
    permission to license the work in any other way, but it does not
    invalidate such permission if you have separately received it.

    d) If the work has interactive user interfaces, each must display
    Appropriate Legal Notices; however, if the Program has interactive
    interfaces that do not display Appropriate Legal Notices, your
    work need not make them do so.

  A compilation of a covered work with other separate and independent
works, which are not by their nature extensions of the covered work,
and which are not combined with it such as to form a larger program,
in or on a volume of a storage or distribution medium, is called an
"aggregate" if the compilation and its resulting copyright are not
used to limit the access or legal rights of the compilation's users
beyond what the individual works permit.  Inclusion of a covered work
in an aggregate does not cause this License to apply to the other
parts of the aggregate.

  6. Conveying Non-Source Forms.

  You may convey a covered work in object code form under the terms
of sections 4 and 5, provided that you also convey the
machine-readable Corresponding Source under the terms of this License,
in one of these ways:

    a) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by the
    Corresponding Source fixed on a durable physical medium
    customarily used for software interchange.

    b) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by a
    written offer, valid for at least three years and valid for as
    long as you offer spare parts or customer support for that product
    model, to give anyone who possesses the object code either (1) a
    copy of the Corresponding Source for all the software in the
    product that is covered by this License, on a durable physical
    medium customarily used for software interchange, for a price no
    more than your reasonable cost of physically performing this
    conveying of source, or (2) access to copy the
    Corresponding Source from a network server at no charge.

    c) Convey individual copies of the object code with a copy of the
    written offer to provide the Corresponding Source.  This
    alternative is allowed only occasionally and noncommercially, and
    only if you received the object code with such an offer, in accord
    with subsection 6b.

    d) Convey the object code by offering access from a designated
    place (gratis or for a charge), and offer equivalent access to the
    Corresponding Source in the same way through the same place at no
    further charge.  You need not require recipients to copy the
    Corresponding Source along with the object code.  If the place to
    copy the object code is a network server, the Corresponding Source
    may be on a different server (operated by you or a third party)
    that supports equivalent copying facilities, provided you maintain
    clear directions next to the object code saying where to find the
    Corresponding Source.  Regardless of what server hosts the
    Corresponding Source, you remain obligated to ensure that it is
    available for as long as needed to satisfy these requirements.

    e) Convey the object code using peer-to-peer transmission, provided
    you inform other peers where the object code and Corresponding
    Source of the work are being offered to the general public at no
    charge under subsection 6d.

  A separable portion of the object code, whose source code is excluded
from the Corresponding Source as a System Library, need not be
included in conveying the object code work.

  A "User Product" is either (1) a "consumer product", which means any
tangible personal property which is normally used for personal, family,
or household purposes, or (2) anything designed or sold for incorporation
into a dwelling.  In determining whether a product is a consumer product,
doubtful cases shall be resolved in favor of coverage.  For a particular
product received by a particular user, "normally used" refers to a
typical or common use of that class of product, regardless of the status
of the particular user or of the way in which the particular user
actually uses, or expects or is expected to use, the product.  A product
is a consumer product regardless of whether the product has substantial
commercial, industrial or non-consumer uses, unless such uses represent
the only significant mode of use of the product.

  "Installation Information" for a User Product means any methods,
procedures, authorization keys, or other information required to install
and execute modified versions of a covered work in that User Product from
a modified version of its Corresponding Source.  The information must
suffice to ensure that the continued functioning of the modified object
code is in no case prevented or interfered with solely because
modification has been made.

  If you convey an object code work under this section in, or with, or
specifically for use in, a User Product, and the conveying occurs as
part of a transaction in which the right of possession and use of the
User Product is transferred to the recipient in perpetuity or for a
fixed term (regardless of how the transaction is characterized), the
Corresponding Source conveyed under this section must be accompanied
by the Installation Information.  But this requirement does not apply
if neither you nor any third party retains the ability to install
modified object code on the User Product (for example, the work has
been installed in ROM).

  The requirement to provide Installation Information does not include a
requirement to continue to provide support service, warranty, or updates
for a work that has been modified or installed by the recipient, or for
the User Product in which it has been modified or installed.  Access to a
network may be denied when the modification itself materially and
adversely affects the operation of the network or violates the rules and
protocols for communication across the network.

  Corresponding Source conveyed, and Installation Information provided,
in accord with this section must be in a format that is publicly
documented (and with an implementation available to the public in
source code form), and must require no special password or key for
unpacking, reading or copying.

  7. Additional Terms.

  "Additional permissions" are terms that supplement the terms of this
License by making exceptions from one or more of its conditions.
Additional permissions that are applicable to the entire Program shall
be treated as though they were included in this License, to the extent
that they are valid under applicable law.  If additional permissions
apply only to part of the Program, that part may be used separately
under those permissions, but the entire Program remains governed by
this License without regard to the additional permissions.

  When you convey a copy of a covered work, you may at your option
remove any additional permissions from that copy, or from any part of
it.  (Additional permissions may be written to require their own
removal in certain cases when you modify the work.)  You may place
additional permissions on material, added by you to a covered work,
for which you have or can give appropriate copyright permission.

  Notwithstanding any other provision of this License, for material you
add to a covered work, you may (if authorized by the copyright holders of
that material) supplement the terms of this License with terms:

    a) Disclaiming warranty or limiting liability differently from the
    terms of sections 15 and 16 of this License; or

    b) Requiring preservation of specified reasonable legal notices or
    author attributions in that material or in the Appropriate Legal
    Notices displayed by works containing it; or

    c) Prohibiting misrepresentation of the origin of that material, or
    requiring that modified versions of such material be marked in
    reasonable ways as different from the original version; or

    d) Limiting the use for publicity purposes of names of licensors or
    authors of the material; or

    e) Declining to grant rights under trademark law for use of some
    trade names, trademarks, or service marks; or

    f) Requiring indemnification of licensors and authors of that
    material by anyone who conveys the material (or modified versions of
    it) with contractual assumptions of liability to the recipient, for
    any liability that these contractual assumptions directly impose on
    those licensors and authors.

  All other non-permissive additional terms are considered "further
restrictions" within the meaning of section 10.  If the Program as you
received it, or any part of it, contains a notice stating that it is
governed by this License along with a term that is a further
restriction, you may remove that term.  If a license document contains
a further restriction but permits relicensing or conveying under this
License, you may add to a covered work material governed by the terms
of that license document, provided that the further restriction does
not survive such relicensing or conveying.

  If you add terms to a covered work in accord with this section, you
must place, in the relevant source files, a statement of the
additional terms that apply to those files, or a notice indicating
where to find the applicable terms.

  Additional terms, permissive or non-permissive, may be stated in the
form of a separately written license, or stated as exceptions;
the above requirements apply either way.

  8. Termination.

  You may not propagate or modify a covered work except as expressly
provided under this License.  Any attempt otherwise to propagate or
modify it is void, and will automatically terminate your rights under
this License (including any patent licenses granted under the third
paragraph of section 11).

  However, if you cease all violation of this License, then your
license from a particular copyright holder is reinstated (a)
provisionally, unless and until the copyright holder explicitly and
finally terminates your license, and (b) permanently, if the copyright
holder fails to notify you of the violation by some reasonable means
prior to 60 days after the cessation.

  Moreover, your license from a particular copyright holder is
reinstated permanently if the copyright holder notifies you of the
violation by some reasonable means, this is the first time you have
received notice of violation of this License (for any work) from that
copyright holder, and you cure the violation prior to 30 days after
your receipt of the notice.

  Termination of your rights under this section does not terminate the
licenses of parties who have received copies or rights from you under
this License.  If your rights have been terminated and not permanently
reinstated, you do not qualify to receive new licenses for the same
material under section 10.

  9. Acceptance Not Required for Having Copies.

  You are not required to accept this License in order to receive or
run a copy of the Program.  Ancillary propagation of a covered work
occurring solely as a consequence of using peer-to-peer transmission
to receive a copy likewise does not require acceptance.  However,
nothing other than this License grants you permission to propagate or
modify any covered work.  These actions infringe copyright if you do
not accept this License.  Therefore, by modifying or propagating a
covered work, you indicate your acceptance of this License to do so.

  10. Automatic Licensing of Downstream Recipients.

  Each time you convey a covered work, the recipient automatically
receives a license from the original licensors, to run, modify and
propagate that work, subject to this License.  You are not responsible
for enforcing compliance by third parties with this License.

  An "entity transaction" is a transaction transferring control of an
organization, or substantially all assets of one, or subdividing an
organization, or merging organizations.  If propagation of a covered
work results from an entity transaction, each party to that
transaction who receives a copy of the work also receives whatever
licenses to the work the party's predecessor in interest had or could
give under the previous paragraph, plus a right to possession of the
Corresponding Source of the work from the predecessor in interest, if
the predecessor has it or can get it with reasonable efforts.

  You may not impose any further restrictions on the exercise of the
rights granted or affirmed under this License.  For example, you may
not impose a license fee, royalty, or other charge for exercise of
rights granted under this License, and you may not initiate litigation
(including a cross-claim or counterclaim in a lawsuit) alleging that
any patent claim is infringed by making, using, selling, offering for
sale, or importing the Program or any portion of it.

  11. Patents.

  A "contributor" is a copyright holder who authorizes use under this
License of the Program or a work on which the Program is based.  The
work thus licensed is called the contributor's "contributor version".

  A contributor's "essential patent claims" are all patent claims
owned or controlled by the contributor, whether already acquired or
hereafter acquired, that would be infringed by some manner, permitted
by this License, of making, using, or selling its contributor version,
but do not include claims that would be infringed only as a
consequence of further modification of the contributor version.  For
purposes of this definition, "control" includes the right to grant
patent sublicenses in a manner consistent with the requirements of
this License.

  Each contributor grants you a non-exclusive, worldwide, royalty-free
patent license under the contributor's essential patent claims, to
make, use, sell, offer for sale, import and otherwise run, modify and
propagate the contents of its contributor version.

  In the following three paragraphs, a "patent license" is any express
agreement or commitment, however denominated, not to enforce a patent
(such as an express permission to practice a patent or covenant not to
sue for patent infringement).  To "grant" such a patent license to a
party means to make such an agreement or commitment not to enforce a
patent against the party.

  If you convey a covered work, knowingly relying on a patent license,
and the Corresponding Source of the work is not available for anyone
to copy, free of charge and under the terms of this License, through a
publicly available network server or other readily accessible means,
then you must either (1) cause the Corresponding Source to be so
available, or (2) arrange to deprive yourself of the benefit of the
patent license for this particular work, or (3) arrange, in a manner
consistent with the requirements of this License, to extend the patent
license to downstream recipients.  "Knowingly relying" means you have
actual knowledge that, but for the patent license, your conveying the
covered work in a country, or your recipient's use of the covered work
in a country, would infringe one or more identifiable patents in that
country that you have reason to believe are valid.

  If, pursuant to or in connection with a single transaction or
arrangement, you convey, or propagate by procuring conveyance of, a
covered work, and grant a patent license to some of the parties
receiving the covered work authorizing them to use, propagate, modify
or convey a specific copy of the covered work, then the patent license
you grant is automatically extended to all recipients of the covered
work and works based on it.

  A patent license is "discriminatory" if it does not include within
the scope of its coverage, prohibits the exercise of, or is
conditioned on the non-exercise of one or more of the rights that are
specifically granted under this License.  You may not convey a covered
work if you are a party to an arrangement with a third party that is
in the business of distributing software, under which you make payment
to the third party based on the extent of your activity of conveying
the work, and under which the third party grants, to any of the
parties who would receive the covered work from you, a discriminatory
patent license (a) in connection with copies of the covered work
conveyed by you (or copies made from those copies), or (b) primarily
for and in connection with specific products or compilations that
contain the covered work, unless you entered into that arrangement,
or that patent license was granted, prior to 28 March 2007.

  Nothing in this License shall be construed as excluding or limiting
any implied license or other defenses to infringement that may
otherwise be available to you under applicable patent law.

  12. No Surrender of Others' Freedom.

  If conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot convey a
covered work so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you may
not convey it at all.  For example, if you agree to terms that obligate you
to collect a royalty for further conveying from those to whom you convey
the Program, the only way you could satisfy both those terms and this
License would be to refrain entirely from conveying the Program.

  13. Use with the GNU Affero General Public License.

  Notwithstanding any other provision of this License, you have
permission to link or combine any covered work with a work licensed
under version 3 of the GNU Affero General Public License into a single
combined work, and to convey the resulting work.  The terms of this
License will continue to apply to the part which is the covered work,
but the special requirements of the GNU Affero General Public License,
section 13, concerning interaction through a network will apply to the
combination as such.

  14. Revised Versions of this License.

  The Free Software Foundation may publish revised and/or new versions of
the GNU General Public License from time to time.  Such new versions will
be similar in spirit to the present version, but may differ in detail to
address new problems or concerns.

  Each version is given a distinguishing version number.  If the
Program specifies that a certain numbered version of the GNU General
Public License "or any later version" applies to it, you have the
option of following the terms and conditions either of that numbered
version or of any later version published by the Free Software
Foundation.  If the Program does not specify a version number of the
GNU General Public License, you may choose any version ever published
by the Free Software Foundation.

  If the Program specifies that a proxy can decide which future
versions of the GNU General Public License can be used, that proxy's
public statement of acceptance of a version permanently authorizes you
to choose that version for the Program.

  Later license versions may give you additional or different
permissions.  However, no additional obligations are imposed on any
author or copyright holder as a result of your choosing to follow a
later version.

  15. Disclaimer of Warranty.

  THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY
APPLICABLE LAW.  EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT
HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY
OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE.  THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE PROGRAM
IS WITH YOU.  SHOULD THE PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF
ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

  16. Limitation of Liability.

  IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MODIFIES AND/OR CONVEYS
THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES, INCLUDING ANY
GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES ARISING OUT OF THE
USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT NOT LIMITED TO LOSS OF
DATA OR DATA BEING RENDERED INACCURATE OR LOSSES SUSTAINED BY YOU OR THIRD
PARTIES OR A FAILURE OF THE PROGRAM TO OPERATE WITH ANY OTHER PROGRAMS),
EVEN IF SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF
SUCH DAMAGES.

  17. Interpretation of Sections 15 and 16.

  If the disclaimer of warranty and limitation of liability provided
above cannot be given local legal effect according to their terms,
reviewing courts shall apply local law that most closely approximates
an absolute waiver of all civil liability in connection with the
Program, unless a warranty or assumption of liability accompanies a
copy of the Program in return for a fee.

                     END OF TERMS AND CONDITIONS

            How to Apply These Terms to Your New Programs

  If you develop a new program, and you want it to be of the greatest
possible use to the public, the best way to achieve this is to make it
free software which everyone can redistribute and change under these terms.

  To do so, attach the following notices to the program.  It is safest
to attach them to the start of each source file to most effectively
state the exclusion of warranty; and each file should have at least
the "copyright" line and a pointer to where the full notice is found.

    <one line to give the program's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.

Also add information on how to contact you by electronic and paper mail.

  If the program does terminal interaction, make it output a short
notice like this when it starts in an interactive mode:

    <program>  Copyright (C) <year>  <name of author>
    This program comes with ABSOLUTELY NO WARRANTY; for details type `show w'.
    This is free software, and you are welcome to redistribute it
    under certain conditions; type `show c' for details.

The hypothetical commands `show w' and `show c' should show the appropriate
parts of the General Public License.  Of course, your program's commands
might be different; for a GUI interface, you would use an "about box".

  You should also get your employer (if you work as a programmer) or school,
if any, to sign a "copyright disclaimer" for the program, if necessary.
For more information on this, and how to apply and follow the GNU GPL, see
<https://www.gnu.org/licenses/>.

  The GNU General Public License does not permit incorporating your program
into proprietary programs.  If your program is a subroutine library, you
may consider it more useful to permit linking proprietary applications with
the library.  If this is what you want to do, use the GNU Lesser General
Public License instead of this License.  But first, please read
<https://www.gnu.org/licenses/why-not-lgpl.html>.
*/
