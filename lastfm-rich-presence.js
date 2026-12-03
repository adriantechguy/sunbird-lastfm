// @description Display your Last.fm listening activity on Discord with automatic Rich Presence and album artwork.
// @version 1.2.2
// @author Community
// @enabled false
// @permissions http discord hooks
// @warning Unofficial modified client; Discord may enforce its terms. Requires verified activity sharing and rights to display artwork. Clear before uninstalling.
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
  const DEFAULT_INTERVAL='15';
  const ACTIVITY_RECHECK_MS=60000;
  const cache=new Map();
  let cacheGeneration=0;
  let alive=true, epoch=0, due=0, failures=0;
  let track=null, activity=null, checked=0, sent='clear', activePreferences=null;
  let activityKey='clear', builtAt=0, builds=0;
  let idleSince=0, lastSuccessAt=0, artWanted=null, artBusy=false, publishAfter=0;
  let timerMode='Waiting for track', timerSeed=null, pauseSnapshot=null;
  let lastNativeAt=0, lastNativeTrack=0, lastNativeSucceeded=false, gatewayHidden=false;
  let recordingGeneration=0, activityGeneration=0, lastClock=Date.now();
  let loopTicks=0, pauseUntil=0, conflictUntil=0, conflictKind='', cacheHits=0, cacheMisses=0, cachePurged=0, nextSweep=0;
  let attemptKey='', attempts=0, nextSend=0, lastNativeWasClear=false;
  let frames=0, injected=0, nativeCalls=0, polls=0;
  let pollState='Waiting', nativeState='Waiting', artState='Waiting';
  let imageState='Waiting', proxyState='Waiting', hookState='Waiting', logoState='Not checked';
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
  const validId=v=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v)&&(v.length<20||v<='18446744073709551615');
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
  function forgetListening(){timerSeed=null;activePreferences=null;track=null;activity=null;activityKey='clear';checked=0;lastSuccessAt=0;timerMode='Waiting for track';idleSince=0;builtAt=0;artWanted=null;publishAfter=0;cacheGeneration++;cache.clear();pollState='Waiting for fresh listening data';artState=imageState=proxyState='Not checked';logoState='Not checked';}
  // Authorization and local listening retention are separate from native clearing.
  const visibleStatus=v=>['online','idle','dnd'].includes(v);
  const genericMode=()=>s.privacyMode!==false; // malformed opt-out fails private
  function invalidatePrivacy() {
    authEpoch++;
    epoch++;
    privacyAt=0;
    privacyAllowed=false;
    forgetListening();
    authDue=0;
    due=0;
    authState='Rechecking';
  }
  function blockOwner(){invalidateAuth();identityConflict=true;lastNativeSucceeded=false;authState='Blocked: signed-in account mismatch or unavailable';}
  function invalidateAuth() {
    cancelTimedPause();
    invalidatePrivacy();
    lastNativeSucceeded=false;
    account='';
    accountAt=identityAt=0;
    activity=null;
    checked=0;
    due=0;
  }
  function cancelTimedPause(){pauseUntil=0;pauseSnapshot=null;}
  function reset(){if(!alive)return;cancelTimedPause();epoch++;forgetListening();conflictUntil=0;conflictKind='';due=0;attemptKey='';attempts=0;failures=0;}
  function securityReset(){reset();invalidateAuth();}
  function stop(){if(!alive)return;cancelTimedPause();paused=true;savePause();reset();clearRequested=sent!=='clear';phoenix.ui.toast('Publishing paused. Verify clearing before uninstalling.');}
  function resume(){if(!alive)return;if(!applicationReady()){phoenix.ui.toast('Set a valid application ID and reload the plugin before resuming.');return;}if(s.publish!==true){phoenix.ui.toast('Enable Publish Rich Presence first.');return;}cancelTimedPause();paused=false;savePause();clearRequested=false;securityReset();phoenix.ui.toast('Rechecking account and activity privacy');}
  function pauseTemporarily(){
    const minutes=['15','30','60'].includes(s.pauseDuration)?Number(s.pauseDuration):15;
    if(!alive||!enabled())return;
    stop();pauseSnapshot=preferences();pauseUntil=Date.now()+minutes*60000;
    phoenix.ui.toast('Temporarily paused for '+minutes+' minutes. Reloading leaves publishing paused.');
  }
  function checkPause(){
    if(!pauseUntil)return;
    // The snapshot exists only for an active temporary pause. Detect silent edits
    // even while ordinary listening preferences have been purged.
    if(!alive||!paused||!samePreferences(pauseSnapshot)||!applicationReady()){cancelTimedPause();return;}
    if(Date.now()>=pauseUntil){cancelTimedPause();if(s.publish===true&&credentialsReady(cfg()))resume();}
  }
  async function forgetCredentials(){
    // The host's documented secret fields are read-only. Do not claim deletion.
    if(!alive)return;stop();activePreferences=null;invalidatePrivacy();
    await phoenix.ui.showSheet({title:'Remove saved credentials',text:'Publishing is paused and listening caches have been cleared. Verify Discord presence has disappeared. Open the Last.fm username and API key settings, erase both values and save each field. Disable Publish Rich Presence. Uninstall if desired; host backups and logs may remain. Revoke the API key at Last.fm if needed. This action does not erase Sunbird settings or previously sent data.'});
  }
  function publishingChanged(value){if(value===true)resume();else stop();}
  const sw=(title,value,description,onChange=reset)=>({type:'switch',title,default:value,description,onChange});
  const tx=(title,value,description,onChange=reset)=>({type:'text',title,default:value,description,onChange});
  const secret=(title,description)=>({type:'secret',title,description,default:'',onChange:()=>{securityReset();}});
  const button=(title,onPress)=>({type:'button',title,onPress});
  // External destinations are fixed and opened only after an explicit user action.
  function openExternal(url,label){
    if(!alive)return;
    try{if(typeof phoenix.ui.openUrl==='function'){phoenix.ui.openUrl(url);return;}}catch(_){}
    try{if(typeof phoenix.ui.copy==='function'){phoenix.ui.copy(url);phoenix.ui.toast(label+' URL copied. Open it in your browser.');return;}}catch(_){}
    try{phoenix.ui.toast('Open '+url+' in your browser.');}catch(_){}
  }
  function createApiKey(){openExternal('https://www.last.fm/api/account/create','Last.fm API creation');}
  function viewGitHub(){openExternal('https://github.com/adriantechguy/sunbird-lastfm','GitHub repository');}
  function viewPrivacy(){openExternal('https://github.com/adriantechguy/sunbird-lastfm/blob/0c27fd40de9b04d730d87e1634818fc9706d6031/PRIVACY.md','Privacy policy');}
  const sel=(title,value,options,description,onChange=reset)=>({type:'select',title,default:value,description,options:options.map(([value,label])=>({value,label})),onChange});
  // SETTINGS AND USER CONTROLS — retain preference keys across upgrades.
  const s=phoenix.settings.define({
    // Account setup
    username:secret('Last.fm username','The account whose listening activity you want to display.'),
    apiKey:secret('Last.fm API key','Use your own key; recent-track reads require active Pro for the key owner.'),
    createApiKey:{type:'button',title:'Create API key',description:'Opens the official Last.fm API account page.',onPress:createApiKey},

    // Publishing controls
    publish:{type:'switch',title:'Publish Rich Presence',default:false,description:'Share listening activity and available album artwork on Discord. Enable only for content you are authorized to display.',onChange:publishingChanged},
    stop:button('Pause and clear presence',stop),
    resume:button('Resume publishing',resume),
    pauseDuration:sel('Temporary pause duration','15',[['15','15 minutes'],['30','30 minutes'],['60','1 hour']]),
    temporaryPause:button('Pause temporarily',pauseTemporarily),
    interval:sel('Refresh interval',DEFAULT_INTERVAL,INTERVALS.map(v=>[v,v+' seconds']),'How often to check Last.fm. Privacy checks run separately.'),
    adaptivePolling:sw('Adaptive idle polling',false,'When idle, gradually checks less often (up to 120 seconds). Resuming music may take longer to detect.'),
    hideWithMusic:sw('Hide with other music',true,'Do not replace an existing listening activity.'),
    hideWithActivity:sw('Hide with other activity',false,'Hide when another non-custom activity is present.'),

    // Appearance and links
    privacyMode:sw('Generic listening privacy mode',false,'Share only a generic listening indicator; no song, artist, album, artwork, profile, or timer. Last.fm is still queried.'),
    format:sel('Activity heading','song-first',[['song-first','Song - artist'],['artist-first','Artist - song'],['song','Song'],['artist','Artist'],['album','Album'],['service','Last.fm'],['custom','Custom']],undefined,appearanceReset),
    customName:tx('Custom heading','{title} - {artist}','Used with the Custom heading option. Variables: {title}, {artist}, {album}.',appearanceReset),
    display:sel('Member list display','name',[['name','Heading'],['artist','Artist'],['track','Song']],undefined,appearanceReset),
    listening:sw('Listening status',true,'Show Listening to rather than Playing.',appearanceReset),
    elapsed:sw('Elapsed timer',true,'Approximate elapsed time; estimates short observed transitions between polls. Pauses, seeks and repeats may not be detected.'),
    shareArtwork:{type:'switch',title:'Share album covers',default:true,description:'When enabled, public Last.fm cover URLs are sent to Discord for image proxying. Disable for logo-only or text-only presence.',onChange:reset},
    showLogo:sw('Application logo',true,'Use an authorized app logo when album art is unavailable, or as a small icon.',appearanceReset),
    clickable:sw('Clickable track details',true,'Link track, artist and album metadata to Last.fm.'),
    trackLink:sw('Descriptive track button',false,'Use View track on Last.fm instead of the standard attribution button.'),
    shareProfile:sw('Share Last.fm profile',false,'Adds a public profile link and reveals your Last.fm username.'),

    // Advanced and support
    applicationId:{type:'secret',title:'Discord application ID (optional)',default:'',description:'Public application ID; blank uses the default. Clear old presence and reload after editing.',onChange:applicationChanged},
    logoAssetId:{type:'text',title:'Logo asset ID (optional)',default:'',description:'Public numeric Rich Presence asset ID, verified against the asset list of the selected application before use. Leave blank for automatic lookup.',onChange:appearanceReset},
    refresh:button('Refresh and clear artwork cache',()=>{reset();authDue=0;}),
    diagnostics:button('Diagnostics',()=>{void report().catch(()=>phoenix.log.warn('Last.fm diagnostics unavailable'));}),
    connectionStatus:button('Connection status',()=>{void showConnectionStatus().catch(()=>phoenix.log.warn('Last.fm connection status unavailable'));}),
    preview:button('Preview presence (sample)',()=>{void previewPresence().catch(()=>phoenix.log.warn('Last.fm preview unavailable'));}),
    forgetCredentials:button('Remove credentials (guided)',()=>{void forgetCredentials().catch(()=>phoenix.log.warn('Last.fm reset guide unavailable'));}),
    copyDiagnostics:{type:'button',title:'Copy safe diagnostics',description:'Copies a local report without usernames, keys, account IDs, URLs, track names or listening history.',onPress:()=>{void copySafeDiagnostics().catch(()=>phoenix.log.warn('Last.fm diagnostic export unavailable'));}},
    privacyPolicy:{type:'button',title:'Privacy policy',description:'Data handling, disclosure and removal instructions.',onPress:viewPrivacy},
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
  function pollInterval(){
    if(s.adaptivePolling!==true||!idleSince)return interval();
    const idle=Math.max(0,Date.now()-idleSince);
    const adaptive=idle>=900000?120000:idle>=300000?60000:idle>=60000?30000:15000;
    return Math.max(interval(),adaptive);
  }
  const cfg=()=>({user:typeof s.username==='string'?s.username.trim():'',key:typeof s.apiKey==='string'?s.apiKey.trim():''});
  const credentialsReady=c=>/^[A-Za-z0-9_-]{1,64}$/.test(c.user)&&/^[a-f0-9]{32}$/i.test(c.key);
  const preferences=()=>[s.publish,s.username,s.apiKey,s.shareProfile,s.clickable,s.showLogo,s.logoAssetId,s.trackLink,s.elapsed,s.format,s.customName,s.display,s.listening,s.interval,s.adaptivePolling,s.shareArtwork,s.hideWithMusic,s.hideWithActivity,s.privacyMode,s.applicationId,s.pauseDuration];
  function samePreferences(snapshot){
    if(!snapshot)return false;
    try{return preferences().every((v,i)=>v===snapshot[i]);}catch(_){return false;}
  }
  // Only these appearance indices may preserve a short-lived timing seed.
  // All other preference edits, including elapsed/profile/artwork sharing, purge it.
  const cosmeticIndices=new Set([5,6,9,10,11,12]);
  function appearanceReset(){
    if(!alive)return;
    let seed=null;
    const now=Date.now(), next=preferences();
    if(allowed()&&!genericMode()&&activePreferences&&next.every((v,i)=>cosmeticIndices.has(i)||v===activePreferences[i])){
      const candidate=timerSeed|| (track&&{name:track.name,artist:track.artist,start:track.start,observedAt:lastSuccessAt,mode:timerMode});
      if(candidate&&freshTime(candidate.observedAt,interval()+10000)&&Number.isSafeInteger(candidate.start)&&candidate.start>0&&candidate.start<=now)seed=candidate;
    }
    reset();
    if(seed){timerSeed=seed;activePreferences=next;}
  }
  const enabled=()=>alive&&desktop&&typeof removeHook==='function'&&s.publish===true&&!paused&&applicationReady();
  const bound=()=>sessionAccount;
  const freshTime=(ts,ttl)=>ts>0&&Date.now()>=ts&&Date.now()-ts<=ttl;
  const accountOK=()=>validId(bound()) && account===bound()
    && !identityConflict && freshTime(accountAt,AUTH.ownerTTL);
  const allowed=()=>enabled() && !gatewayHidden && accountOK()
    && freshTime(identityAt,AUTH.identityTTL) && privacyAllowed
    && freshTime(privacyAt,AUTH.privacyTTL);
  const ready=()=>allowed()&&samePreferences(activePreferences)&&activity&&freshTime(checked,Math.max(45000,2*interval()+10000))?activity:null;
  // Local displays must obey the same freshness and settings boundary as publication.
  function localTrack(){if(genericMode())return ready()?{name:'Listening to music',artist:''}:null;return ready()?track:null;}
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
  function deferRate(lane,delay){if(!alive)return;rateUntil.set(lane,Math.max(rateUntil.get(lane)||0,Date.now()+delay));}
  async function checkedResponse(r,lane){
    if(r.status===429){
      let delay=120000;
      // A stalled response body must not delay the minimum cooldown.
      deferRate(lane,delay);
      try{const j=await jsonBody(r,lane);const sec=typeof j?.retry_after==='number'?j.retry_after:typeof j?.retry_after==='string'&&/^\d+(?:\.\d+)?$/.test(j.retry_after)?Number(j.retry_after):NaN;if(Number.isFinite(sec)&&sec>0)delay=Math.max(delay,Math.min(sec,86400)*1000);if(j?.global===true&&['identity','settings','proxy','named'].includes(lane))deferRate('discord-global',delay);}catch(_){}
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
  // AUTHORIZATION — keep account ownership separate from permission to inject.
  // A fresh local owner check can permit clearing after a privacy error, but
  // a mismatched or unavailable owner must never authorize a native command.
  async function verifyAuth() {
    if(!desktop || authBusy || Date.now()<authDue) return;
    if(sent==='clear' && !clearRequested && (!enabled() || !credentialsReady(cfg()))) return;
    // Another authorized publication may be checking the local owner. Retry
    // without mistaking lane contention for a failed identity or privacy read.
    if(pending.has('me')){authDue=Date.now()+1000;return;}
    // Expired or backwards-clock authorization may not revive old listening data.
    if((accountAt&&!freshTime(accountAt,AUTH.ownerTTL))||(identityAt&&!freshTime(identityAt,AUTH.identityTTL))||(privacyAt&&!freshTime(privacyAt,AUTH.privacyTTL))){
      epoch++;forgetListening();privacyAllowed=false;privacyAt=identityAt=0;due=0;
    }
    authBusy=true;
    authDue=Date.now()+AUTH.local;
    const e=authEpoch;
    let expected=bound(),checkingOwner=false;
    const current=()=>alive && authEpoch===e && bound()===expected;
    try {
      checkingOwner=true;
      const me=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      checkingOwner=false;
      if(!current()) return;
      if(!validId(me?.id) || (expected && me.id!==expected)) {
        blockOwner();
        authState=validId(me?.id)?'Account changed; reload plugin to use another account':'Blocked: signed-in account unavailable';
        return;
      }
      if(!expected) { sessionAccount=me.id; expected=me.id; }
      account=expected;
      accountAt=Date.now();
      // A previously mismatched REST identity must still be verified before clearing.
      if(identityConflict&& !enabled()){
        const id=await bounded('identity',()=>requestJSON('identity',()=>phoenix.discord.get('/users/@me')));
        if(!current())return;
        if(id?.id!==expected)throw Error('Account mismatch');
        identityAt=Date.now();identityConflict=false;
      }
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
      // A negative response can revoke permission immediately, without waiting
      // for the second owner lookup. Only a positive response needs that check.
      if(gatewayHidden||p?.show_current_game!==true||!visibleStatus(p?.status)){
        invalidatePrivacy();privacyAt=Date.now();authDue=Date.now()+AUTH.local;
        authState=gatewayHidden?'Blocked: hidden or unsupported gateway status':'Blocked: activity sharing off or unknown';return;
      }
      if(pending.has('me')){authDue=Date.now()+1000;return;}
      checkingOwner=true;
      const again=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      checkingOwner=false;
      if(!current()) return;
      if(again?.id!==expected) {
        blockOwner();return;
      }
      const wasAllowed=privacyAllowed;
      accountAt=Date.now();
      privacyAt=Date.now();
      privacyAllowed=!gatewayHidden && p?.show_current_game===true && visibleStatus(p?.status);
      authFailures=0;
      if(!privacyAllowed){epoch++; forgetListening();}
      if(privacyAllowed && !wasAllowed) due=0;
      authState=privacyAllowed?'Verified: activity sharing enabled':gatewayHidden?'Blocked: invisible or offline gateway status':'Blocked: activity sharing off or unknown';
    } catch (_) {
      if(current()) {
        // The local account timestamp expires independently; never refresh it
        // from an HTTP response or assume a timed-out identity call succeeded.
        if(checkingOwner)blockOwner();else invalidatePrivacy();
        authState=checkingOwner?'Blocked: owner check failed or timed out':'Blocked: privacy or identity check failed';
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
      ready:()=>{gatewayHidden=false;invalidateAuth();},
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
  // Compare serialized activity only at build time; store opaque publication markers.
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
  function readCache(k){const old=cache.get(k);if(!old)return null;if(old.until<=Date.now()){cache.delete(k);cachePurged++;return null;}cache.delete(k);cache.set(k,old);return old;}
  function sweepCache(){if(Date.now()<nextSweep)return;nextSweep=Date.now()+60000;for(const [k,v] of cache){if(v.until<=Date.now()){cache.delete(k);cachePurged++;}}}
  async function cached(k,fn,ttl=value=>value?3600000:60000,current=()=>true){
    if(!current())return;
    const old=readCache(k);if(old){cacheHits++;return old.value;}cacheMisses++;
    const e=epoch,g=cacheGeneration;let value;try{value=await fn();}catch(_){}
    // A purge can happen independently of an authorization epoch, e.g. on an API failure.
    if(alive&&e===epoch&&g===cacheGeneration&&current()){if(!cache.has(k)&&cache.size>=100)cache.delete(cache.keys().next().value);cache.set(k,{value,until:Date.now()+ttl(value)});}
    return value;
  }
  async function api(c,current){
    const query=Object.entries({method:'user.getrecenttracks',format:'json',api_key:c.key,user:c.user,limit:'1'}).map(([k,v])=>enc(k)+'='+enc(v)).join('&');
    return bounded('api',async()=>{
      if(!current())throw Error('Preferences or authorization changed');
      const j=await requestJSON('api',()=>phoenix.fetch(API+'?'+query,{headers:{'User-Agent':'Sunbird-Lastfm/1.2.2 (https://github.com/adriantechguy/sunbird-lastfm)'}}));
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
    const privateMode=genericMode();
    imageState=privateMode?'Hidden by privacy mode':describeImages(r.image);
    return {name,artist,album,images:privateMode?[]:imageCandidates(r.image),start:Date.now(),trackPath:canonicalTrackPath(r.url)||'/music/'+part(artist)+'/_/'+part(name)};
  }
  // ARTWORK — resolve only validated URLs/assets, under current authorization.
  async function proxy(url,current){
    if(!cover(url))return;
    const existing=readCache('proxy:'+url);
    if(existing&&existing.until>Date.now()){cacheHits++;proxyState=existing.value?'Resolved (cached)':'Unavailable (cached)';return existing.value;}
    // A busy lane is not a failed image. Avoid negative-caching an untried cover.
    if(pending.has('proxy')||Date.now()<(rateUntil.get('proxy')||0)||Date.now()<(rateUntil.get('discord-global')||0)){proxyState='Proxy pending or rate limited';return;}
    return cached('proxy:'+url,async()=>{
      try{
        if(!allowed())return;
        const data=await bounded('proxy',()=>{
          if(!current())throw Error('Sharing disabled');
          return requestJSON('proxy',()=>phoenix.discord.post('/applications/'+APP+'/external-assets',{urls:[url]}));
        });
        if(!current())return;
        const x=Array.isArray(data)?data.find(i=>i?.url===url)||(data.length===1&&data[0]?.url==null?data[0]:null):null;
        const p=x?.external_asset_path;
        if(typeof p==='string'&&p.length<=1024&&p.slice(p.indexOf('/https/')+7)===url.slice(8)&&/^external\/[A-Za-z0-9_-]+\/https\/[A-Za-z0-9._/-]+$/.test(p)){proxyState='Resolved';return 'mp:'+p;}
        proxyState='Unexpected proxy response';
      }catch(err){if(current())proxyState=err instanceof RequestFailure?'Proxy '+err.code:'Proxy request failed';}
    },undefined,current);
  }
  const logoId=()=>typeof s.logoAssetId==='string'&&validId(s.logoAssetId.trim())?s.logoAssetId.trim():undefined;
  async function named(current){
    const existing=readCache('named');if(existing){cacheHits++;return existing.value;}
    if(pending.has('named')||Date.now()<(rateUntil.get('named')||0)||Date.now()<(rateUntil.get('discord-global')||0))return;
    return cached('named',async()=>{
      const j=await bounded('named',()=>{if(!current())throw Error('Preferences or authorization changed');return requestJSON('named',()=>phoenix.fetch('https://discord.com/api/v10/oauth2/applications/'+APP+'/assets'));});if(!current()||!Array.isArray(j))return;
      const assets=new Map(),ids=new Set();
      for(const x of j.slice(0,300))if(typeof x?.name==='string'&&validId(x.id)){assets.set(x.name.toLowerCase(),x.id);ids.add(x.id);}
      const first=names=>names.map(name=>assets.get(name)).find(Boolean);
      // Only resolve assets belonging to the configured application. Never borrow another app's ID.
      const result=Object.create(null);
      result['music-large']=first(['music-large','lastfm-large','last.fm-large','lastfm','last.fm','logo','icon']);
      result['music-small']=first(['music-small','lastfm-small','last.fm-small']);result.ids=ids;
      return result;
    },value=>!value?60000:value['music-large']&&value['music-small']?3600000:300000,current);
  }
  function baseActivity(t,c){
    if(genericMode())return {application_id:APP,name:'Music',details:'Listening to music',type:2,flags:1,status_display_type:0,buttons:['Last.fm'],metadata:{button_urls:[ROOT+'/']}};
    const names={'song-first':t.name+' - '+t.artist,'artist-first':t.artist+' - '+t.name,song:t.name,artist:t.artist,album:t.album||t.name,service:'Last.fm'};
    const heading=s.format==='custom'?String(s.customName||'').slice(0,512).replace(/\{(title|artist|album)\}/g,(_,k)=>({title:t.name,artist:t.artist,album:t.album})[k]):names[s.format];
    const a={application_id:APP,name:clean(heading)||'Last.fm',details:t.name,state:t.artist,type:s.listening===true?2:0,flags:1,status_display_type:s.display==='artist'?1:s.display==='track'?2:0};
    const artistUrl=ROOT+'/music/'+part(t.artist),trackUrl=ROOT+t.trackPath;
    if(s.elapsed===true&&Number.isSafeInteger(t.start)&&t.start>0&&t.start<=Date.now())a.timestamps={start:t.start};
    if(s.clickable===true){if(trackUrl.length<=512)a.details_url=trackUrl;if(artistUrl.length<=512)a.state_url=artistUrl;}
    const links=[];
    if(s.shareProfile===true)links.push(['Last.fm profile',ROOT+'/user/'+enc(c.user)]);
    // Always attribute the catalogue data without revealing the user's profile.
    // Fall back to artist or homepage only if the more specific URL is too long.
    links.push([s.trackLink===true?'View track on Last.fm':'Last.fm',trackUrl.length<=512?trackUrl:artistUrl.length<=512?artistUrl:ROOT+'/']);
    const valid=links.filter(([,url])=>url.length<=512&&url.startsWith(ROOT+'/'));
    a.buttons=valid.map(([label])=>label);a.metadata={button_urls:valid.map(([,url])=>url)};
    if(containsKey(a,c.key))throw Error('Unexpected credential in activity');
    return a;
  }
  async function enrichActivity(base,t,current){
    if(!current())return null;
    const a={...base};
    const artistUrl=ROOT+'/music/'+part(t.artist);
    let image;
    const images=s.shareArtwork===true?t.images:[];
    if(s.shareArtwork!==true)proxyState='Album covers disabled';
    else if(!images.length)proxyState='No valid API cover';
    for(const url of images){
      if(!current())return null;
      image=await proxy(url,current);
      if(!current())return null;
      if(image)break;
      // Never issue a fallback request while the original is outstanding or rate-limited.
      if(pending.has('proxy')||Date.now()<(rateUntil.get('proxy')||0)||Date.now()<(rateUntil.get('discord-global')||0))break;
    }
    if(!current())return null;
    const requested=s.showLogo===true?logoId():undefined;
    const logos=s.showLogo===true?await named(current):null;
    const manual=requested&&logos?.ids?.has(requested)?requested:undefined;
    if(!current())return null;
    const fallback=manual||logos?.['music-large']||logos?.['music-small'];
    const small=manual||logos?.['music-small']||logos?.['music-large'];
    logoState=s.showLogo!==true?'Disabled':manual?'Manual asset ID verified':requested&&!manual?'Manual asset not verified; using available fallback':fallback?'Application asset resolved':'No matching asset; upload an authorized music-large or lastfm logo';
    const large=image||fallback;
    if(large){a.assets={large_image:large,large_text:t.album||'Last.fm'};if(s.clickable===true&&t.album&&(artistUrl+'/'+part(t.album)).length<=512)a.assets.large_url=artistUrl+'/'+part(t.album);if(image&&small){a.assets.small_image=small;a.assets.small_text='Last.fm';if(s.shareProfile===true)a.assets.small_url=ROOT+'/user/'+enc(cfg().user);}}
    artState=s.shareArtwork!==true?(large?'Album covers disabled; application icon':'Album covers disabled'):image?'Actual cover resolved':!images.length?(large?'No valid API cover; application icon':'No valid API cover'):large?'Cover proxy unavailable; application icon':'Cover proxy unavailable';
    if(containsKey(a,cfg().key))throw Error('Unexpected credential in activity');
    return a;
  }
  function commitActivity(next){
    // Publication markers are opaque generations, not serialized listening history.
    const unchanged=next&&activity&&JSON.stringify(next)===JSON.stringify(activity);
    if(!unchanged)activityKey=next?'activity-'+(++activityGeneration):'clear';
    activity=next;
  }
  // Last.fm does not supply reliable live position. Album, URL and artwork
  // corrections alone should not restart the timer for the same artist/title.
  const sameRecording=(a,b)=>Boolean(a&&b&&a.name===b.name&&a.artist===b.artist&&a.start===b.start);
  // PLAYBACK — estimate transitions without additional requests.
  function estimateTiming(t,sample){
    const gap=sample-lastSuccessAt;
    const consecutive=lastSuccessAt>0&&gap>=0&&gap<=interval()+10000;
    if(consecutive&&track&&t.name===track.name&&t.artist===track.artist&&Number.isSafeInteger(track.start)&&track.start>0&&track.start<=sample){t.start=track.start;return;}
    // Only estimate a start for a short, directly observed transition. After
    // a long idle gap, outage, reset or first observation, use detection time.
    const midpoint=consecutive&&gap>0&&gap<=30000;
    t.start=midpoint?Math.round(lastSuccessAt+gap/2):sample;
    timerMode=midpoint?'Estimated between polls':'Since detection';
  }
  // At most one enrichment worker and one latest queued request. The polling
  // and privacy loops never await artwork; stale results cannot be committed.
  // Construct the artwork guard outside poll's credential-bearing scope.
  function artworkGuard(e,t){return ()=>alive&&e===epoch&&allowed()&&samePreferences(activePreferences)&&sameTrack(t,track)&&t.start===track?.start&&Boolean(ready());}
  function queueArtwork(base,t,current){
    artWanted={base,t,current};
    pumpArtwork();
  }
  function pumpArtwork(){
    if(artBusy||!alive||!artWanted)return;
    artBusy=true;
    void(async()=>{
      while(alive&&artWanted){
        const job=artWanted;artWanted=null;
        if(!job.current())continue;
        try{
          const next=await enrichActivity(job.base,job.t,job.current);
          if(next&&job.current()){commitActivity(next);publishAfter=0;}
        }catch(_){if(job.current()){artState='Artwork unavailable';publishAfter=0;}}
      }
    })().catch(()=>{}).finally(()=>{artBusy=false;if(alive&&artWanted)pumpArtwork();});
  }
  async function poll(){
    const snapshot=preferences(),c=cfg(),e=epoch;
    const current=()=>alive&&e===epoch&&allowed()&&samePreferences(snapshot);
    due=Date.now()+interval();
    // Observe settings even when disabled or not configured, including silent edits.
    activePreferences=snapshot;
    if(!applicationReady()){forgetListening();pollState='Application ID invalid or changed; clear and reload';return;}
    if(!desktop || paused || s.publish!==true) {
      forgetListening();
      pollState=desktop?'Publishing paused or disabled':'Desktop publishing only';
      return;
    }
    if(!credentialsReady(c)){forgetListening();pollState='Invalid or missing credentials';return;}
    if(!allowed()) {
      due=Date.now()+1000;
      pollState='Waiting for activity authorization';
      return;
    }
    const rate=rateUntil.get('api')||0;
    if(Date.now()<rate){due=rate;pollState='Last.fm rate limited; waiting to retry';return;}
    polls++;
    try{
      const j=await api(c,current);observeClock();if(!current())return;
      let t=parse(j);if(containsKey(t,c.key))throw Error('Unexpected credential in track');
      // Generic mode needs only the fact of playback, not retained catalogue metadata.
      if(t&&genericMode())t={name:'Listening to music',artist:'',album:'',images:[],trackPath:'/',start:Date.now()};
      const sample=Date.now();
      const seed=timerSeed;timerSeed=null;
      if(t){if(genericMode()){t.start=track?.name===t.name?track.start:sample;timerMode='Hidden';}
        else if(seed&&freshTime(seed.observedAt,interval()+10000)&&seed.start<=sample&&t.name===seed.name&&t.artist===seed.artist){t.start=seed.start;timerMode=seed.mode;}
        else estimateTiming(t,sample);}
      lastSuccessAt=sample;
      if(!t){timerMode='Nothing playing';commitActivity(null);track=null;checked=0;artWanted=null;publishAfter=0;if(!idleSince)idleSince=Date.now();due=Date.now()+pollInterval();pollState='Nothing currently playing';failures=0;return;}
      idleSince=0;
      if(!sameRecording(t,track))recordingGeneration++;
      const changed=!activity||!sameTrack(t,track)||t.start!==track?.start;
      const rebuild=changed||Date.now()-builtAt>=ACTIVITY_RECHECK_MS;
      track=t;activePreferences=snapshot;checked=Date.now();failures=0;pollState='Now playing found';
      if(rebuild){
        const base=baseActivity(t,c),needsArtwork=!genericMode()&&(s.shareArtwork===true&&t.images.length>0||s.showLogo===true);
        builtAt=Date.now();builds++;
        if(changed){commitActivity(base);publishAfter=needsArtwork?Date.now()+3000:0;artState=needsArtwork?'Resolving artwork':'Artwork disabled';}
        if(needsArtwork){queueArtwork(base,t,artworkGuard(e,t));}
        else{commitActivity(base);publishAfter=0;artState='Artwork disabled';proxyState='Album covers disabled or unavailable';logoState='Disabled';}
      }
    }catch(err){
      if(!current())return;
      forgetListening();
      const code=err instanceof RequestFailure?err.code:'unknown';
      const messages={access:'Last.fm access denied; check username, API key and key owner Pro subscription',rate:'Last.fm rate limited; waiting to retry',service:'Last.fm temporarily unavailable; retrying',timeout:'Last.fm request timed out; retrying',oversize:'Last.fm response too large',invalid:'Last.fm returned invalid JSON',redirect:'Last.fm returned an unexpected redirect',http:'Last.fm request failed'};
      pollState=messages[code]||'Last.fm request failed';
      const backoff=Math.min(300000,interval()*2**Math.min(++failures,5));
      const jitter=code==='access'||code==='rate'?0:Math.floor(Math.random()*Math.min(2000,backoff/10));
      due=Math.max(Date.now()+(code==='access'?300000:Math.min(300000,backoff+jitter)),rateUntil.get('api')||0);
    }
  }
  if(desktop&&typeof phoenix.gateway?.onSend==='function'){
    try{removeHook=phoenix.gateway.onSend(3,p=>{
      if(!alive)return;
      observeClock();
      frames++;
      const supported=visibleStatus(p?.status)&&Array.isArray(p?.activities);
      if(!supported&&!gatewayHidden){gatewayHidden=true;invalidatePrivacy();authState='Blocked: hidden or unsupported gateway status';}
      else if(supported&&gatewayHidden){gatewayHidden=false;invalidatePrivacy();}
      if(!p||!Array.isArray(p.activities)){hookState='Unsupported frame';return;}
      const a=ready(),other=p.activities;
      const conflict=other.some(x=>x?.application_id===APP)?'Same application':s.hideWithMusic!==false&&other.some(x=>x?.type===2)?'Other music':s.hideWithActivity!==false&&other.some(x=>x?.type!==4)?'Other activity':'';
      conflictKind=conflict;conflictUntil=conflict?Date.now()+60000:0;
      if(!a||!visibleStatus(p.status)||conflict){if(accountOK()&&(!lastOwner||lastOwner===account)&&!other.some(x=>x?.application_id===APP)){sent='clear';clearRequested=false;}hookState='Passed native activities unchanged';return;}
      sent=activityKey;lastOwner=account;injected++;hookState='Last.fm injected';return {...p,activities:[...other,a]};
    });hookState='Registered';}catch(_){hookState='Registration failed';}
  }
  // PUBLICATION — the identity lane is shared with verifyAuth so stalled reads do not spawn
  // more native work. Retry both publication and clearing at a bounded pace.
  async function publish() {
    if(!alive || nativeBusy || !desktop || typeof removeHook!=='function'
      || typeof phoenix.discord?.command!=='function') return;
    if(!accountOK() || (sent!=='clear' && lastOwner!==account)) {
      nativeState='Waiting for verified activity owner';
      return;
    }
    const wanted=desiredKey();
    if(wanted!=='clear'&&Date.now()<conflictUntil){nativeState='Waiting for other activity';return;}
    if(wanted!==attemptKey) { attemptKey=wanted; attempts=0; }
    if(wanted==='clear' && sent==='clear') { clearRequested=false; return; }
    // A clear may bypass the last publication cooldown once, but failed
    // clears and subsequent publications still observe normal retry pacing.
    const urgentClear=wanted==='clear' && sent!=='clear' && !lastNativeWasClear;
    // Faster updates only after an observed successful native injection, for
    // distinct tracks. Artwork-only changes and failed retries keep 30s pacing.
    const fastChange=lastNativeSucceeded&&wanted!=='clear'&&sent!=='clear'&&recordingGeneration!==lastNativeTrack&&Date.now()-lastNativeAt>=15000;
    if((Date.now()<nextSend&&!urgentClear&&!fastChange) || wanted===sent || (wanted!=='clear'&&Date.now()<publishAfter)) return;
    if(attempts>=3) {
      if(Date.now()<nextSend+270000) return;
      attempts=0;
    }
    if(pending.has('native') || pending.has('me')) {
      nativeState='Previous native operation still pending';
      return;
    }
    nativeBusy=true;
    const expected=bound(), e=authEpoch, generation=epoch;
    const before=frames, prev=injected;
    let ownerConfirmed=false;
    try {
      const me=await bounded('me',()=>phoenix.discord.me(),AUTH.local);
      if(alive&&e===authEpoch&&expected===bound()&&me?.id!==expected){blockOwner();return;}
      if(!alive || e!==authEpoch || !accountOK() || me?.id!==expected
        || expected!==bound() || (lastOwner && sent!=='clear' && account!==lastOwner)
        || desiredKey()!==wanted) return;
      ownerConfirmed=true;
      attempts++;
      nativeCalls++;
      lastNativeAt=Date.now();lastNativeTrack=recordingGeneration;lastNativeSucceeded=false;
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
      if(!alive||e!==authEpoch||generation!==epoch)return;
      lastNativeSucceeded=wanted!=='clear'&&frames>before&&injected>prev&&sent===wanted;
      nativeState=frames===before?'No outgoing frame':wanted==='clear'&&sent==='clear'
        ?'Clear frame observed':injected>prev&&sent===wanted?'Injection observed'
        :'Frame observed but desired activity not injected';
    } catch (_) {
      if(!alive||e!==authEpoch)return;
      if(!ownerConfirmed&&expected===bound()){blockOwner();nativeState='Native command or owner check failed';}
      else if(generation===epoch)nativeState='Native command or owner check failed';
    } finally {
      nativeBusy=false;
    }
  }
  // LOCAL DIAGNOSTICS — construct an allowlisted report; never sanitize a dump of settings or
  // serialize track data, account IDs, URLs, errors, or listening history.
  async function showConnectionStatus(){
    if(!alive)return;
    await phoenix.ui.showSheet({title:'Connection status',text:['Last.fm: '+pollState,'Credentials configured: '+credentialsReady(cfg()),'Discord owner verified: '+accountOK(),'Sharing authorization: '+authState,'Publication: '+nativeState,'Activity conflict: '+(conflictKind||'None observed'),'Note: injection means an outgoing frame was observed; remote delivery is not confirmed.'].join('\n')});
  }
  async function previewPresence(){
    if(!alive)return;
    const t={name:'Sample track',artist:'Sample artist',album:'Sample album',trackPath:'/music/Sample%20artist/_/Sample%20track',start:Date.now()};
    // No real credentials, API request, artwork lookup, or publication.
    const a=baseActivity(t,{user:'example',key:''});
    if(containsKey(a,cfg().key)){await phoenix.ui.showSheet({title:'Local sample presence preview',text:'The configured heading contains a credential. Remove it from Custom heading before previewing or publishing.'});return;}
    const generic=genericMode();
    await phoenix.ui.showSheet({title:'Local sample presence preview',text:['Sample only — not published','Heading: '+a.name,'Details: '+a.details,'Artist: '+(a.state||'Hidden'),'Artwork: '+(generic?'Hidden':s.shareArtwork===true?'Album cover if available':s.showLogo===true?'Application logo if available':'None'),'Buttons: '+a.buttons.join(', '),'Timer: '+(a.timestamps?'Approximate elapsed':'Hidden')].join('\n')});
  }
  function safeDiagnosticText(){
    const age=lastSuccessAt&&Date.now()>=lastSuccessAt?Date.now()-lastSuccessAt:null;
    const ageBand=age===null?'Not available':age<60000?'Under 1 minute':age<300000?'1–5 minutes':'Over 5 minutes';
    const retry=Date.now()<(rateUntil.get('api')||0)||(failures>0&&Date.now()<due)?'Backoff active':'No error backoff';
    const platform=['windows','macos','linux','ios','android'].includes(phoenix.platform)?phoenix.platform:'unknown';
    return ['Last.fm Rich Presence 1.2.2','Platform: '+platform,'Status: '+pollState,'Last successful refresh: '+ageBand,'Timer: '+(genericMode()||s.elapsed!==true?'Hidden':timerMode),'Retry: '+retry,'Artwork: '+(genericMode()?'Artwork disabled':artState),'Proxy: '+(genericMode()?'Hidden by privacy mode':proxyState),'Logo: '+(genericMode()?'Disabled':logoState),'Native: '+nativeState,'Privacy: '+authState,'Publishing enabled: '+(s.publish===true),'Paused: '+paused,'Adaptive polling: '+(s.adaptivePolling===true),'Album covers: '+(s.shareArtwork===true),'Generic privacy mode: '+(genericMode()),'Conflict: '+(conflictKind||'None observed'),'Temporary pause: '+Boolean(pauseUntil),'Poll count: '+polls,'Native commands: '+nativeCalls,'Cache hits: '+cacheHits,'Cache misses: '+cacheMisses,'Cache entries: '+cache.size,'Expired entries purged: '+cachePurged,'Scheduler iterations: '+loopTicks].join('\n');
  }
  async function copySafeDiagnostics(){
    if(!alive)return;
    const report=safeDiagnosticText();
    if(typeof phoenix.ui.copy==='function'){try{await phoenix.ui.copy(report);if(!alive)return;phoenix.ui.toast('Privacy-safe diagnostics copied. Review before sharing.');return;}catch(_){}}
    if(!alive)return;
    await phoenix.ui.showSheet({title:'Privacy-safe diagnostics',monospace:true,text:report});
  }
  async function report(){
    if(!alive)return;
    const local=localTrack();
    await phoenix.ui.showSheet({title:'Last.fm diagnostics',monospace:true,text:[pollState,'Track: '+(local?.name||'None'),'Artist: '+(local?.artist||'None'),'Polls: '+polls,'Activity builds: '+builds,'Effective poll interval: '+Math.round(pollInterval()/1000)+'s','Timer: '+(genericMode()||s.elapsed!==true?'Hidden':timerMode),'Scheduler iterations: '+loopTicks,'Cache entries: '+cache.size,'Cache hits: '+cacheHits,'Cache misses: '+cacheMisses,'Expired entries purged: '+cachePurged,'Conflict: '+(conflictKind||'None observed'),'Artwork: '+(genericMode()?'Artwork disabled':artState),'API images: '+(genericMode()?'Hidden by privacy mode':imageState),'Proxy: '+(genericMode()?'Hidden by privacy mode':proxyState),'Logo: '+(genericMode()?'Disabled':logoState),'Presence: '+hookState,'Frames: '+frames,'Injections: '+injected,'Native calls: '+nativeCalls,'Native: '+nativeState,'Attempts for current activity: '+attempts+'/3','Automatic publishing: on','Publishing enabled: '+Boolean(s.publish),'Paused: '+paused,'Privacy: '+authState,'Account automatically detected: '+accountOK(),'Pending operations: '+[...pending.keys()].map(k=>k+' ('+Math.floor((Date.now()-pendingSince.get(k))/1000)+'s)').join(', '),'Clear pending: '+(sent!=='clear'&&!ready()),'Desired activity matches last injected: '+(Boolean(ready())&&desiredKey()===sent),'Application: '+(!applicationReady()?'Invalid or changed; reload required':APP===DEFAULT_APP?'Default':'Custom'),'License: GPL-3.0-or-later; no warranty','Version: 1.2.2'].join('\n')});
  }
  try{removeCommand=phoenix.commands.register({name:'lastfm-nowplaying',description:'Show current track locally',execute:()=>{if(!alive)return;const local=localTrack();phoenix.ui.toast(local?local.name+(local.artist?' — '+local.artist:''):pollState);}});}catch(_){}
  phoenix.onUnload(()=>{
    const needsClear=sent!=='clear';const canClear=accountOK()&&lastOwner===account&&!nativeBusy&&!pending.has('native')&&!pending.has('me');
    alive=false;epoch++;authEpoch++;forgetListening();privacyAllowed=false;
    cancelTimedPause();pending.clear();pendingSince.clear();rateUntil.clear();
    // Isolate cleanup failures so one failed remover cannot skip the rest or clearing.
    for(const remove of [removeHook,removeCommand,...eventRemovers.splice(0)]){
      try{if(typeof remove==='function')remove();}catch(_){}
    }
    // Best effort only: the runtime may cancel async work on unload.
    if(needsClear&&canClear){try{Promise.resolve(phoenix.discord.command('publish_presence',{})).catch(()=>{});}catch(_){}}
    if(needsClear)phoenix.log.warn('Last.fm unloaded; verify remote activity cleared');
  });
  // Detect sleep/wake gaps and backwards wall-clock changes independently of
  // configured refresh intervals. Never reuse stale authorization or metadata.
  function observeClock(){
    const now=Date.now(),gap=now-lastClock;
    if(gap<0){
      // Preserve remaining rate-limit and native cooldown durations on rollback.
      for(const [lane,until] of rateUntil)rateUntil.set(lane,now+Math.max(0,until-lastClock));
      nextSend=now+Math.max(0,nextSend-lastClock);lastNativeSucceeded=false;
      conflictUntil=0;nextSweep=0;
    }
    lastClock=now;
    if(gap<0||gap>AUTH.ownerTTL){
      // A discontinuity cannot be used to expire a privacy pause early.
      // Keep the saved paused flag and require an explicit resume.
      invalidateAuth();lastNativeSucceeded=false;
    }
  }
  // A task exception must not permanently stop its loop. Use capped backoff;
  // if the host's sleep primitive itself fails, stop instead of spinning.
  function runLoop(task,onError,nextDelay) {
    void(async()=>{
      let failures=0;
      while(alive) {
        let delay=1000;
        try {
          loopTicks++;
          observeClock();
          await task();
          failures=0;
          delay=Math.max(1000,Math.min(5000,nextDelay()));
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
      checkPause();sweepCache();
      if(activePreferences&&!samePreferences(activePreferences))appearanceReset();
      if(timerSeed&&!freshTime(timerSeed.observedAt,interval()+10000))timerSeed=null;
      if(Date.now()>=due)await poll();
    },()=>{
      epoch++;forgetListening();pollState='Polling error; retrying';
    },()=>Math.min(enabled()?2000:5000,Math.max(1000,due-Date.now())));
    runLoop(verifyAuth,()=>{
      invalidatePrivacy();authState='Privacy check error; retrying';
    },()=>sent==='clear'&&!clearRequested&&(!enabled()||!credentialsReady(cfg()))?5000:Math.max(1000,authDue-Date.now()));
    runLoop(publish,()=>{nativeState='Publishing error; retrying';},()=>sent==='clear'&&!ready()?5000:desiredKey()===sent?2000:1000);
  } else {
    pollState=desktop?'Presence hook unavailable; no network polling':'Desktop publishing only; no network polling';
  }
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
