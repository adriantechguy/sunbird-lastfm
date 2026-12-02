// @description Last.fm Rich Presence with native automatic publishing
// @version 0.3.7
// @author Community
// @enabled false
// @permissions http discord hooks
// @warning Automatically binds to the signed-in account for this load; requires verified activity sharing. Clear before uninstalling.
(() => {
  'use strict';
  const APP='1108588077900898414'; // Public MusicRichPresence application ID.
  const ROOT='https://www.last.fm';
  const API='https://ws.audioscrobbler.com/2.0/';
  const desktop=['windows','macos','linux'].includes(phoenix.platform);
  const placeholder='2a96cbd8b46e442fc41c2b86b821562f';
  const cache=new Map();
  let alive=true, epoch=0, due=0, failures=0;
  let track=null, activity=null, checked=0, sent='clear';
  let attemptKey='', attempts=0, nextSend=0;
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
  function invalidateAuth(){authEpoch++;epoch++;activity=null;checked=0;due=0;account='';accountAt=privacyAt=0;privacyAllowed=false;authDue=0;authState='Rechecking';}
  function reset(){epoch++;due=0;attemptKey='';attempts=0;activity=null;checked=0;failures=0;}
  function securityReset(){reset();invalidateAuth();}
  function stop(){paused=true;savePause();reset();clearRequested=true;phoenix.ui.toast('Publishing paused. Verify clearing before uninstalling.');}
  function resume(){paused=false;savePause();clearRequested=false;securityReset();phoenix.ui.toast('Rechecking account and activity privacy');}
  function publishingChanged(value){if(value===true)resume();else stop();}
  const sw=(title,value,description)=>({type:'switch',title,default:value,description,onChange:reset});
  const tx=(title,value)=>({type:'text',title,default:value,onChange:reset});
  const secret=(title,description)=>({type:'secret',title,description,default:'',onChange:()=>{track=null;cache.clear();reset();}});
  const button=(title,onPress)=>({type:'button',title,onPress});
  const sel=(title,value,options)=>({type:'select',title,default:value,options:options.map(([value,label])=>({value,label})),onChange:reset});
  // Keep existing preference keys so in-place upgrades retain choices.
  const s=phoenix.settings.define({
    username:secret('Last.fm username','Your scrobbler username.'),
    apiKey:secret('Last.fm API key','API key only, not your password or shared secret.'),
    publish:{type:'switch',title:'Publish Rich Presence',default:false,description:'Automatic updates; respects verified Discord activity sharing.',onChange:publishingChanged},
    shareProfile:sw('Share Last.fm profile',false),
    trackLink:sw('Show track button',false),
    clickable:sw('Clickable links',true),
    hideWithMusic:sw('Hide with other music',true),
    hideWithActivity:sw('Hide with other activity',false),
    format:sel('Name format','song-first',[['song-first','Song - artist'],['artist-first','Artist - song'],['song','Song'],['artist','Artist'],['album','Album'],['service','Last.fm'],['custom','Custom']]),
    customName:tx('Custom status name','{title} - {artist}'),
    display:sel('Status display type','name',[['name','Heading'],['artist','Artist'],['track','Song']]),
    listening:sw('Use listening status',true),
    albumArt:sw('Show album cover',true),
    showLogo:sw('Show Last.fm logo',true),
    profileArt:sw('Public profile artwork fallback',true,'Fetches your public Last.fm profile when API artwork is missing.'),
    elapsed:sw('Show elapsed timer',true),
    interval:sel('Refresh interval','16',[['16','16 seconds'],['30','30 seconds'],['60','60 seconds']]),
    stop:button('Pause and clear presence',stop),
    resume:button('Resume publishing',resume),
    refresh:button('Refresh / clear artwork cache',()=>{cache.clear();reset();authDue=0;}),
    diagnostics:button('Diagnostics',()=>{void report().catch(()=>phoenix.log.warn('Last.fm diagnostics unavailable'));})
  });
  const interval=()=>({16:16000,30:30000,60:60000})[s.interval]||16000;
  const cfg=()=>({user:String(s.username||'').trim(),key:String(s.apiKey||'').trim()});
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
    if(['privacy','proxy','named','identity','settings'].includes(lane)&&Date.now()<(rateUntil.get('discord-global')||0))throw Error('Discord rate limited');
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
  function deferRate(lane,delay){rateUntil.set(lane,Math.max(rateUntil.get(lane)||0,Date.now()+delay));}
  async function checkedResponse(r,lane){
    if(r.status===429){
      let delay=120000;
      try{const j=await jsonBody(r,lane);const sec=Number(j?.retry_after);if(Number.isFinite(sec)&&sec>0)delay=Math.max(delay,sec*1000);if(j?.global===true&&['identity','settings','proxy','named'].includes(lane))deferRate('discord-global',delay);}catch(_){}
      deferRate(lane,delay);throw Error('Rate limited');
    }
    if(!r.ok)throw Error('HTTP '+Number(r.status));
    return r;
  }
  async function requestJSON(lane,request){return jsonBody(await checkedResponse(await request(),lane),lane);}
  // No private response fields are retained except the account ID and a boolean.
  async function verifyAuth(){
    if(!desktop||authBusy||Date.now()<authDue)return;
    if(!enabled()&&sent==='clear'&&!clearRequested)return;
    authBusy=true;authDue=Date.now()+5000;
    const e=authEpoch;
    let expected=bound();
    let verifiedIdentity=false;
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
        const id=await requestJSON('identity',()=>phoenix.discord.get('/users/@me'));
        if(!current()||Date.now()>=deadline)throw Error('Authorization changed');
        if(id?.id!==expected)throw Error('Account mismatch');
        verifiedIdentity=true;
        if(Date.now()<(rateUntil.get('settings')||0))throw Error('Rate limited');
        const p=await requestJSON('settings',()=>phoenix.discord.get('/users/@me/settings'));
        return p?.show_current_game===true && !['invisible','offline'].includes(p?.status);
      });
      if(!current())return;
      const again=await bounded('me',()=>phoenix.discord.me(),5000);
      if(!current())return;
      if(again?.id!==expected){verifiedIdentity=false;account='';accountAt=0;throw Error('Account mismatch');}
      const wasAllowed=privacyAllowed;accountAt=Date.now();privacyAt=Date.now();privacyAllowed=result===true;authFailures=0;if(privacyAllowed&&!wasAllowed)due=0;
      authState=privacyAllowed?'Verified: activity sharing enabled':'Blocked: activity sharing off or unknown';
    }catch(_){if(current()){if(!verifiedIdentity){account='';accountAt=0;}privacyAt=0;privacyAllowed=false;authState='Blocked: privacy or identity check failed';authDue=Date.now()+Math.min(120000,5000*2**Math.min(++authFailures,5));}}
    finally{authBusy=false;}
  }
  // READY and settings changes invalidate cached authorization immediately when exposed.
  if(desktop&&typeof phoenix.on==='function'){
    for(const name of ['ready','userUpdate','userSettingsUpdate','userSettingsProtoUpdate']){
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
      return 'rejected URL';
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
      const j=await requestJSON('api',()=>phoenix.fetch(API+'?'+query));
      if(j?.error){if(Number(j.error)===29)deferRate('api',120000);throw Error('Last.fm error '+Number(j.error));}return j;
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
    const lower=html.replace(/[A-Z]/g,c=>c.toLowerCase());let pos=0;
    for(let count=0;count<250;count++){
      const start=lower.indexOf('<tr',pos);if(start<0)break;
      const end=lower.indexOf('</tr',start+3);if(end<0)break;
      pos=end+4;if(end-start>16384)continue;
      const row=html.slice(start,end+4);
      if(!/\bchartlist-row--now-scrobbling\b/.test(attr(row.match(/^<tr\b[^>]*>/i)?.[0]||'','class')))continue;
      const anchors=Array.from(row.matchAll(/<a\b[^>]*>/gi));
      if(!anchors.some(a=>normalizedPath(attr(a[0],'href'))===normalizedPath(t.trackPath)))continue;
      for(const a of anchors){
        if(!/\bcover-art\b/.test(attr(a[0],'class')))continue;
        const offset=a.index+a[0].length;
        const endAnchor=lower.indexOf('</a',start+offset)-start;
        if(endAnchor<offset||endAnchor>row.length)continue;
        const img=row.slice(offset,endAnchor).match(/<img\b[^>]*>/i)?.[0]||'';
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
  async function proxy(url){
    if(!cover(url))return;
    return cached('proxy:'+url,async()=>{
      try{
        if(!allowed())return;
        const data=await bounded('proxy',()=>{
          if(!allowed())throw Error('Sharing disabled');
          return requestJSON('proxy',()=>phoenix.discord.post('/applications/'+APP+'/external-assets',{urls:[url]}));
        });
        const x=Array.isArray(data)?data.find(i=>i?.url===url)||(data.length===1&&data[0]?.url==null?data[0]:null):null;
        const p=x?.external_asset_path;
        if(typeof p==='string'&&p.length<=1024&&p.slice(p.indexOf('/https/')+7)===url.slice(8)&&/^external\/[A-Za-z0-9_-]+\/https\/[A-Za-z0-9._/-]+$/.test(p)){proxyState='Resolved';return 'mp:'+p;}
        proxyState='Unexpected proxy response';
      }catch(_){proxyState='Proxy request failed';}
    });
  }
  async function named(){
    return cached('named',async()=>{
      const j=await bounded('named',()=>requestJSON('named',()=>phoenix.fetch('https://discord.com/api/v10/oauth2/applications/'+APP+'/assets')));if(!Array.isArray(j))return;
      const result=Object.create(null);for(const x of j)if(['lastfm-large','lastfm-small','placeholder'].includes(x?.name)&&validId(x.id))result[x.name]=x.id;return result;
    });
  }
  async function build(t,c,e){
    if(!t||!allowed())return null;
    const names={'song-first':t.name+' - '+t.artist,'artist-first':t.artist+' - '+t.name,song:t.name,artist:t.artist,album:t.album||t.name,service:'Last.fm'};
    const heading=s.format==='custom'?String(s.customName||'').replace(/\{(title|artist|album)\}/g,(_,k)=>({title:t.name,artist:t.artist,album:t.album})[k]):names[s.format];
    const a={application_id:APP,name:clean(heading)||'Last.fm',details:t.name,state:t.artist,type:s.listening?2:0,flags:1,status_display_type:({name:0,artist:1,track:2})[s.display]??0};
    const artistUrl=ROOT+'/music/'+part(t.artist),trackUrl=ROOT+t.trackPath;
    if(s.elapsed)a.timestamps={start:t.start};
    if(s.clickable){if(trackUrl.length<=512)a.details_url=trackUrl;if(artistUrl.length<=512)a.state_url=artistUrl;}
    const links=[];
    if(s.shareProfile)links.push(['Last.FM Profile',ROOT+'/user/'+enc(c.user)]);
    if(s.trackLink)links.push(['View track',trackUrl]);
    const valid=links.filter(([,url])=>url.length<=512&&url.startsWith(ROOT+'/'));
    if(valid.length){a.buttons=valid.map(([label])=>label);a.metadata={button_urls:valid.map(([,url])=>url)};}
    let image;
    if(s.albumArt){
      if(t.image)image=await proxy(t.image);
      if(!alive||e!==epoch)return null;
      if(!image&&s.profileArt&&allowed()){const url=await profileImage(t,c);if(!alive||e!==epoch)return null;if(url&&url!==t.image)image=await proxy(url);}
    }
    if(!alive||e!==epoch)return null;
    const logos=s.showLogo&&allowed()?await named():null;
    if(!alive||e!==epoch)return null;
    const large=image||logos?.['lastfm-large'];
    if(large){a.assets={large_image:large,large_text:t.album||'Last.fm'};if(s.clickable&&t.album&&(artistUrl+'/'+part(t.album)).length<=512)a.assets.large_url=artistUrl+'/'+part(t.album);if(image&&logos?.['lastfm-small']){a.assets.small_image=logos['lastfm-small'];a.assets.small_text='Last.fm';if(s.shareProfile)a.assets.small_url=ROOT+'/user/'+enc(c.user);}}
    artState=image?'Actual cover resolved':large?'Fallback logo; no cover resolved':'No artwork resolved';
    return a;
  }
  async function poll(){
    const c=cfg(),e=epoch;polls++;due=Date.now()+interval();
    if(paused||(desktop&&!s.publish)){track=activity=null;checked=0;pollState='Publishing paused or disabled';return;}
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
    const wanted=keyOf(ready());
    if(wanted!==attemptKey){attemptKey=wanted;attempts=0;}
    if(wanted==='clear'&&sent==='clear'){clearRequested=false;return;}
    if(Date.now()<nextSend||wanted===sent)return;
    if(attempts>=3){
      if(wanted!=='clear'||Date.now()<nextSend+270000)return;
      attempts=0; // Slow retry for a still-pending clear only.
    }
    if(pending.has('native')){nativeState='Previous native call still pending';return;}
    attempts++;nativeCalls++;nextSend=Date.now()+30000;nativeBusy=true;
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
    await phoenix.ui.showSheet({title:'Last.fm diagnostics',monospace:true,text:[pollState,'Track: '+(track?.name||'None'),'Artist: '+(track?.artist||'None'),'Polls: '+polls,'Artwork: '+artState,'API images: '+imageState,'Profile fallback: '+profileState,'Proxy: '+proxyState,'Presence: '+hookState,'Frames: '+frames,'Injections: '+injected,'Native calls: '+nativeCalls,'Native: '+nativeState,'Attempts for current activity: '+attempts+'/3','Automatic publishing: on','Publishing enabled: '+Boolean(s.publish),'Paused: '+paused,'Privacy: '+authState,'Account automatically detected: '+accountOK(),'Pending operations: '+[...pending.keys()].join(', '),'Clear pending: '+(sent!=='clear'&&!ready()),'Desired activity matches last injected: '+(Boolean(ready())&&keyOf(ready())===sent),'Version: 0.3.7'].join('\n')});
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
  // Independent loops keep slow artwork from blocking privacy checks or clearing.
  function runLoop(task,onError){
    void(async()=>{while(alive){await task();if(alive)await phoenix.sleep(1000);}})()
      .catch(()=>{if(alive)onError();});
  }
  runLoop(async()=>{if(Date.now()>=due)await poll();},()=>{activity=null;checked=0;pollState='Polling loop stopped';});
  runLoop(verifyAuth,()=>{privacyAllowed=false;authState='Privacy loop stopped';});
  runLoop(publish,()=>{activity=null;nativeState='Publishing loop stopped';});
})();
