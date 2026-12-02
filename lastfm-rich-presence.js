// @description Last.fm Rich Presence with native automatic publishing
// @version 0.3.9
// @author Community
// @enabled false
// @permissions http discord hooks
// @warning Automatically binds to the signed-in account for this load; requires verified activity sharing. Clear before uninstalling.
// SPDX-License-Identifier: GPL-3.0-or-later
// Adapted for Sunbird / Discord Phoenix, modified 2026-12-02.
// Upstream reference: Vencord MusicRichPresence (https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence).
// Upstream copyright notice: Copyright (c) 2022 Sofia Lima.
// Original authors and contributors are credited in README.md.
// Distributed under GNU GPL version 3 or (at your option) any later version.
// WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
// Full license: https://github.com/adriantechguy/sunbird-lastfm/blob/main/LICENSE
(() => {
  'use strict';
  const APP='1108588077900898414'; // Public MusicRichPresence application ID.
  const ROOT='https://www.last.fm';
  const API='https://ws.audioscrobbler.com/2.0/';
  const desktop=['windows','macos','linux'].includes(phoenix.platform);
  const placeholder='2a96cbd8b46e442fc41c2b86b821562f';
  // Identity and privacy have independent refresh windows. Do not extend the
  // privacy window merely because a cached account check succeeds.
  const AUTH = { local: 5000, ownerTTL: 12000, identity: 120000,
    identityTTL: 135000, privacy: 30000, privacyTTL: 45000 };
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
  let identityAt=0, identityConflict=false;
  const pendingSince=new Map();
  try{paused=phoenix.storage?.get('paused')===true;}catch(_){}
  function savePause(){try{phoenix.storage?.set('paused',paused);}catch(_){}}
  const pending=new Map(), rateUntil=new Map();
  const LIMITS={api:262144,settings:262144,identity:65536,profile:1500000,proxy:65536,named:262144};
  const validId=v=>typeof v==='string'&&/^\d{17,20}$/.test(v);
  const clean=v=>typeof v==='string'?Array.from(v.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,128).join(''):'';
  const text=v=>clean(typeof v==='string'?v:v?.['#text']);
  const enc=v=>encodeURIComponent(Array.from(String(v),c=>c.length===1&&/[\uD800-\uDFFF]/.test(c)?'\uFFFD':c).join('')).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  const part=v=>enc(v).replace(/^\.{1,2}$/,'_');
  function invalidatePrivacy() {
    authEpoch++;
    epoch++;
    privacyAt=0;
    privacyAllowed=false;
    authDue=0;
    authState='Rechecking';
  }
  function invalidateAuth() {
    invalidatePrivacy();
    account='';
    accountAt=identityAt=0;
    activity=null;
    checked=0;
    due=0;
  }
  function reset(){epoch++;due=0;attemptKey='';attempts=0;activity=null;checked=0;failures=0;}
  function securityReset(){reset();invalidateAuth();}
  function stop(){paused=true;savePause();reset();clearRequested=true;phoenix.ui.toast('Publishing paused. Verify clearing before uninstalling.');}
  function resume(){paused=false;savePause();clearRequested=false;securityReset();phoenix.ui.toast('Rechecking account and activity privacy');}
  function publishingChanged(value){if(value===true)resume();else stop();}
  const sw=(title,value,description)=>({type:'switch',title,default:value,description,onChange:reset});
  const tx=(title,value)=>({type:'text',title,default:value,onChange:reset});
  const secret=(title,description)=>({type:'secret',title,description,default:'',onChange:()=>{track=null;cache.clear();reset();}});
  const button=(title,onPress)=>({type:'button',title,onPress});
  // Open only the official Last.fm page, on an explicit user action.
  function createApiKey(){
    const url='https://www.last.fm/api/account/create';
    if(!alive)return;
    try{if(typeof phoenix.ui.openUrl==='function'){phoenix.ui.openUrl(url);return;}}catch(_){}
    try{if(typeof phoenix.ui.copy==='function'){phoenix.ui.copy(url);phoenix.ui.toast('Last.fm API creation URL copied. Open it in your browser.');return;}}catch(_){}
    try{phoenix.ui.toast('Open '+url+' in your browser.');}catch(_){}
  }
  const sel=(title,value,options)=>({type:'select',title,default:value,options:options.map(([value,label])=>({value,label})),onChange:reset});
  // Keep existing preference keys so in-place upgrades retain choices.
  const s=phoenix.settings.define({
    username:secret('Last.fm username','Your scrobbler username.'),
    apiKey:secret('Last.fm API key','API key only, not your password or shared secret. A Pro-backed key is required for recent-track access.'),
    createApiKey:{type:'button',title:'Create API key',description:'Last.fm Pro is required for new keys and recent-track access. Opens the official Last.fm website.',onPress:createApiKey},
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
  const accountOK=()=>validId(bound()) && account===bound()
    && !identityConflict && Date.now()-accountAt<=AUTH.ownerTTL;
  const allowed=()=>enabled() && accountOK() && identityAt>0
    && Date.now()-identityAt<=AUTH.identityTTL && privacyAllowed
    && Date.now()-privacyAt<=AUTH.privacyTTL;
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
    pendingSince.set(lane,Date.now());
    const release=()=>{
      if(pending.get(lane)===job){pending.delete(lane);pendingSince.delete(lane);}
    };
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
  // Keep account ownership separate from the permission to inject an activity.
  // A fresh local owner check can permit clearing after a privacy error, but
  // a mismatched or unavailable owner must never authorize a native command.
  async function verifyAuth() {
    if(!desktop || authBusy || Date.now()<authDue) return;
    if(!enabled() && sent==='clear' && !clearRequested) return;
    authBusy=true;
    authDue=Date.now()+AUTH.local;
    const e=authEpoch;
    let expected=bound();
    const current=()=>alive && authEpoch===e && bound()===expected;
    try {
      const me=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      if(!current()) return;
      if(!validId(me?.id) || (expected && me.id!==expected)) {
        account='';
        accountAt=identityAt=privacyAt=0;
        privacyAllowed=false;
        authState=validId(me?.id)?'Account changed; reload plugin to use another account':'Blocked: signed-in account unavailable';
        return;
      }
      if(!expected) { sessionAccount=me.id; expected=me.id; }
      account=expected;
      accountAt=Date.now();
      if(!enabled()) { authState='Paused or disabled'; return; }

      if(!identityAt || Date.now()-identityAt>=AUTH.identity) {
        const id=await bounded('identity',()=>requestJSON('identity',()=>phoenix.discord.get('/users/@me')));
        if(!current()) return;
        if(id?.id!==expected) {
          identityConflict=true;
          identityAt=0;
          throw Error('Account mismatch');
        }
        identityAt=Date.now();
        identityConflict=false;
      }
      if(privacyAt && Date.now()-privacyAt<AUTH.privacy) return;

      const p=await bounded('settings',()=>requestJSON('settings',()=>phoenix.discord.get('/users/@me/settings')));
      if(!current()) return;
      const again=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      if(!current()) return;
      if(again?.id!==expected) {
        account='';
        accountAt=identityAt=0;
        throw Error('Account changed');
      }
      const wasAllowed=privacyAllowed;
      accountAt=Date.now();
      privacyAt=Date.now();
      privacyAllowed=p?.show_current_game===true && !['invisible','offline'].includes(p?.status);
      authFailures=0;
      if(privacyAllowed && !wasAllowed) due=0;
      authState=privacyAllowed?'Verified: activity sharing enabled':'Blocked: activity sharing off or unknown';
    } catch (_) {
      if(current()) {
        // The local account timestamp expires independently; never refresh it
        // from an HTTP response or assume a timed-out identity call succeeded.
        privacyAt=0;
        privacyAllowed=false;
        authState='Blocked: privacy or identity check failed';
        authDue=Date.now()+Math.min(30000,AUTH.local*2**Math.min(++authFailures,3));
      }
    } finally {
      authBusy=false;
    }
  }

  // READY is a documented account/session event. A same-account user profile
  // update is not a privacy change. Optional settings events are best effort;
  // the 30-second REST privacy check remains necessary on current builds.
  if(desktop && typeof phoenix.on==='function') {
    const events={
      ready:()=>invalidateAuth(),
      userUpdate:user=>{if(!validId(user?.id) || user.id!==bound()) invalidateAuth();},
      userSettingsUpdate:()=>invalidatePrivacy(),
      userSettingsProtoUpdate:()=>invalidatePrivacy()
    };
    for(const name of Object.keys(events)) {
      try { if(phoenix.gateway[name]) phoenix.on(phoenix.gateway[name],events[name]); } catch (_) {}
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
  // Prefer Last.fm's canonical track URL, including its own slash escaping.
  // Only a strict HTTPS Last.fm music path may leave the plugin as a link.
  function canonicalTrackPath(value) {
    if(typeof value!=='string' || value.length>512) return;
    const match=value.match(/^https?:\/\/www\.last\.fm(\/music\/[A-Za-z0-9%._~!$&'()*+,;=:@-]+\/_\/[A-Za-z0-9%._~!$&'()*+,;=:@-]+)$/i);
    if(!match) return;
    try {
      for(const segment of match[1].split('/')) {
        const decoded=decodeURIComponent(segment);
        if(/^[.]{1,2}$/.test(decoded) || /[\x00-\x1f\x7f\\]/.test(decoded)) return;
      }
      return match[1];
    } catch (_) {}
  }
  function parse(j){
    if(!Array.isArray(j?.recenttracks?.track))throw Error('Invalid response');
    const r=j.recenttracks.track.slice(0,10).find(x=>x?.['@attr']?.nowplaying===true||x?.['@attr']?.nowplaying==='true');
    if(!r)return null;
    const name=text(r.name),artist=text(r.artist),album=text(r.album);if(!name||!artist)throw Error('Invalid track');
    imageState=describeImages(r.image);
    return {name,artist,album,image:imageFrom(r.image),start:Date.now(),trackPath:canonicalTrackPath(r.url)||'/music/'+part(artist)+'/_/'+part(name)};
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
    const c=cfg(),e=epoch;
    due=Date.now()+interval();
    if(!desktop || paused || !s.publish) {
      track=activity=null; checked=0;
      pollState=desktop?'Publishing paused or disabled':'Desktop publishing only';
      return;
    }
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(c.user)||! /^[a-f0-9]{32}$/i.test(c.key)){track=activity=null;checked=0;pollState='Invalid or missing credentials';return;}
    if(!allowed()) {
      due=Date.now()+1000;
      pollState='Waiting for activity authorization';
      return;
    }
    polls++;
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
      if(!a||!['online','idle','dnd'].includes(p.status)||other.some(x=>x?.application_id===a.application_id)||(s.hideWithMusic&&other.some(x=>x?.type===2))||(s.hideWithActivity&&other.some(x=>x?.type!==4))){if(accountOK()&&(!lastOwner||lastOwner===account)&&!other.some(x=>x?.application_id===APP)){sent='clear';clearRequested=false;}hookState='Passed native activities unchanged';return;}
      sent=keyOf(a);lastOwner=account;injected++;hookState='Last.fm injected';return {...p,activities:[...other,a]};
    });hookState='Registered';}catch(_){hookState='Registration failed';}
  }
  // The identity lane is shared with verifyAuth so stalled reads do not spawn
  // more native work. Retry both publication and clearing at a bounded pace.
  async function publish() {
    if(!alive || nativeBusy || !desktop || typeof removeHook!=='function'
      || typeof phoenix.discord?.command!=='function') return;
    if(!accountOK() || (sent!=='clear' && lastOwner!==account)) {
      nativeState='Waiting for verified activity owner';
      return;
    }
    const wanted=keyOf(ready());
    if(wanted!==attemptKey) { attemptKey=wanted; attempts=0; }
    if(wanted==='clear' && sent==='clear') { clearRequested=false; return; }
    if(Date.now()<nextSend || wanted===sent) return;
    if(attempts>=3) {
      if(Date.now()<nextSend+270000) return;
      attempts=0;
    }
    if(pending.has('native') || pending.has('me')) {
      nativeState='Previous native operation still pending';
      return;
    }
    nativeBusy=true;
    const expected=bound(), e=authEpoch;
    const before=frames, prev=injected;
    try {
      const me=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      if(!alive || e!==authEpoch || !accountOK() || me?.id!==expected
        || expected!==bound() || (lastOwner && sent!=='clear' && account!==lastOwner)
        || keyOf(ready())!==wanted) return;
      attempts++;
      nativeCalls++;
      nextSend=Date.now()+30000;
      nativeState='Calling publish_presence';
      const result=await bounded('native',()=>{
        if(!alive || e!==authEpoch || !accountOK() || expected!==bound()
          || keyOf(ready())!==wanted) throw Error('Authorization changed');
        return phoenix.discord.command('publish_presence',{});
      });
      if(result===false || result?.ok===false || result?.error) throw Error('Rejected');
      await phoenix.sleep(2000);
      if(!alive) return;
      nativeState=frames===before?'No outgoing frame':wanted==='clear'&&sent==='clear'
        ?'Clear frame observed':injected>prev&&sent===wanted?'Injection observed'
        :'Frame observed but desired activity not injected';
    } catch (_) {
      nativeState='Native command or owner check failed';
    } finally {
      nativeBusy=false;
    }
  }
  async function report(){
    await phoenix.ui.showSheet({title:'Last.fm diagnostics',monospace:true,text:[pollState,'Track: '+(track?.name||'None'),'Artist: '+(track?.artist||'None'),'Polls: '+polls,'Artwork: '+artState,'API images: '+imageState,'Profile fallback: '+profileState,'Proxy: '+proxyState,'Presence: '+hookState,'Frames: '+frames,'Injections: '+injected,'Native calls: '+nativeCalls,'Native: '+nativeState,'Attempts for current activity: '+attempts+'/3','Automatic publishing: on','Publishing enabled: '+Boolean(s.publish),'Paused: '+paused,'Privacy: '+authState,'Account automatically detected: '+accountOK(),'Pending operations: '+[...pending.keys()].map(k=>k+' ('+Math.floor((Date.now()-pendingSince.get(k))/1000)+'s)').join(', '),'Clear pending: '+(sent!=='clear'&&!ready()),'Desired activity matches last injected: '+(Boolean(ready())&&keyOf(ready())===sent),'Version: 0.3.9'].join('\n')});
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
  // A task exception must not permanently stop its loop. Use capped backoff;
  // if the host's sleep primitive itself fails, stop instead of spinning.
  function runLoop(task,onError) {
    void(async()=>{
      let failures=0;
      while(alive) {
        let delay=1000;
        try {
          await task();
          failures=0;
        } catch (_) {
          if(!alive) return;
          onError();
          delay=Math.min(60000,1000*2**Math.min(++failures,6));
        }
        if(alive) await phoenix.sleep(delay);
      }
    })().catch(()=>{if(alive) onError();});
  }
  if(desktop) {
    runLoop(async()=>{if(Date.now()>=due)await poll();},()=>{
      activity=null; checked=0; pollState='Polling error; retrying';
    });
    runLoop(verifyAuth,()=>{
      privacyAllowed=false; privacyAt=0; authState='Privacy check error; retrying';
    });
    runLoop(publish,()=>{nativeState='Publishing error; retrying';});
  } else {
    pollState='Desktop publishing only; no network polling';
  }
})();
