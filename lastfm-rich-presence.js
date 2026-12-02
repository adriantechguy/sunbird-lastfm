// @description Last.fm Rich Presence with native automatic publishing. GPL-3.0-or-later; no warranty.
// @version 0.4.4
// @author Community
// @enabled false
// @permissions http discord hooks
// @warning Automatically binds to the signed-in account for this load; requires verified activity sharing. Clear before uninstalling.
// SPDX-License-Identifier: GPL-3.0-or-later
// Adapted for Sunbird / Discord Phoenix, modified 2026-12-02.
// Upstream reference: Vencord MusicRichPresence (https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence).
// Upstream copyright notice: Copyright (c) 2022 Sofia Lima.
// MusicRichPresence authors: Rini, Ven, angelcube, RuiNtD, blahajZip, archeruwu; Vencord contributors.
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
// You should have received a copy of the GNU General Public License
// along with this program. If not, see https://www.gnu.org/licenses/.
// Full license: https://github.com/adriantechguy/sunbird-lastfm/blob/main/LICENSE
(() => {
  'use strict';
  const DEFAULT_APP='1577714413283049472'; // Maintainer-owned default application.
  const ROOT='https://www.last.fm';
  const API='https://ws.audioscrobbler.com/2.0/';
  const desktop=['windows','macos','linux'].includes(phoenix.platform);
  const placeholder='2a96cbd8b46e442fc41c2b86b821562f';
  // Identity and privacy have independent refresh windows. Do not extend the
  // privacy window merely because a cached account check succeeds.
  const AUTH = { local: 5000, ownerTTL: 12000, identity: 120000,
    identityTTL: 135000, privacy: 30000, privacyTTL: 45000 };
  const INTERVALS=['15','30','45','60','90','120'];
  const DEFAULT_INTERVAL='30';
  const ACTIVITY_RECHECK_MS=60000;
  const cache=new Map();
  let alive=true, epoch=0, due=0, failures=0;
  let track=null, activity=null, checked=0, sent='clear', activePreferences=null;
  let activityKey='clear', builtAt=0, builds=0;
  let attemptKey='', attempts=0, nextSend=0, lastNativeWasClear=false;
  let frames=0, injected=0, nativeCalls=0, polls=0;
  let pollState='Waiting', nativeState='Waiting', artState='Waiting';
  let imageState='Waiting', proxyState='Waiting', hookState='Waiting';
  let removeHook, removeCommand;
  const eventRemovers=[];
  let paused=false, account='', accountAt=0, privacyAt=0, privacyAllowed=false;
  let authState='Not checked', authDue=0, authEpoch=0, authBusy=false;
  let nativeBusy=false, clearRequested=false, lastOwner='';
  let authFailures=0, sessionAccount='';
  let identityAt=0, identityConflict=false;
  const pendingSince=new Map();
  try{paused=phoenix.storage?.get('paused')===true;}catch(_){}
  function savePause(){try{phoenix.storage?.set('paused',paused);}catch(_){}}
  const pending=new Map(), rateUntil=new Map();
  const LIMITS={api:262144,settings:262144,identity:65536,proxy:65536,named:262144};
  // Only internal, fixed error labels reach diagnostics; native errors may contain secrets.
  class RequestFailure extends Error {
    constructor(code){super(code);this.code=code;}
  }
  const validId=v=>typeof v==='string'&&/^\d{17,20}$/.test(v);
  // Count UTF-16 units conservatively and never split a surrogate pair.
  function clean(v){
    if(typeof v!=='string')return '';
    let result='';
    for(let c of v.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').replace(/[\x00-\x1f\x7f-\x9f]/g,' ').trim()){
      if(c.length===1&&/[\uD800-\uDFFF]/.test(c))c='\uFFFD';
      if(result.length+c.length>128)break;
      result+=c;
    }
    return result;
  }
  // Reject a reflected API key before publishing or displaying untrusted data.
  function containsKey(value,key){
    if(!/^[a-f0-9]{32}$/i.test(key))return false;
    let v=typeof value==='string'?value:JSON.stringify(value);
    if(typeof v!=='string')return false;
    for(let i=0;i<3;i++){
      if(v.toLowerCase().includes(key.toLowerCase()))return true;
      // Decode ASCII percent escapes independently: malformed or non-ASCII
      // escapes elsewhere in metadata must not hide an encoded credential.
      const decoded=v.replace(/%([0-7][0-9a-f])/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
      if(decoded===v)break;v=decoded;
    }
    return false;
  }
  const text=v=>clean(typeof v==='string'?v:v?.['#text']);
  const enc=v=>encodeURIComponent(Array.from(String(v),c=>c.length===1&&/[\uD800-\uDFFF]/.test(c)?'\uFFFD':c).join('')).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  const part=v=>enc(v).replace(/^\.{1,2}$/,'_');
  function invalidatePrivacy() {
    authEpoch++;
    epoch++;
    privacyAt=0;
    privacyAllowed=false;
    activity=null; track=null; checked=0;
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
  function reset(){epoch++;due=0;attemptKey='';attempts=0;activity=null;checked=0;failures=0;activePreferences=null;}
  function securityReset(){reset();invalidateAuth();}
  function stop(){paused=true;savePause();reset();track=null;clearRequested=sent!=='clear';phoenix.ui.toast('Publishing paused. Verify clearing before uninstalling.');}
  function resume(){if(!applicationReady()){phoenix.ui.toast('Set a valid application ID and reload the plugin before resuming.');return;}if(s.publish!==true){phoenix.ui.toast('Enable Publish Rich Presence first.');return;}paused=false;savePause();clearRequested=false;securityReset();phoenix.ui.toast('Rechecking account and activity privacy');}
  function publishingChanged(value){if(value===true)resume();else stop();}
  const sw=(title,value,description)=>({type:'switch',title,default:value,description,onChange:reset});
  const tx=(title,value,description)=>({type:'text',title,default:value,description,onChange:reset});
  const secret=(title,description)=>({type:'secret',title,description,default:'',onChange:()=>{track=null;cache.clear();reset();}});
  const button=(title,onPress)=>({type:'button',title,onPress});
  // Both destinations are fixed and opened only after an explicit user action.
  function openExternal(url,label){
    if(!alive)return;
    try{if(typeof phoenix.ui.openUrl==='function'){phoenix.ui.openUrl(url);return;}}catch(_){}
    try{if(typeof phoenix.ui.copy==='function'){phoenix.ui.copy(url);phoenix.ui.toast(label+' URL copied. Open it in your browser.');return;}}catch(_){}
    try{phoenix.ui.toast('Open '+url+' in your browser.');}catch(_){}
  }
  function createApiKey(){openExternal('https://www.last.fm/api/account/create','Last.fm API creation');}
  function viewGitHub(){openExternal('https://github.com/adriantechguy/sunbird-lastfm','GitHub repository');}
  const sel=(title,value,options,description)=>({type:'select',title,default:value,description,options:options.map(([value,label])=>({value,label})),onChange:reset});
  // Keep existing preference keys so in-place upgrades retain choices.
  const s=phoenix.settings.define({
    // Account setup
    username:secret('Last.fm username','The account whose listening activity you want to display.'),
    apiKey:secret('Last.fm API key','Use your own key; recent-track reads require active Pro for the key owner.'),
    createApiKey:{type:'button',title:'Create API key',description:'Opens the official Last.fm API account page.',onPress:createApiKey},

    // Publishing controls
    publish:{type:'switch',title:'Publish Rich Presence',default:false,description:'Show your listening activity and available album artwork on Discord.',onChange:publishingChanged},
    stop:button('Pause and clear presence',stop),
    resume:button('Resume publishing',resume),
    interval:sel('Refresh interval',DEFAULT_INTERVAL,INTERVALS.map(v=>[v,v+' seconds']),'How often to check Last.fm. Privacy checks run separately.'),
    hideWithMusic:sw('Hide with other music',true,'Do not replace an existing listening activity.'),
    hideWithActivity:sw('Hide with other activity',false,'Hide when another non-custom activity is present.'),

    // Appearance and links
    format:sel('Activity heading','song-first',[['song-first','Song - artist'],['artist-first','Artist - song'],['song','Song'],['artist','Artist'],['album','Album'],['service','Last.fm'],['custom','Custom']]),
    customName:tx('Custom heading','{title} - {artist}','Used with the Custom heading option. Variables: {title}, {artist}, {album}.'),
    display:sel('Member list display','name',[['name','Heading'],['artist','Artist'],['track','Song']]),
    listening:sw('Listening status',true,'Show Listening to rather than Playing.'),
    elapsed:sw('Elapsed timer',true,'Show an approximate elapsed time since detection.'),
    showLogo:sw('Application icon',true,'Show available authorized application assets. Album covers are automatic.'),
    clickable:sw('Clickable track details',true,'Link track, artist and album metadata to Last.fm.'),
    trackLink:sw('Descriptive track button',false,'Use View track on Last.fm instead of the standard attribution button.'),
    shareProfile:sw('Share Last.fm profile',false,'Adds a public profile link and reveals your Last.fm username.'),

    // Advanced and support
    applicationId:{type:'secret',title:'Discord application ID (optional)',default:'',description:'Public application ID; blank uses the default. Clear old presence and reload after editing.',onChange:applicationChanged},
    refresh:button('Refresh and clear artwork cache',()=>{cache.clear();reset();authDue=0;}),
    diagnostics:button('Diagnostics',()=>{void report().catch(()=>phoenix.log.warn('Last.fm diagnostics unavailable'));}),
    viewGitHub:{type:'button',title:'View on GitHub',description:'Source, documentation and releases.',onPress:viewGitHub}
  });
  // Bind the application for this plugin load. Never switch proxy/cache targets
  // while old presence or native operations may still exist.
  function selectedApplication(){
    const v=typeof s.applicationId==='string'?s.applicationId.trim():null;
    if(v==='')return DEFAULT_APP;
    if(v===null||! /^[1-9][0-9]{16,19}$/.test(v)||
      (v.length===20&&v>'18446744073709551615'))return null;
    return v;
  }
  const APP=selectedApplication();
  function applicationReady(){return APP!==null&&selectedApplication()===APP;}
  function applicationChanged(){
    if(!alive||applicationReady())return;
    stop();
    phoenix.ui.toast('Application ID changed or invalid. Verify old presence is cleared, then reload and resume.');
  }
  const interval=()=>Number(INTERVALS.includes(s.interval)?s.interval:DEFAULT_INTERVAL)*1000;
  const cfg=()=>({user:String(s.username||'').trim(),key:String(s.apiKey||'').trim()});
  const credentialsReady=c=>/^[A-Za-z0-9_-]{1,64}$/.test(c.user)&&/^[a-f0-9]{32}$/i.test(c.key);
  const preferences=()=>[s.publish,s.username,s.apiKey,s.shareProfile,s.clickable,s.showLogo,s.trackLink,s.elapsed,s.format,s.customName,s.display,s.listening,s.interval];
  function samePreferences(snapshot){
    if(!snapshot)return false;
    try{return preferences().every((v,i)=>v===snapshot[i]);}catch(_){return false;}
  }
  const enabled=()=>alive&&desktop&&typeof removeHook==='function'&&s.publish===true&&!paused&&applicationReady();
  const bound=()=>sessionAccount;
  const accountOK=()=>validId(bound()) && account===bound()
    && !identityConflict && Date.now()-accountAt<=AUTH.ownerTTL;
  const allowed=()=>enabled() && accountOK() && identityAt>0
    && Date.now()-identityAt<=AUTH.identityTTL && privacyAllowed
    && Date.now()-privacyAt<=AUTH.privacyTTL;
  const ready=()=>allowed()&&samePreferences(activePreferences)&&activity&&checked&&Date.now()-checked<=Math.max(45000,2*interval()+10000)?activity:null;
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
    return Promise.race([job,phoenix.sleep(ms).then(()=>{throw new RequestFailure('timeout');})]);
  }
  async function jsonBody(r,lane){
    const raw=await r.text(), max=LIMITS[lane]||262144;
    if(typeof raw!=='string')throw new RequestFailure('invalid');
    if(raw.length>max)throw new RequestFailure('oversize');
    // Bound UTF-8 bytes too, not just UTF-16 units. Host has already buffered the response.
    let bytes=0;
    for(const ch of raw){const n=ch.codePointAt(0);bytes+=n<=0x7f?1:n<=0x7ff?2:n<=0xffff?3:4;
      if(bytes>max)throw new RequestFailure('oversize');}
    try{return JSON.parse(raw);}catch(_){throw new RequestFailure('invalid');}
  }
  function deferRate(lane,delay){rateUntil.set(lane,Math.max(rateUntil.get(lane)||0,Date.now()+delay));}
  async function checkedResponse(r,lane){
    if(r.status===429){
      let delay=120000;
      // A stalled response body must not delay the minimum cooldown.
      deferRate(lane,delay);
      try{const j=await jsonBody(r,lane);const sec=Number(j?.retry_after);if(Number.isFinite(sec)&&sec>0)delay=Math.max(delay,Math.min(sec,86400)*1000);if(j?.global===true&&['identity','settings','proxy','named'].includes(lane))deferRate('discord-global',delay);}catch(_){}
      deferRate(lane,delay);throw new RequestFailure('rate');
    }
    if(!Number.isInteger(r.status)||r.status<200||r.status>=300||r.ok!==true){
      if(r.status>=300&&r.status<400)throw new RequestFailure('redirect');
      if(lane==='api'&&[400,401,403,404].includes(r.status))throw new RequestFailure('access');
      if(r.status>=500&&r.status<600)throw new RequestFailure('service');
      throw new RequestFailure('http');
    }
    return r;
  }
  async function requestJSON(lane,request){return jsonBody(await checkedResponse(await request(),lane),lane);}
  // Keep account ownership separate from the permission to inject an activity.
  // A fresh local owner check can permit clearing after a privacy error, but
  // a mismatched or unavailable owner must never authorize a native command.
  async function verifyAuth() {
    if(!desktop || authBusy || Date.now()<authDue) return;
    if(sent==='clear' && !clearRequested && (!enabled() || !credentialsReady(cfg()))) return;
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
        epoch++; activity=null; track=null; checked=0;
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
      privacyAllowed=p?.show_current_game===true && ['online','idle','dnd'].includes(p?.status);
      authFailures=0;
      if(!privacyAllowed){epoch++; activity=null; track=null; checked=0;}
      if(privacyAllowed && !wasAllowed) due=0;
      authState=privacyAllowed?'Verified: activity sharing enabled':'Blocked: activity sharing off or unknown';
    } catch (_) {
      if(current()) {
        // The local account timestamp expires independently; never refresh it
        // from an HTTP response or assume a timed-out identity call succeeded.
        privacyAt=0;
        privacyAllowed=false;
        epoch++; activity=null; track=null; checked=0;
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
      try {
        if(!phoenix.gateway[name]) continue;
        // Current Phoenix on() returns void; future/alternate runtimes may return a remover.
        const remove=phoenix.on(phoenix.gateway[name],payload=>{if(alive)events[name](payload);});
        if(typeof remove==='function')eventRemovers.push(remove);
      } catch (_) {}
    }
  }
  // Serialize each successful activity build once, not on every loop/frame.
  const desiredKey=()=>ready()?activityKey:'clear';
  const sameTrack=(a,b)=>Boolean(a&&b&&a.name===b.name&&a.artist===b.artist&&a.album===b.album&&a.images.join('|')===b.images.join('|')&&a.trackPath===b.trackPath);
  function cover(v){
    if(typeof v!=='string'||v.length>512||v.toLowerCase().includes(placeholder))return;
    return /^https:\/\/(?:lastfm(?:-img)?\.freetls\.fastly\.net|lastfm-img2\.akamaized\.net|lastfm\.imgix\.net)\/i\/u\/(?:[a-z0-9_-]{1,24}\/)?[a-f0-9]{32,64}(?:\.(?:png|jpe?g|webp|gif))?$/i.test(v)?v:undefined;
  }
  function imageCandidates(rows){
    if(!Array.isArray(rows))return [];
    rows=rows.slice(0,16);
    const urls=[];
    for(const size of ['large','extralarge','mega','medium','small']){
      for(const row of rows){
        if(row?.size!==size)continue;
        const u=cover(row?.['#text']);if(u&&!urls.includes(u))urls.push(u);
      }
    }
    for(const row of rows){
      const u=cover(row?.['#text']);if(u&&!urls.includes(u))urls.push(u);
    }
    // At most two validated choices per track; never scrape or invent URLs.
    return urls.slice(0,2);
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
  async function cached(k,fn,ttl=value=>value?3600000:60000){
    const old=cache.get(k);if(old&&old.until>Date.now())return old.value;
    const e=epoch;let value;try{value=await fn();}catch(_){}
    if(alive&&e===epoch){if(!cache.has(k)&&cache.size>=100)cache.delete(cache.keys().next().value);cache.set(k,{value,until:Date.now()+ttl(value)});}
    return value;
  }
  async function api(c,current){
    const query=Object.entries({method:'user.getrecenttracks',format:'json',api_key:c.key,user:c.user,limit:'1'}).map(([k,v])=>enc(k)+'='+enc(v)).join('&');
    return bounded('api',async()=>{
      if(!current())throw Error('Preferences or authorization changed');
      const j=await requestJSON('api',()=>phoenix.fetch(API+'?'+query,{headers:{'User-Agent':'Sunbird-Lastfm/0.4.4 (https://github.com/adriantechguy/sunbird-lastfm)'}}));
      if(j?.error){
        const code=Number(j.error);
        if(code===29){deferRate('api',120000);throw new RequestFailure('rate');}
        if([4,6,9,10,26].includes(code))throw new RequestFailure('access');
        if([8,11,16].includes(code))throw new RequestFailure('service');
        throw new RequestFailure('http');
      }
      if(containsKey(j,c.key))throw Error('Unexpected credential in response');
      return j;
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
    return {name,artist,album,images:imageCandidates(r.image),start:Date.now(),trackPath:canonicalTrackPath(r.url)||'/music/'+part(artist)+'/_/'+part(name)};
  }
  async function proxy(url,current){
    if(!cover(url))return;
    const existing=cache.get('proxy:'+url);
    if(existing&&existing.until>Date.now())proxyState=existing.value?'Resolved (cached)':'Unavailable (cached)';
    return cached('proxy:'+url,async()=>{
      try{
        if(!allowed())return;
        const data=await bounded('proxy',()=>{
          if(!current())throw Error('Sharing disabled');
          return requestJSON('proxy',()=>phoenix.discord.post('/applications/'+APP+'/external-assets',{urls:[url]}));
        });
        const x=Array.isArray(data)?data.find(i=>i?.url===url)||(data.length===1&&data[0]?.url==null?data[0]:null):null;
        const p=x?.external_asset_path;
        if(typeof p==='string'&&p.length<=1024&&p.slice(p.indexOf('/https/')+7)===url.slice(8)&&/^external\/[A-Za-z0-9_-]+\/https\/[A-Za-z0-9._/-]+$/.test(p)){proxyState='Resolved';return 'mp:'+p;}
        proxyState='Unexpected proxy response';
      }catch(err){proxyState=err instanceof RequestFailure?'Proxy '+err.code:'Proxy request failed';}
    });
  }
  async function named(current){
    return cached('named',async()=>{
      const j=await bounded('named',()=>{if(!current())throw Error('Preferences or authorization changed');return requestJSON('named',()=>phoenix.fetch('https://discord.com/api/v10/oauth2/applications/'+APP+'/assets'));});if(!Array.isArray(j))return;
      const result=Object.create(null);for(const x of j)if(['music-large','music-small'].includes(x?.name)&&validId(x.id))result[x.name]=x.id;return result;
    },value=>!value?60000:value['music-large']&&value['music-small']?3600000:300000);
  }
  async function build(t,c,current){
    if(!t||!current())return null;
    const names={'song-first':t.name+' - '+t.artist,'artist-first':t.artist+' - '+t.name,song:t.name,artist:t.artist,album:t.album||t.name,service:'Last.fm'};
    const heading=s.format==='custom'?String(s.customName||'').slice(0,512).replace(/\{(title|artist|album)\}/g,(_,k)=>({title:t.name,artist:t.artist,album:t.album})[k]):names[s.format];
    const a={application_id:APP,name:clean(heading)||'Last.fm',details:t.name,state:t.artist,type:s.listening?2:0,flags:1,status_display_type:s.display==='artist'?1:s.display==='track'?2:0};
    const artistUrl=ROOT+'/music/'+part(t.artist),trackUrl=ROOT+t.trackPath;
    if(s.elapsed)a.timestamps={start:t.start};
    if(s.clickable){if(trackUrl.length<=512)a.details_url=trackUrl;if(artistUrl.length<=512)a.state_url=artistUrl;}
    const links=[];
    if(s.shareProfile===true)links.push(['Last.fm profile',ROOT+'/user/'+enc(c.user)]);
    // Always attribute the catalogue data without revealing the user's profile.
    // Fall back to artist or homepage only if the more specific URL is too long.
    links.push([s.trackLink?'View track on Last.fm':'Last.fm',trackUrl.length<=512?trackUrl:artistUrl.length<=512?artistUrl:ROOT+'/']);
    const valid=links.filter(([,url])=>url.length<=512&&url.startsWith(ROOT+'/'));
    a.buttons=valid.map(([label])=>label);a.metadata={button_urls:valid.map(([,url])=>url)};
    let image;
    if(!t.images.length)proxyState='No valid API cover';
    for(const url of t.images){
      if(!current())return null;
      image=await proxy(url,current);
      if(!current())return null;
      if(image)break;
      // Never issue a fallback request while the original is outstanding or rate-limited.
      if(pending.has('proxy')||Date.now()<(rateUntil.get('proxy')||0)||Date.now()<(rateUntil.get('discord-global')||0))break;
    }
    if(!current())return null;
    const logos=s.showLogo===true?await named(current):null;
    if(!current())return null;
    const large=image||logos?.['music-large'];
    if(large){a.assets={large_image:large,large_text:t.album||'Last.fm'};if(s.clickable&&t.album&&(artistUrl+'/'+part(t.album)).length<=512)a.assets.large_url=artistUrl+'/'+part(t.album);if(image&&logos?.['music-small']){a.assets.small_image=logos['music-small'];a.assets.small_text='Last.fm';if(s.shareProfile===true)a.assets.small_url=ROOT+'/user/'+enc(c.user);}}
    artState=image?'Actual cover resolved':!t.images.length?(large?'No valid API cover; application icon':'No valid API cover'):large?'Cover proxy unavailable; application icon':'Cover proxy unavailable';
    if(containsKey(a,c.key))throw Error('Unexpected credential in activity');
    return a;
  }
  async function poll(){
    const snapshot=preferences(),c=cfg(),e=epoch;
    const current=()=>alive&&e===epoch&&allowed()&&samePreferences(snapshot);
    due=Date.now()+interval();
    // Observe settings even when disabled or not configured, including silent edits.
    activePreferences=snapshot;
    if(!applicationReady()){track=activity=null;checked=0;pollState='Application ID invalid or changed; clear and reload';return;}
    if(!desktop || paused || !s.publish) {
      track=activity=null; checked=0;
      pollState=desktop?'Publishing paused or disabled':'Desktop publishing only';
      return;
    }
    if(!credentialsReady(c)){track=activity=null;checked=0;pollState='Invalid or missing credentials';return;}
    if(!allowed()) {
      due=Date.now()+1000;
      pollState='Waiting for activity authorization';
      return;
    }
    const rate=rateUntil.get('api')||0;
    if(Date.now()<rate){due=rate;pollState='Last.fm rate limited; waiting to retry';return;}
    polls++;
    try{
      const j=await api(c,current);if(!current())return;
      const t=parse(j);if(containsKey(t,c.key))throw Error('Unexpected credential in track');
      if(t&&track&&t.name===track.name&&t.artist===track.artist&&t.album===track.album)t.start=track.start;
      if(!t){activity=null;track=null;checked=0;pollState='Nothing currently playing';failures=0;return;}
      // Each fresh API response still verifies now-playing. Reuse identical
      // metadata briefly, rebuilding periodically to retry missing/expired assets.
      if(!activity||!sameTrack(t,track)||Date.now()-builtAt>=ACTIVITY_RECHECK_MS){
        const next=await build(t,c,current);if(!current())return;
        activity=next;activityKey=next?JSON.stringify(next):'clear';builtAt=Date.now();builds++;
      }
      track=t;activePreferences=snapshot;
      checked=Date.now();failures=0;pollState='Now playing found';
    }catch(err){
      if(!current())return;
      track=activity=null;checked=0;
      const code=err instanceof RequestFailure?err.code:'unknown';
      const messages={access:'Last.fm access denied; check username, API key and key owner Pro subscription',rate:'Last.fm rate limited; waiting to retry',service:'Last.fm temporarily unavailable; retrying',timeout:'Last.fm request timed out; retrying',oversize:'Last.fm response too large',invalid:'Last.fm returned invalid JSON',redirect:'Last.fm returned an unexpected redirect',http:'Last.fm request failed'};
      pollState=messages[code]||'Last.fm request failed';
      const backoff=Math.min(300000,interval()*2**Math.min(++failures,5));
      due=Math.max(Date.now()+(code==='access'?300000:backoff),rateUntil.get('api')||0);
    }
  }
  if(desktop&&typeof phoenix.gateway?.onSend==='function'){
    try{removeHook=phoenix.gateway.onSend(3,p=>{
      frames++;if(!p||!Array.isArray(p.activities)){hookState='Unsupported frame';return;}
      const a=ready(),other=p.activities;
      if(!a||!['online','idle','dnd'].includes(p.status)||other.some(x=>x?.application_id===a.application_id)||(s.hideWithMusic&&other.some(x=>x?.type===2))||(s.hideWithActivity&&other.some(x=>x?.type!==4))){if(accountOK()&&(!lastOwner||lastOwner===account)&&!other.some(x=>x?.application_id===APP)){sent='clear';clearRequested=false;}hookState='Passed native activities unchanged';return;}
      sent=activityKey;lastOwner=account;injected++;hookState='Last.fm injected';return {...p,activities:[...other,a]};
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
    const wanted=desiredKey();
    if(wanted!==attemptKey) { attemptKey=wanted; attempts=0; }
    if(wanted==='clear' && sent==='clear') { clearRequested=false; return; }
    // A clear may bypass the last publication cooldown once, but failed
    // clears and subsequent publications still observe normal retry pacing.
    const urgentClear=wanted==='clear' && sent!=='clear' && !lastNativeWasClear;
    if((Date.now()<nextSend&&!urgentClear) || wanted===sent) return;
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
        || desiredKey()!==wanted) return;
      attempts++;
      nativeCalls++;
      nextSend=Date.now()+30000;
      lastNativeWasClear=wanted==='clear';
      nativeState='Calling publish_presence';
      const result=await bounded('native',()=>{
        if(!alive || e!==authEpoch || !accountOK() || expected!==bound()
          || desiredKey()!==wanted) throw Error('Authorization changed');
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
    await phoenix.ui.showSheet({title:'Last.fm diagnostics',monospace:true,text:[pollState,'Track: '+(track?.name||'None'),'Artist: '+(track?.artist||'None'),'Polls: '+polls,'Activity builds: '+builds,'Artwork: '+artState,'API images: '+imageState,'Proxy: '+proxyState,'Presence: '+hookState,'Frames: '+frames,'Injections: '+injected,'Native calls: '+nativeCalls,'Native: '+nativeState,'Attempts for current activity: '+attempts+'/3','Automatic publishing: on','Publishing enabled: '+Boolean(s.publish),'Paused: '+paused,'Privacy: '+authState,'Account automatically detected: '+accountOK(),'Pending operations: '+[...pending.keys()].map(k=>k+' ('+Math.floor((Date.now()-pendingSince.get(k))/1000)+'s)').join(', '),'Clear pending: '+(sent!=='clear'&&!ready()),'Desired activity matches last injected: '+(Boolean(ready())&&desiredKey()===sent),'Application: '+(!applicationReady()?'Invalid or changed; reload required':APP===DEFAULT_APP?'Default':'Custom'),'License: GPL-3.0-or-later; no warranty','Version: 0.4.4'].join('\n')});
  }
  try{removeCommand=phoenix.commands.register({name:'lastfm-nowplaying',description:'Show current track locally',execute:()=>{phoenix.ui.toast(track?track.name+' — '+track.artist:pollState);}});}catch(_){}
  phoenix.onUnload(()=>{
    const needsClear=sent!=='clear';const canClear=accountOK()&&lastOwner===account&&!nativeBusy&&!pending.has('native')&&!pending.has('me');
    alive=false;epoch++;authEpoch++;activity=null;track=null;privacyAllowed=false;cache.clear();
    // Isolate cleanup failures so one failed remover cannot skip the rest or clearing.
    for(const remove of [removeHook,removeCommand,...eventRemovers.splice(0)]){
      try{if(typeof remove==='function')remove();}catch(_){}
    }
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
  if(desktop&&typeof removeHook==='function') {
    runLoop(async()=>{
      if(activePreferences&&!samePreferences(activePreferences)){track=null;cache.clear();reset();}
      if(Date.now()>=due)await poll();
    },()=>{
      activity=null; checked=0; pollState='Polling error; retrying';
    });
    runLoop(verifyAuth,()=>{
      privacyAllowed=false; privacyAt=0; epoch++; activity=null; track=null; checked=0; authState='Privacy check error; retrying';
    });
    runLoop(publish,()=>{nativeState='Publishing error; retrying';});
  } else {
    pollState=desktop?'Presence hook unavailable; no network polling':'Desktop publishing only; no network polling';
  }
})();
