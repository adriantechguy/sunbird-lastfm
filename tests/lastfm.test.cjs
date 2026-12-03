// SPDX-License-Identifier: GPL-3.0-or-later
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','lastfm-rich-presence.js'),'utf8');
const ID='123456789012345678', OTHER='234567890123456789', APP='1577714413283049472';
const key='a'.repeat(32), img='https://lastfm-img.freetls.fastly.net/i/u/174s/'+ 'c'.repeat(32)+'.png';
const response=(body,status=200)=>({status,ok:status>=200&&status<300,text:()=>typeof body==='string'?body:JSON.stringify(body)});
function runtime(opts={}){
 let time=1000000, waiters=[], hook, unload, schema, settings, logs=[], calls=[], frames=[], handlers={}, lastReport='', nativeCount=0, meCount=0, resolveMe, resolveApi, resolveProxy, resolveNamed, nativeTimes=[], apiTimes=[], opened=[], copied=[], toasts=[];
 const state={id:ID,restId:ID,privacy:true,status:'online',song:'One',art:img,apiStatus:200,apiBody:null,apiHang:false,nativeHang:false,...opts};
 const p={platform:opts.platform||'windows',settings:{define(x){schema=x;settings=Object.fromEntries(Object.entries(x).filter(([k,v])=>v.type!=='button').map(([k,v])=>[k,v.default]));Object.assign(settings,{username:'test_user',apiKey:key,publish:true,shareProfile:true,trackLink:true,hideWithMusic:false,interval:'15'});Object.assign(settings,opts.settings||{});return settings;}},
 gateway:{ready:'ready',userUpdate:'user',userSettingsUpdate:'settings',onSend(op,fn){assert.equal(op,3);if(opts.hookFails)throw Error('Hook unavailable');hook=fn;return ()=>{hook=undefined;};}},on(sig,fn){handlers[sig]=fn;if(opts.eventRemovers)return ()=>{delete handlers[sig];if(opts.removerThrows)throw Error('cleanup failed');};},onUnload(fn){unload=fn;},
 storage:{get:k=>opts.pauseStorage?.[k],set:(k,v)=>{if(opts.pauseStorage)opts.pauseStorage[k]=v;}},
 sleep(ms){return new Promise(resolve=>waiters.push({at:time+ms,resolve}));},
 log:{warn(x){logs.push(x);}},ui:{toast(x){toasts.push(x);},showSheet(x){lastReport=x.text;return Promise.resolve();},openUrl:opts.noOpen?undefined:url=>{if(opts.openFails)throw Error('Open failed');opened.push(url);},copy:opts.noCopy?undefined:url=>{copied.push(url);}},commands:{register(command){state.localCommand=command.execute;return ()=>{};}},
 fetch:async url=>{calls.push(url);if(url.startsWith('https://ws.audioscrobbler.com/')){apiTimes.push(time);if(state.apiHang)return new Promise(resolve=>{resolveApi=resolve;});if(state.apiThrows)throw Error('Failed request: '+url);if(state.apiBodyHang)return {status:state.apiStatus,ok:false,text:()=>new Promise(()=>{})};return response(state.apiBody??{recenttracks:{track:state.song?[{name:state.song,artist:{'#text':'Artist'},album:{'#text':state.album??'Album'},image:state.images??[{size:'large','#text':state.art}],'@attr':{nowplaying:'true'}}]:[]}},state.apiStatus);}
 if(/^https:\/\/discord\.com\/api\/v10\/oauth2\/applications\/[0-9]{17,20}\/assets$/.test(url)){if(state.namedHang)return new Promise(resolve=>{resolveNamed=()=>resolve(response([{name:'music-large',id:ID}]));});return response(state.namedBody??[{name:'music-large',id:ID},{name:'music-small',id:OTHER}],state.namedStatus||200);}throw Error('Unexpected URL');},
 discord:{me:async()=>{meCount++;if(state.meHang)return new Promise(resolve=>{resolveMe=resolve;});const id=typeof state.onMe==='function'?state.onMe(meCount,time):state.id;if(state.meHang)return new Promise(resolve=>{resolveMe=resolve;});return {id};},get:async url=>{calls.push(url);if(url==='/users/@me')return response({id:state.restId});if(url==='/users/@me/settings'){if(state.meHangAfterSettings)state.meHang=true;return response(state.settingsResponse??{show_current_game:state.privacy,status:state.status},state.settingsStatus||200);}throw Error('Unexpected GET');},
 post:async(url,body)=>{calls.push({url,body});if(state.proxyHang)return new Promise(resolve=>{resolveProxy=()=>resolve(response([{url:body.urls[0],external_asset_path:'external/abc/https/'+body.urls[0].slice(8)}]));});if(state.proxyStatus)return response({retry_after:120},state.proxyStatus);if(state.rejectArt===body.urls[0])return response([]);return response([{url:body.urls[0],external_asset_path:'external/abc/https/'+body.urls[0].slice(8)}]);},
 command:async(name,args)=>{assert.equal(name,'publish_presence');nativeCount++;nativeTimes.push(time);if(state.noFrame)return null;if(state.nativeHang)return new Promise(()=>{});return emit();}}
 };
 function emit(payload){let original=arguments.length?payload:Object.hasOwn(state,'frameOverride')?state.frameOverride:{status:state.status,activities:state.other||[]};let output=hook?.(original)||original;frames.push(output===undefined?null:JSON.parse(JSON.stringify(output)));return null;}
 const context=vm.createContext({phoenix:p,Date:class extends Date{static now(){return time;}}});
 vm.runInContext(src,context);
 async function flush(){for(let j=0;j<48;j++)await Promise.resolve();}
 async function tick(seconds){for(let i=0;i<seconds;i++){time+=1000;let ready=waiters.filter(x=>x.at<=time);waiters=waiters.filter(x=>x.at>time);for(const x of ready)x.resolve();await flush();}await flush();}
 return {state,settings,schema,calls,frames,logs,opened,copied,toasts,emit,tick,now:()=>time,jump:seconds=>{time+=seconds*1000;if(seconds<0)for(const w of waiters)w.at+=seconds*1000;},unload:()=>unload(),event:(x,payload)=>handlers[x]?.(payload),listenerCount:()=>Object.keys(handlers).length,meCount:()=>meCount,nativeTimes,apiTimes,releaseNamed:()=>{state.namedHang=false;resolveNamed?.();},releaseProxy:()=>{state.proxyHang=false;resolveProxy?.();},releaseMe:()=>{state.meHang=false;resolveMe?.({id:state.id});},releaseApi:()=>{state.apiHang=false;resolveApi?.(response({recenttracks:{track:[{name:'Old account',artist:{'#text':'Artist'},image:[{size:'large','#text':img}],'@attr':{nowplaying:'true'}}]}}));},press:k=>schema[k].onPress(),set:(k,v)=>{settings[k]=v;schema[k].onChange?.(v);},report:()=>{schema.diagnostics.onPress();return lastReport;},lastSheet:()=>lastReport,last:()=>frames.at(-1),count:()=>nativeCount};
}
const track=r=>r.last()?.activities.find(a=>a.application_id===APP);
const checks=[];async function test(name,fn){await fn();checks.push(name);console.log('PASS',name);}
(async()=>{
 await test('automatic publish, valid artwork, legacy buttons, song change, stop and preserve unrelated activity',async()=>{let r=runtime();r.state.other=[{name:'Other',type:0,application_id:OTHER}];await r.tick(25);let a=track(r);assert.equal(a.details,'One');assert.deepEqual(a.buttons,['Last.fm profile','View track on Last.fm']);assert.equal(a.metadata.button_urls[0],'https://www.last.fm/user/test_user');assert.ok(a.assets.large_image.startsWith('mp:'));assert.equal(a.assets.small_image,OTHER);assert.equal(r.last().activities[0].name,'Other');r.state.song='Two';await r.tick(50);assert.equal(track(r).details,'Two');r.state.song=null;await r.tick(50);assert.equal(track(r),undefined);assert.equal(r.last().activities[0].name,'Other');r.unload();});
 await test('privacy false or missing fails closed',async()=>{for(let opts of [{privacy:false},{settingsResponse:{status:'online'}},{settingsStatus:404}]){let r=runtime(opts);await r.tick(45);assert.equal(r.count(),0);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Blocked/);r.unload();}});
 await test('privacy revocation passes through a native frame',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));r.state.privacy=false;r.event('settings');r.emit();assert.equal(track(r),undefined);await r.tick(40);assert.match(r.report(),/Blocked/);r.unload();});
 await test('privacy revocation clears automatically without synthetic presence trigger',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));r.state.privacy=false;r.event('settings');await r.tick(45);assert.equal(track(r),undefined);assert.ok(r.count()>=2);r.unload();});
 await test('privacy endpoint failure clears previously published activity',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));r.state.settingsStatus=404;r.event('settings');await r.tick(50);assert.equal(track(r),undefined);assert.match(r.report(),/Blocked/);r.unload();});
 await test('missing signed-in identity or REST identity mismatch fails closed',async()=>{for(let opts of [{id:''},{restId:OTHER}]){let r=runtime(opts);await r.tick(45);r.emit();assert.equal(track(r),undefined);assert.equal(r.count(),0);r.unload();}});
 await test('automatically detects either signed-in account without a manual ID',async()=>{for(let opts of [{},{id:OTHER,restId:OTHER}]){let r=runtime(opts);assert.ok(!('accountId' in r.schema));assert.equal(r.schema.applicationId.type,'secret');assert.ok(!('automatic' in r.schema));assert.equal(r.schema.username.type,'secret');assert.equal(r.schema.apiKey.type,'secret');await r.tick(45);assert.ok(track(r));assert.match(r.report(),/Account automatically detected: true/);r.unload();}});
 await test('account change invalidates authorization and prevents further native publishing',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));const n=r.count();r.state.id=OTHER;r.state.restId=OTHER;r.event('ready');r.state.song='Two';r.emit();await r.tick(50);assert.equal(track(r),undefined);assert.equal(r.count(),n);r.unload();});
 await test('invisible and unknown presence statuses pass through',async()=>{let r=runtime();await r.tick(25);for(let v of ['invisible','offline','unknown']){r.state.status=v;r.emit();assert.equal(track(r),undefined);}r.unload();});
 await test('pause clears, blocks publishing and resume restores',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));r.press('stop');await r.tick(45);assert.equal(track(r),undefined);r.state.song='Two';await r.tick(40);assert.equal(track(r),undefined);r.press('resume');await r.tick(45);assert.equal(track(r).details,'Two');r.unload();});
 await test('stalled Last.fm request does not duplicate, clears stale presence',async()=>{let r=runtime();await r.tick(25);assert.ok(track(r));r.state.apiHang=true;await r.tick(70);assert.equal(track(r),undefined);let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;await r.tick(150);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);assert.match(r.report(),/Pending operations: api/);r.unload();});
 await test('stalled native command not duplicated, diagnostics still available',async()=>{let r=runtime({nativeHang:true});await r.tick(100);assert.equal(r.count(),1);assert.match(r.report(),/native/i);r.unload();});
 await test('HTTP 429 retry-after honored',async()=>{let r=runtime({apiStatus:429,apiBody:{retry_after:180}});await r.tick(160);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,1);r.unload();});
 await test('malicious cover rejected; API key absent from presence and non-Last.fm requests',async()=>{let r=runtime({art:'https://lastfm-img.freetls.fastly.net.evil.test/i/u/174s/'+ 'c'.repeat(32)+'.png'});await r.tick(35);assert.ok(track(r));assert.equal(r.calls.filter(x=>typeof x==='object').length,0);assert.ok(!JSON.stringify(r.frames).includes(key));for(const x of r.calls){if(typeof x==='string'&&!x.startsWith('https://ws.audioscrobbler.com/'))assert.ok(!x.includes(key));}r.unload();});
 await test('no profile scraping even with legacy preference enabled',async()=>{let r=runtime({art:'',settings:{profileArt:true}});await r.tick(35);assert.ok(track(r));assert.ok(!('profileArt' in r.schema));assert.ok(!r.calls.some(x=>typeof x==='string'&&x.startsWith('https://www.last.fm/user/')));assert.equal(track(r).assets.large_image,ID);r.unload();});
 await test('oversized API response rejected',async()=>{let r=runtime({apiBody:'x'.repeat(262145)});await r.tick(40);assert.equal(r.count(),0);r.unload();});
 await test('disabled publishing makes no network calls',async()=>{let r=runtime({settings:{publish:false}});await r.tick(50);assert.equal(r.calls.length,0);assert.equal(r.count(),0);r.unload();});
 await test('custom application ID is used consistently for activity, assets and proxy',async()=>{let r=runtime({settings:{applicationId:OTHER}});await r.tick(45);let a=r.last().activities.find(x=>x.application_id===OTHER);assert.ok(a?.assets.large_image.startsWith('mp:'));assert.equal(track(r),undefined);assert.ok(r.calls.includes(`https://discord.com/api/v10/oauth2/applications/${OTHER}/assets`));assert.ok(r.calls.filter(x=>typeof x==='object').length);assert.ok(r.calls.filter(x=>typeof x==='object').every(x=>x.url===`/applications/${OTHER}/external-assets`));r.unload();});
 await test('unload removes hook and attempts native clear',async()=>{let r=runtime();await r.tick(30);assert.ok(track(r));const n=r.count();r.unload();assert.equal(r.count(),n+1);assert.equal(track(r),undefined);});
 await test('unsupported mobile never polls or issues native requests',async()=>{
  for(const platform of ['ios','android']){let r=runtime({platform});await r.tick(180);assert.equal(r.calls.length,0);assert.equal(r.meCount(),0);assert.equal(r.count(),0);assert.match(r.report(),/Desktop publishing only/);r.unload();}
 });
 await test('authorization failure blocks Last.fm polling until permission returns',async()=>{
  let r=runtime({privacy:false});await r.tick(90);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,0);r.state.privacy=true;await r.tick(60);assert.ok(track(r));r.unload();
 });
 await test('steady state reduces redundant identity requests but still checks privacy',async()=>{
  let r=runtime();await r.tick(600);let ids=r.calls.filter(x=>x==='/users/@me').length,privacy=r.calls.filter(x=>x==='/users/@me/settings').length;assert.ok(ids<=6&&ids>=4, 'identity requests: '+ids);assert.ok(privacy>=18&&privacy<=21, 'privacy requests: '+privacy);console.log('  10-minute REST counts:',ids,'identity,',privacy,'privacy');assert.ok(track(r));r.unload();
 });
 await test('privacy revocation without a gateway event clears presence',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.privacy=false;await r.tick(65);assert.equal(track(r),undefined);r.unload();
 });
 await test('same-account profile update does not force an unnecessary auth refresh',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));let n=r.calls.filter(x=>x==='/users/@me/settings').length;r.event('user',{id:ID});r.emit();assert.ok(track(r));await r.tick(2);assert.equal(r.calls.filter(x=>x==='/users/@me/settings').length,n);r.unload();
 });
 await test('stalled owner check is deduplicated; no unsafe clear; clears when it settles',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.meHang=true;await r.tick(10);let m=r.meCount(),n=r.count();r.press('stop');await r.tick(70);assert.equal(r.meCount(),m);assert.equal(r.count(),n);assert.match(r.report(),/Pending operations: me \(\d+s\)/);r.emit();assert.equal(track(r),undefined);r.releaseMe();await r.tick(70);assert.equal(track(r),undefined);assert.ok(r.count()>n);r.unload();
 });
 await test('unexpected polling task exception recovers',async()=>{
  let r=runtime();await r.tick(25);let reads=0;Object.defineProperty(r.settings,'username',{configurable:true,get(){if(++reads===1)throw Error('transient getter failure');return 'test_user';}});r.state.song='Two';await r.tick(75);assert.equal(track(r).details,'Two');r.unload();
 });
 await test('no-frame native operation retries slowly after initial retry budget',async()=>{
  let r=runtime({noFrame:true});await r.tick(120);assert.equal(r.count(),3);r.state.noFrame=false;await r.tick(330);assert.ok(track(r));assert.ok(r.count()>=4);r.unload();
 });
 await test('canonical Last.fm URL preserves slash escaping and rejects unsafe destinations',async()=>{
  for(const url of ['http://www.last.fm/music/Artist/_/A%252FB','https://www.last.fm.evil.test/music/Artist/_/Bad','https://www.last.fm/music/Artist/_/%2e%2e','https://www.last.fm/music/Artist/_/%00']){
   let r=runtime({apiBody:{recenttracks:{track:[{name:'A/B',artist:{'#text':'Artist'},album:{'#text':'Album'},url,'@attr':{nowplaying:'true'}}]}}});await r.tick(45);assert.equal(track(r).details_url,url.startsWith('http://www.last.fm/')?'https://www.last.fm/music/Artist/_/A%252FB':'https://www.last.fm/music/Artist/_/A%2FB');assert.equal(track(r).metadata.button_urls[1],track(r).details_url);r.unload();
  }
 });
 await test('permanently stalled account lookup blocks unsafe clearing without duplicate requests',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.meHang=true;await r.tick(15);let m=r.meCount(),n=r.count();r.press('stop');await r.tick(600);assert.equal(r.meCount(),m);assert.equal(r.count(),n);assert.match(r.report(),/Pending operations: me/);assert.match(r.report(),/Clear pending: true/);r.emit();assert.equal(track(r),undefined);r.unload();
 });
 await test('pause clears automatically after slow owner lookup recovers without a natural frame',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.meHang=true;await r.tick(10);let n=r.count();r.press('stop');await r.tick(25);assert.equal(r.count(),n);r.releaseMe();await r.tick(90);assert.equal(track(r),undefined);assert.ok(r.count()>n);r.unload();
 });
 await test('API creation opens only the fixed official URL on demand, without credentials',async()=>{
  let r=runtime({settings:{publish:false}});await r.tick(10);assert.equal(r.opened.length,0);r.press('createApiKey');assert.deepEqual(r.opened,['https://www.last.fm/api/account/create']);assert.equal(r.calls.length,0);assert.equal(r.copied.length,0);r.unload();r.press('createApiKey');assert.equal(r.opened.length,1);
 });
 await test('API creation falls back to copying the official URL when opening is unavailable or fails',async()=>{
  for(const opts of [{noOpen:true},{openFails:true}]){let r=runtime({...opts,settings:{publish:false}});r.press('createApiKey');assert.deepEqual(r.copied,['https://www.last.fm/api/account/create']);assert.equal(r.opened.length,0);assert.equal(r.calls.length,0);r.unload();}
 });
 await test('API creation shows a manual URL if neither opening nor copying is supported',async()=>{
  let r=runtime({platform:'ios',noOpen:true,noCopy:true});r.press('createApiKey');assert.ok(r.toasts.some(x=>x.includes('https://www.last.fm/api/account/create')));await r.tick(10);assert.equal(r.calls.length,0);r.unload();
 });
 await test('new application works without uploaded icon assets or an available asset endpoint',async()=>{
  for(const opts of [{namedBody:[]},{namedStatus:404},{namedStatus:403}]){
   let r=runtime({...opts,art:''});await r.tick(45);assert.ok(track(r));assert.equal(track(r).application_id,APP);assert.equal(track(r).assets,undefined);r.unload();
   r=runtime(opts);await r.tick(45);assert.ok(track(r).assets.large_image.startsWith('mp:'));assert.equal(track(r).assets.small_image,undefined);r.unload();
  }
 });
 await test('network errors never expose credentials in plugin outputs',async()=>{
  let r=runtime({apiThrows:true});await r.tick(60);assert.equal(track(r),undefined);const output=JSON.stringify([r.report(),r.logs,r.toasts,r.frames,r.opened,r.copied]);assert.ok(!output.includes(key));assert.ok(!output.includes('test_user'));r.unload();
 });
 await test('reflected API keys in metadata and percent-encoded URLs are rejected',async()=>{
  for(const row of [{name:key.toUpperCase()},{url:'https://www.last.fm/music/Artist/_/'+key.split('').map(c=>'%'+c.charCodeAt(0).toString(16)).join('')},{image:[{size:'large','#text':'https://lastfm-img.freetls.fastly.net/i/u/174s/'+key+'.png'}]}]){
   let r=runtime({apiBody:{recenttracks:{track:[{name:'One',artist:{'#text':'Artist'},album:{'#text':'Album'},'@attr':{nowplaying:'true'},...row}]}}});await r.tick(45);assert.equal(track(r),undefined);assert.ok(!JSON.stringify([r.report(),r.logs,r.toasts,r.frames]).toLowerCase().includes(key));assert.ok(!r.calls.some(x=>typeof x==='object'));r.unload();
  }
 });
 await test('Unicode and oversized activity fields are safely bounded',async()=>{
  let r=runtime({song:'\u202e\u0085'+'🎵'.repeat(200)+'\ud800',settings:{format:'custom',customName:'{title}'.repeat(200)}});await r.tick(45);let a=track(r);assert.ok(a);for(const x of [a.name,a.details,a.state,a.assets.large_text]){assert.ok(x.length<=128);assert.ok(!/[\u202e\u0085]/.test(x));assert.equal(Array.from(x).some(c=>c.length===1&&/[\uD800-\uDFFF]/.test(c)),false);}for(const u of [a.details_url,a.state_url,...(a.metadata?.button_urls||[])].filter(Boolean)){assert.ok(u.startsWith('https://www.last.fm/'));assert.ok(u.length<=512);}r.unload();
 });
 await test('API key echoed by user custom heading does not reach presence',async()=>{
  let r=runtime({settings:{format:'custom',customName:key}});await r.tick(45);assert.equal(track(r),undefined);assert.ok(!JSON.stringify([r.report(),r.logs,r.frames,r.toasts]).includes(key));r.unload();
 });
 await test('Last.fm attribution is present without exposing the profile when optional buttons are off',async()=>{
  let r=runtime({settings:{shareProfile:false,trackLink:false,clickable:false}});await r.tick(45);let a=track(r);assert.deepEqual(a.buttons,['Last.fm']);assert.deepEqual(a.metadata.button_urls,['https://www.last.fm/music/Artist/_/One']);assert.ok(!JSON.stringify(a).includes('test_user'));r.unload();
 });
 await test('remove invisible bidi marks and BOM without damaging legitimate emoji sequences',async()=>{
  let r=runtime({song:'A\u061c\u200e\u200f\ufeffB👩‍🎤',settings:{format:'song'}});await r.tick(45);assert.equal(track(r).details,'AB👩‍🎤');assert.equal(track(r).name,'AB👩‍🎤');assert.ok(!/[\u061c\u200e\u200f\ufeff]/.test(r.report()));r.unload();
 });
 await test('optional gateway listener removers are collected and cleanup failures isolated',async()=>{
  for(const opts of [{eventRemovers:true},{eventRemovers:true,removerThrows:true}]){let r=runtime(opts);await r.tick(25);assert.ok(r.listenerCount()>0);let n=r.count();r.unload();assert.equal(r.listenerCount(),0);assert.equal(r.count(),n+1);assert.equal(track(r),undefined);}
 });
 await test('void-returning event registrations remain harmless after unload',async()=>{
  let r=runtime();await r.tick(25);r.unload();await r.tick(60);let before=r.report(),n=r.count(),calls=r.calls.length;r.event('ready');r.event('settings');r.event('user',{id:OTHER});await r.tick(60);assert.equal(r.report(),before);assert.equal(r.count(),n);assert.equal(r.calls.length,calls);
 });
 await test('GitHub shortcut opens only the public repository on demand without credentials',async()=>{
  let r=runtime({settings:{publish:false}});await r.tick(10);assert.equal(r.opened.length,0);r.press('viewGitHub');assert.deepEqual(r.opened,['https://github.com/adriantechguy/sunbird-lastfm']);assert.equal(r.calls.length,0);assert.equal(r.copied.length,0);r.unload();r.press('viewGitHub');assert.equal(r.opened.length,1);
 });
 await test('GitHub shortcut copies the fixed URL when browser opening fails or is unavailable',async()=>{
  for(const opts of [{noOpen:true},{openFails:true}]){let r=runtime({...opts,settings:{publish:false}});r.press('viewGitHub');assert.deepEqual(r.copied,['https://github.com/adriantechguy/sunbird-lastfm']);assert.equal(r.opened.length,0);assert.equal(r.calls.length,0);r.unload();}
 });
 await test('GitHub shortcut offers a manual URL without browser or clipboard support',async()=>{
  let r=runtime({platform:'ios',noOpen:true,noCopy:true});r.press('viewGitHub');assert.ok(r.toasts.some(x=>x.includes('https://github.com/adriantechguy/sunbird-lastfm')));await r.tick(10);assert.equal(r.calls.length,0);r.unload();
 });
 await test('invalid application IDs fail closed without outbound requests or secret reflection',async()=>{
  for(const id of ['https://example.com','../123456789012345678','00000000000000000','18446744073709551616',key,123456789012345678]){let r=runtime({settings:{applicationId:id}});await r.tick(70);assert.equal(r.calls.length,0);assert.equal(r.meCount(),0);assert.equal(r.count(),0);assert.match(r.report(),/Invalid or changed/);assert.ok(!r.report().includes(key));r.unload();}
 });
 await test('editing application ID pauses and clears old activity without using new app until reload',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.set('applicationId',OTHER);await r.tick(65);assert.equal(track(r),undefined);assert.ok(!r.last().activities.some(x=>x.application_id===OTHER));r.press('resume');await r.tick(60);assert.ok(!r.last().activities.some(x=>x.application_id===OTHER));assert.ok(!r.calls.some(x=>JSON.stringify(x).includes(`/applications/${OTHER}/`)));assert.match(r.report(),/reload required/);r.unload();
  let next=runtime({settings:{applicationId:OTHER}});await next.tick(45);assert.ok(next.last().activities.some(x=>x.application_id===OTHER));next.unload();
 });
 await test('application change without onChange callback still blocks injection and clears',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.settings.applicationId=OTHER;r.emit();assert.equal(track(r),undefined);await r.tick(45);assert.ok(!r.last().activities.some(x=>x.application_id===OTHER));r.unload();
 });
 await test('blank application override restores default on a new load',async()=>{
  let r=runtime({settings:{applicationId:'  '}});await r.tick(45);assert.ok(track(r));assert.match(r.report(),/Application: Default/);r.unload();
 });
 await test('Last.fm access errors clear presence and wait five minutes before retrying',async()=>{
  for(const opts of [{apiStatus:403},{apiBody:{error:10,message:key}},{apiBody:{error:26,message:key}}]){
   let r=runtime();await r.tick(25);assert.ok(track(r));Object.assign(r.state,opts);await r.tick(55);assert.equal(track(r),undefined);assert.match(r.report(),/access denied/);assert.ok(!r.report().includes(key));let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;
   await r.tick(120);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);r.state.apiStatus=200;r.state.apiBody=null;await r.tick(240);assert.ok(track(r));r.unload();
  }
 });
 await test('Last.fm temporary service errors clear and recover after backoff',async()=>{
  for(const opts of [{apiStatus:503},{apiBody:{error:16,message:key}}]){
   let r=runtime();await r.tick(25);assert.ok(track(r));Object.assign(r.state,opts);await r.tick(30);assert.equal(track(r),undefined);assert.match(r.report(),/temporarily unavailable/);r.state.apiStatus=200;r.state.apiBody=null;await r.tick(100);assert.ok(track(r));r.unload();
  }
 });
 await test('Last.fm JSON rate limit delays actual requests and refresh cannot bypass it',async()=>{
  let r=runtime({apiBody:{error:29}});await r.tick(40);let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;assert.equal(n,1);assert.match(r.report(),/rate limited/);r.press('refresh');await r.tick(60);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);r.state.apiBody=null;await r.tick(90);assert.ok(track(r));r.unload();
 });
 await test('malformed JSON, multibyte oversized responses and visible redirects fail closed',async()=>{
  for(const [opts,expected] of [[{apiBody:'{not json'},/invalid JSON/],[{apiBody:JSON.stringify({padding:'🎵'.repeat(70000)})},/response too large/],[{apiStatus:302},/unexpected redirect/]]){
   let r=runtime(opts);await r.tick(35);assert.equal(track(r),undefined);assert.match(r.report(),expected);r.unload();
  }
 });
 await test('unknown or missing REST privacy status prevents Last.fm polling',async()=>{
  for(const status of ['unknown',undefined,'offline','invisible']){
   let r=runtime({settingsResponse:{show_current_game:true,status}});await r.tick(60);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,0);assert.match(r.report(),/Blocked/);r.unload();
  }
 });
 await test('album art is automatic and legacy toggle values do not suppress covers',async()=>{
  for(const settings of [{},{albumArt:false},{albumArt:'false'}]){
   let r=runtime({settings});assert.ok(!('albumArt' in r.schema));await r.tick(45);assert.ok(track(r).assets.large_image.startsWith('mp:'));assert.equal(r.calls.filter(x=>typeof x==='object').length,1);r.unload();
  }
 });
 await test('privacy invalidation cannot republish old activity while a new poll stalls',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.apiHang=true;r.event('settings');for(let i=0;i<15;i++){await r.tick(1);r.emit();assert.equal(track(r),undefined,'stale activity at second '+i);}r.unload();
 });
 await test('unload does not send native clear while fresh owner lookup is unresolved',async()=>{
  let r=runtime();await r.tick(25);assert.ok(track(r));r.state.meHang=true;
  for(let i=0;i<8&&!/Pending operations: me/.test(r.report());i++)await r.tick(1);
  assert.match(r.report(),/Pending operations: me/);let n=r.count();r.unload();assert.equal(r.count(),n);
 });
 await test('malformed percent text cannot mask a percent-encoded API key in a track link',async()=>{
  const encoded=key.split('').map(c=>'%'+c.charCodeAt(0).toString(16)).join('');
  let r=runtime({apiBody:{recenttracks:{track:[{name:'100% real',artist:{'#text':'Artist'},album:{'#text':'Album'},url:'https://www.last.fm/music/Artist/_/'+encoded,'@attr':{nowplaying:'true'}}]}}});
  await r.tick(45);assert.equal(track(r),undefined);assert.ok(!JSON.stringify([r.frames,r.report()]).includes(encoded));r.unload();
 });
 await test('24-hour simulated listening session with periodic track changes',async()=>{
  let r=runtime({art:'',settings:{interval:'30'}});for(let h=0;h<24;h++){r.state.song='Hour '+h;await r.tick(3600);assert.equal(track(r).details,'Hour '+h);}
  let polls=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;
  let ids=r.calls.filter(x=>x==='/users/@me').length,privacy=r.calls.filter(x=>x==='/users/@me/settings').length;
  assert.ok(polls>=2800&&polls<=2900);assert.ok(ids<750);assert.ok(privacy<3000);
  assert.ok(r.count()<60);assert.ok(!r.calls.some(x=>typeof x==='object'));
  console.log('24h simulated:',polls,'Last.fm polls;',ids,'REST identities;',privacy,'privacy checks;',r.count(),'native calls');
  r.press('stop');await r.tick(45);assert.equal(track(r),undefined);r.unload();
 });
 await test('refresh interval defaults to 15 seconds and invalid saved intervals fall back safely',async()=>{
  for(const [value,low,high] of [['15',39,41],['30',19,21],['45',13,14],['60',9,11],['90',6,7],['120',4,6],['16',39,41],['constructor',39,41],['__proto__',39,41],['unexpected',39,41],[undefined,39,41],[30,39,41]]){
   let r=runtime({settings:{interval:value}});assert.equal(r.schema.interval.default,'15');assert.deepEqual(Array.from(r.schema.interval.options,x=>x.value),['15','30','45','60','90','120']);await r.tick(600);
   const n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;assert.ok(n>=low&&n<=high,'interval '+value+' polls '+n);assert.ok(track(r));r.unload();
  }
 });
 await test('pause clears promptly even inside publication cooldown',async()=>{
  let r=runtime({settings:{interval:'30'}});await r.tick(12);assert.ok(track(r));let n=r.count();r.press('stop');await r.tick(10);assert.equal(track(r),undefined);assert.equal(r.count(),n+1);r.unload();
 });
 await test('HTTP 429 establishes cooldown even while response body is stalled',async()=>{
  let r=runtime({apiStatus:429,apiBodyHang:true});await r.tick(25);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,1);r.press('refresh');await r.tick(60);assert.match(r.report(),/rate limited/);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,1);r.unload();
 });
 await test('long refresh intervals do not delay explicit pause and privacy revocation',async()=>{
  for(const interval of ['45','90','120']){
   let r=runtime({settings:{interval}});await r.tick(25);assert.ok(track(r));r.state.privacy=false;r.event('settings');await r.tick(15);assert.equal(track(r),undefined);let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;await r.tick(150);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);r.unload();
   r=runtime({settings:{interval}});await r.tick(25);assert.ok(track(r));r.press('stop');await r.tick(10);assert.equal(track(r),undefined);r.unload();
  }
 });
 await test('silent changes to sensitive settings immediately suppress cached presence',async()=>{
  for(const [setting,value] of [['shareProfile',false],['username','other_user'],['apiKey','b'.repeat(32)]]){
   let r=runtime({settings:{interval:'120'}});await r.tick(25);assert.ok(track(r));r.settings[setting]=value;r.emit();assert.equal(track(r),undefined);await r.tick(50);assert.ok(track(r));
   if(setting==='shareProfile')assert.ok(!JSON.stringify(track(r)).includes('test_user'));
   if(setting==='username')assert.ok(track(r).metadata.button_urls[0].endsWith('/other_user'));
   r.unload();
  }
 });
 await test('missing gateway hook stops network activity and reports unavailable publishing',async()=>{
  let r=runtime({hookFails:true});await r.tick(120);assert.equal(r.calls.length,0);assert.equal(r.meCount(),0);assert.match(r.report(),/Presence hook unavailable/);r.unload();
 });
 await test('malformed display settings fall back to heading and invalid profile opt-in does not expose profile',async()=>{
  for(const display of ['constructor','__proto__','toString']){
   let r=runtime({settings:{display,shareProfile:'false'}});await r.tick(45);let a=track(r);assert.ok(a);assert.equal(a.status_display_type,0);assert.ok(!JSON.stringify(a).includes('test_user'));assert.ok(a.assets.large_image.startsWith('mp:'));r.unload();
  }
 });
 await test('silent settings change during first in-flight poll discards response and refreshes promptly',async()=>{
  let r=runtime({apiHang:true,settings:{interval:'120'}});await r.tick(6);assert.match(r.report(),/Pending operations: api/);r.settings.username='other_user';r.releaseApi();await r.tick(45);assert.ok(track(r));assert.equal(track(r).details,'One');assert.ok(track(r).metadata.button_urls[0].endsWith('/other_user'));assert.ok(!JSON.stringify(r.frames).includes('Old account'));r.unload();
 });
 await test('unchanged tracks reuse activity while still polling and retrying assets',async()=>{
  let r=runtime({settings:{interval:'15'}});await r.tick(600);let d=r.report(),p=Number(d.match(/Polls: (\d+)/)[1]),b=Number(d.match(/Activity builds: (\d+)/)[1]);assert.ok(p>=39);assert.ok(b>=7&&b<=11,'builds '+b);assert.ok(b<p/2);assert.ok(track(r));r.state.song='Two';await r.tick(45);assert.equal(track(r).details,'Two');r.unload();
  r=runtime({namedStatus:503,art:'',settings:{interval:'15'}});await r.tick(25);assert.ok(track(r));assert.equal(track(r).assets,undefined);r.state.namedStatus=200;await r.tick(120);assert.equal(track(r).assets.large_image,ID);r.unload();
 });
 await test('same title with changed artwork rebuilds immediately instead of using old asset',async()=>{
  let r=runtime({settings:{interval:'15'}});await r.tick(25);let before=track(r).assets.large_image;r.state.art=img.replace('c'.repeat(32),'d'.repeat(32));await r.tick(45);assert.ok(track(r).assets.large_image!==before);r.unload();
 });
 await test('album cover falls back to a second validated image if first proxy fails',async()=>{
  const alt=img.replace('174s','300x300');let r=runtime({images:[{size:'large','#text':img},{size:'extralarge','#text':alt}],rejectArt:img});await r.tick(45);assert.ok(track(r).assets.large_image.endsWith(alt.slice(8)));assert.equal(r.calls.filter(x=>typeof x==='object').length,2);r.unload();
 });
 await test('cover fallback rejects untrusted URLs and honors rate limits or stalled requests',async()=>{
  const alt=img.replace('174s','300x300');for(const opts of [{proxyStatus:429},{proxyHang:true}]){
   let r=runtime({...opts,images:[{size:'large','#text':img},{size:'extralarge','#text':alt}]});await r.tick(45);assert.equal(r.calls.filter(x=>typeof x==='object').length,1);assert.ok(!track(r)?.assets?.large_image?.startsWith('mp:'));r.unload();
  }
  let r=runtime({rejectArt:img,images:[{size:'large','#text':img},{size:'extralarge','#text':'https://evil.example/i/u/'+ 'c'.repeat(32)+'.png'}]});await r.tick(45);assert.equal(r.calls.filter(x=>typeof x==='object').length,1);assert.ok(!track(r).assets.large_image.startsWith('mp:'));r.unload();
 });
 await test('art diagnostics distinguish missing API art from proxy failure',async()=>{
  for(const [opts,expected] of [[{art:''},/No valid API cover/],[{proxyStatus:403},/Cover proxy unavailable/]]){
   let r=runtime(opts);await r.tick(45);assert.match(r.report(),expected);r.unload();
  }
 });
 await test('automatic covers still require publishing and verified activity sharing',async()=>{
  for(const opts of [{settings:{publish:false}},{privacy:false},{status:'invisible'}]){
   let r=runtime(opts);await r.tick(90);assert.ok(!r.calls.some(x=>typeof x==='object'));assert.equal(track(r),undefined);r.unload();
  }
 });
 await test('unconfigured credentials avoid all network and owner checks, then recover after silent setup',async()=>{
  let r=runtime({settings:{apiKey:'',interval:'120'}});await r.tick(60);assert.equal(r.calls.length,0);assert.equal(r.meCount(),0);assert.match(r.report(),/Invalid or missing credentials/);
  r.settings.apiKey=key;await r.tick(45);assert.ok(track(r));r.unload();
 });
 await test('removing credentials clears prior presence and stops subsequent polling',async()=>{
  let r=runtime({settings:{interval:'120'}});await r.tick(25);assert.ok(track(r));r.settings.apiKey='';await r.tick(45);assert.equal(track(r),undefined);let n=r.calls.length;await r.tick(180);assert.equal(r.calls.length,n);r.unload();
 });
 await test('missing named application assets recover without waiting one hour',async()=>{
  let r=runtime({art:'',namedBody:[],settings:{interval:'30'}});await r.tick(45);assert.ok(track(r));assert.equal(track(r).assets,undefined);r.state.namedBody=[{name:'music-large',id:ID},{name:'music-small',id:OTHER}];await r.tick(360);assert.equal(track(r).assets.large_image,ID);r.unload();
 });
 await test('pause without activity does not perform account lookups and disabled resume explains next step',async()=>{
  let r=runtime({settings:{publish:false}});await r.tick(5);r.press('stop');await r.tick(20);assert.equal(r.meCount(),0);r.press('resume');assert.ok(r.toasts.some(x=>x.includes('Enable Publish Rich Presence first')));r.unload();
 });
 await test('settings retain preference keys and place publishing controls before appearance',async()=>{
  let r=runtime({settings:{publish:false}}),keys=Object.keys(r.schema);assert.ok(keys.indexOf('publish')<keys.indexOf('format'));assert.ok(keys.indexOf('interval')<keys.indexOf('format'));assert.ok(keys.indexOf('customName')===keys.indexOf('format')+1);assert.ok(keys.indexOf('applicationId')>keys.indexOf('shareProfile'));assert.equal(r.schema.apiKey.type,'secret');assert.equal(r.schema.applicationId.type,'secret');r.unload();
 });
 await test('authorized application logo falls back to alternate names or sole small logo',async()=>{
  for(const name of ['lastfm-large','lastfm-small','logo','LASTFM','music-small']){
   let r=runtime({art:'',namedBody:[{name,id:ID}]});await r.tick(45);assert.equal(track(r).assets.large_image,ID);assert.equal(track(r).assets.large_text,'Album');assert.match(r.report(),/Application asset resolved/);r.unload();
  }
 });
 await test('one available logo is reused as small icon when album cover resolves',async()=>{
  let r=runtime({namedBody:[{name:'lastfm-large',id:ID}]});await r.tick(45);assert.ok(track(r).assets.large_image.startsWith('mp:'));assert.equal(track(r).assets.small_image,ID);r.unload();
 });
 await test('manual logo asset must belong to the selected application; unavailable verification fails safely',async()=>{
  let r=runtime({art:'',namedStatus:403,settings:{logoAssetId:OTHER}});await r.tick(45);assert.equal(track(r).assets,undefined);assert.ok(r.calls.some(x=>typeof x==='string'&&x.includes('/assets')));r.state.namedStatus=200;r.press('refresh');await r.tick(45);assert.equal(track(r).assets.large_image,OTHER);r.set('logoAssetId','345678901234567890');await r.tick(45);assert.equal(track(r).assets.large_image,ID);r.set('logoAssetId','https://evil.example/');await r.tick(45);assert.equal(track(r).assets.large_image,ID);r.unload();
 });
 await test('privacy policy opens only on explicit action and never shares credentials',async()=>{
  let r=runtime({settings:{publish:false}});await r.tick(10);assert.equal(r.opened.length,0);r.press('privacyPolicy');assert.equal(r.opened[0],'https://github.com/adriantechguy/sunbird-lastfm/blob/0c27fd40de9b04d730d87e1634818fc9706d6031/PRIVACY.md');assert.equal(r.calls.length,0);r.unload();
 });
 await test('24-hour simulated default 15-second polling with artwork enabled',async()=>{
  let r=runtime({settings:{interval:'15'}});for(let h=0;h<24;h++){r.state.song='Hour '+h;await r.tick(3600);assert.equal(track(r).details,'Hour '+h);}
  const polls=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,ids=r.calls.filter(x=>x==='/users/@me').length,privacy=r.calls.filter(x=>x==='/users/@me/settings').length,proxy=r.calls.filter(x=>typeof x==='object').length;
  assert.ok(polls>=5700&&polls<=5800);assert.ok(ids<750);assert.ok(privacy<3000);assert.ok(r.count()<60);assert.ok(proxy<=30);
  console.log('24h at 15s:',polls,'Last.fm polls;',ids,'REST identities;',privacy,'privacy checks;',proxy,'artwork proxy requests;',r.count(),'native calls');r.unload();
 });
 await test('adaptive idle mode reduces polling without weakening independent privacy checks',async()=>{
   let fixed=runtime({song:null});await fixed.tick(1800);fixed.unload();
   let adaptive=runtime({song:null,settings:{adaptivePolling:true}});await adaptive.tick(1800);
   const count=r=>r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;
   assert.ok(count(fixed)>=115);assert.ok(count(adaptive)<45);assert.match(adaptive.report(),/Effective poll interval: 120s/);
   assert.equal(fixed.calls.filter(x=>x==='/users/@me/settings').length,adaptive.calls.filter(x=>x==='/users/@me/settings').length);
   adaptive.state.song='Resumed';adaptive.press('refresh');await adaptive.tick(25);assert.equal(track(adaptive).details,'Resumed');assert.match(adaptive.report(),/Effective poll interval: 15s/);
   console.log('30-minute idle:',count(fixed),'fixed polls;',count(adaptive),'adaptive polls (including resume)');adaptive.unload();
 });
 await test('adaptive mode never shortens the selected interval and resets after pause',async()=>{
   let r=runtime({song:null,settings:{adaptivePolling:true,interval:'60'}});await r.tick(180);assert.match(r.report(),/Effective poll interval: 60s/);r.press('stop');await r.tick(20);assert.match(r.report(),/Effective poll interval: 60s/);r.unload();
 });
 await test('fast distinct-track update uses a 15-second floor after observed successful injection',async()=>{
   let r=runtime();await r.tick(25);assert.ok(track(r));let n=r.count();r.state.song='Two';await r.tick(15);assert.equal(track(r).details,'Two');assert.ok(r.count()>n);
   assert.ok(r.nativeTimes.slice(1).every((v,i)=>v-r.nativeTimes[i]>=15000));assert.ok(r.nativeTimes[1]-r.nativeTimes[0]<30000);r.unload();
 });
 await test('artwork hang does not block text presence or subsequent track polling',async()=>{
   let r=runtime({proxyHang:true});await r.tick(25);assert.equal(track(r).details,'One');assert.ok(!track(r).assets?.large_image?.startsWith('mp:'));const before=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;
   r.state.song='Two';await r.tick(25);assert.equal(track(r).details,'Two');assert.ok(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length>before);assert.equal(r.calls.filter(x=>typeof x==='object').length,1);r.releaseProxy();await r.tick(80);assert.equal(track(r).details,'Two');r.unload();
 });
 await test('stale artwork cannot attach to a newer track or reappear after privacy loss',async()=>{
   let r=runtime({proxyHang:true});await r.tick(12);r.state.song='Two';r.state.art=img.replace('c'.repeat(32),'d'.repeat(32));await r.tick(25);r.state.privacy=false;r.event('settings');r.releaseProxy();await r.tick(50);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Blocked/);r.unload();
 });
 await test('album cover privacy opt-out prevents proxy calls and independently retains authorized logo',async()=>{
   let r=runtime({settings:{shareArtwork:false}});await r.tick(30);assert.equal(track(r).assets.large_image,ID);assert.equal(r.calls.filter(x=>typeof x==='object').length,0);r.set('showLogo',false);await r.tick(45);r.emit();assert.equal(track(r).assets,undefined);assert.equal(r.calls.filter(x=>typeof x==='object').length,0);r.unload();
 });
 await test('silent cover opt-out immediately suppresses old cover and blocks in-flight enrichment',async()=>{
   let r=runtime({proxyHang:true});await r.tick(8);r.settings.shareArtwork=false;r.releaseProxy();r.emit();assert.equal(track(r),undefined);await r.tick(45);r.emit();assert.ok(track(r));assert.ok(!track(r).assets?.large_image?.startsWith('mp:'));r.unload();
 });
 await test('safe diagnostic export excludes credentials, identifiers, URLs and listening metadata',async()=>{
   for(const opts of [{song:'PRIVATE_TRACK_MARKER'},{song:'PRIVATE_TRACK_MARKER',noCopy:true}]){let r=runtime(opts);await r.tick(25);let calls=r.calls.length;r.press('copyDiagnostics');await r.tick(0);let report=opts.noCopy?r.report():r.copied.at(-1);
   if(opts.noCopy){r.press('copyDiagnostics');await r.tick(0);report=r.lastSheet();}
   assert.match(report,/Last.fm Rich Presence 1\.2\.2/);assert.match(report,/Privacy:/);for(const privateValue of [key,'test_user','PRIVATE_TRACK_MARKER','Artist',ID,APP,OTHER,'https://','http://'])assert.ok(!report.includes(privateValue));assert.equal(r.calls.length,calls);r.unload();}
 });
 await test('observed invisible status blocks polling even when REST privacy is stale',async()=>{
   let r=runtime({settingsResponse:{show_current_game:true,status:'online'}});await r.tick(25);r.state.status='invisible';r.emit();let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;await r.tick(90);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);assert.equal(track(r),undefined);r.state.status='online';r.emit();await r.tick(45);assert.ok(track(r));r.unload();
 });
 await test('sleep wake and backward clock prevent cached presence and recover with fresh authorization',async()=>{
   let r=runtime();await r.tick(25);assert.ok(track(r));r.jump(3600);r.state.apiHang=true;r.emit();assert.equal(track(r),undefined);await r.tick(25);r.emit();assert.equal(track(r),undefined);r.releaseApi();r.state.song='After sleep';await r.tick(90);assert.equal(track(r).details,'After sleep');r.jump(-300);r.emit();assert.equal(track(r),undefined);r.state.song='After clock change';await r.tick(90);assert.equal(track(r).details,'After clock change');r.unload();
 });
 await test('idle scheduler reduces loop iterations while leaving privacy revocation responsive',async()=>{
   let r=runtime({settings:{publish:false}});await r.tick(600);const count=Number(r.report().match(/Scheduler iterations: (\d+)/)[1]);assert.ok(count<500,'disabled scheduler ticks: '+count);assert.equal(r.calls.length,0);console.log('10-minute disabled scheduler:',count,'iterations vs nominal 1800 previously');r.unload();
 });
 await test('negative REST privacy response blocks immediately without waiting for second owner lookup',async()=>{
   let r=runtime();await r.tick(25);assert.ok(track(r));r.state.privacy=false;r.state.meHangAfterSettings=true;await r.tick(15);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Blocked: activity sharing off or unknown/);const count=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;await r.tick(25);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,count);r.unload();
 });
 await test('late old cover is discarded when the current track changes',async()=>{
   let r=runtime({proxyHang:true});await r.tick(25);assert.ok(track(r));r.state.song='New cover';r.state.art=img.replace('c'.repeat(32),'d'.repeat(32));await r.tick(25);r.releaseProxy();await r.tick(90);r.emit();assert.equal(track(r).details,'New cover');assert.ok(track(r).assets.large_image.includes('d'.repeat(32)));assert.ok(!track(r).assets.large_image.includes('c'.repeat(32)));r.unload();
 });
 await test('generic privacy mode never sends track artist album links timer or artwork despite conflicting appearance settings',async()=>{
   let r=runtime({song:'PRIVATE_TRACK_MARKER',settings:{privacyMode:true,shareProfile:true,shareArtwork:true,showLogo:true,elapsed:true,format:'custom',customName:'PRIVATE_CUSTOM_MARKER',display:'track'}});await r.tick(40);
   const a=track(r);assert.equal(a.details,'Listening to music');assert.equal(a.name,'Music');assert.equal(a.state,undefined);assert.equal(a.assets,undefined);assert.equal(a.timestamps,undefined);assert.equal(a.details_url,undefined);assert.deepEqual(a.metadata.button_urls,['https://www.last.fm/']);
   for(const v of ['PRIVATE_TRACK_MARKER','PRIVATE_CUSTOM_MARKER','Artist','Album','test_user'])assert.ok(!JSON.stringify(r.frames).includes(v));
   assert.ok(!r.calls.some(x=>typeof x==='object'||typeof x==='string'&&x.includes('/assets')));assert.ok(!r.report().includes('PRIVATE_TRACK_MARKER'));r.state.song=null;await r.tick(40);assert.equal(track(r),undefined);r.unload();
 });
 await test('silent generic privacy switch invalidates pending artwork and old track immediately',async()=>{
   let r=runtime({proxyHang:true});await r.tick(20);r.settings.privacyMode=true;r.releaseProxy();r.emit();assert.equal(track(r),undefined);await r.tick(45);r.emit();assert.equal(track(r).details,'Listening to music');assert.equal(track(r).assets,undefined);r.unload();
 });
 await test('temporary pause stops polling and resumes after 15 minutes only with fresh authorization',async()=>{
   let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(40);assert.equal(track(r),undefined);let n=r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length;await r.tick(820);assert.equal(r.calls.filter(x=>typeof x==='string'&&x.includes('getrecenttracks')).length,n);r.state.privacy=false;await r.tick(80);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Blocked/);r.state.privacy=true;r.event('settings');await r.tick(50);assert.ok(track(r));r.unload();
 });
 await test('manual stop cancels temporary resume',async()=>{
   let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(30);r.press('stop');await r.tick(950);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Paused: true/);r.unload();
 });
 await test('sample preview and connection status need no credentials or network',async()=>{
   let r=runtime({settings:{publish:false,username:'',apiKey:''}});await r.tick(10);r.press('preview');await r.tick(0);assert.match(r.lastSheet(),/Sample only/);assert.match(r.lastSheet(),/Sample track/);r.press('connectionStatus');await r.tick(0);assert.match(r.lastSheet(),/Credentials configured: false/);assert.equal(r.calls.length,0);assert.equal(r.count(),0);r.unload();
 });
 await test('guided credential removal pauses and clears without claiming to erase host settings',async()=>{
   let r=runtime();await r.tick(25);r.press('forgetCredentials');await r.tick(0);assert.match(r.lastSheet(),/does not erase Sunbird settings/);assert.ok(!r.lastSheet().includes(key));await r.tick(40);r.emit();assert.equal(track(r),undefined);assert.equal(r.settings.apiKey,key);assert.match(r.report(),/Paused: true/);r.unload();
 });
 await test('observed conflict limits native probes while preserving unrelated activities',async()=>{
   let r=runtime({settings:{hideWithMusic:true}});await r.tick(25);r.state.other=[{name:'Spotify',type:2,application_id:OTHER}];r.emit();const n=r.count();await r.tick(180);assert.ok(r.count()-n<=3);assert.equal(track(r),undefined);assert.equal(r.last().activities[0].name,'Spotify');r.state.other=[];r.emit();assert.ok(track(r));r.unload();
 });
 await test('asset cache remains bounded and periodically discards expired entries',async()=>{
   let r=runtime();await r.tick(25);r.state.song='Two';r.state.art=img.replace('c'.repeat(32),'d'.repeat(32));await r.tick(30);assert.match(r.report(),/Cache entries: [23]/);await r.tick(3700);assert.ok(Number(r.report().match(/Expired entries purged: (\d+)/)[1])>=1);assert.ok(Number(r.report().match(/Cache entries: (\d+)/)[1])<=100);r.unload();
 });
 await test('owner mismatch suppresses natural frames and requires fresh identity before recovery',async()=>{
   let r=runtime();await r.tick(25);r.state.id=OTHER;r.state.restId=OTHER;r.state.song='New private track';await r.tick(15);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Account changed|Blocked/);r.state.id=ID;r.state.restId=ID;r.event('ready');await r.tick(60);assert.ok(track(r));r.unload();
 });
 await test('strict snowflake validation rejects out-of-range manual and named assets',async()=>{
   let r=runtime({art:'',namedBody:[{name:'music-large',id:'99999999999999999999'},{name:'music-small',id:'00000000000000000000'}],settings:{logoAssetId:'99999999999999999999'}});await r.tick(45);assert.equal(track(r).assets,undefined);r.unload();
 });
 await test('publication-specific owner mismatch invalidates cached auth before another outgoing frame',async()=>{
   let r=runtime();await r.tick(25);r.state.song='Two';let saw=false;
   r.state.onMe=(n,time)=>{if(!saw&&time%5000!==0&&r.report().includes('Track: Two')){saw=true;return OTHER;}return ID;};
   for(let i=0;i<40&&!saw;i++)await r.tick(1);assert.ok(saw,'expected publication owner lookup');r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Blocked: signed-in account mismatch or unavailable/);r.state.onMe=null;await r.tick(65);assert.ok(track(r));r.unload();
 });
 await test('temporary pause persists as manual pause on reload and never auto-resumes a new session',async()=>{
   const storage={};let r=runtime({pauseStorage:storage});await r.tick(25);r.press('temporaryPause');await r.tick(10);assert.equal(storage.paused,true);r.unload();r=runtime({pauseStorage:storage});await r.tick(1000);assert.equal(r.count(),0);assert.equal(r.calls.length,0);r.press('resume');await r.tick(45);assert.ok(track(r));r.unload();
 });
 await test('sample preview does not echo credentials mistakenly placed in custom heading',async()=>{
   let r=runtime({settings:{publish:false,format:'custom',customName:key}});r.press('preview');await r.tick(0);assert.match(r.lastSheet(),/contains a credential/);assert.ok(!r.lastSheet().includes(key));assert.equal(r.calls.length,0);r.unload();
 });
 await test('conflict probes remain bounded despite rapidly changing tracks',async()=>{
   let r=runtime({settings:{hideWithMusic:true}});await r.tick(25);r.state.other=[{name:'Other music',type:2,application_id:OTHER}];r.emit();let n=r.count();for(let j=0;j<40;j++){r.state.song='Track '+j;await r.tick(15);}assert.ok(r.count()-n<=10);assert.equal(track(r),undefined);r.unload();
 });
 await test('timer uses first detection, midpoint on short transition, and stable elapsed timestamp across album and artwork metadata corrections',async()=>{
   let r=runtime();await r.tick(25);r.emit();let initial=track(r).timestamps.start;assert.equal(initial,r.apiTimes[0]);assert.match(r.report(),/Timer: Since detection/);
   r.state.song='Two';await r.tick(35);r.emit();let next=track(r).timestamps.start;assert.ok(next>initial);assert.ok(r.apiTimes.slice(1).some((at,i)=>next===Math.round((at+r.apiTimes[i])/2)));assert.match(r.report(),/Timer: Estimated between polls/);
   r.state.album='Corrected album';r.state.art=img.replace('c'.repeat(32),'d'.repeat(32));await r.tick(45);r.emit();assert.equal(track(r).timestamps.start,next);assert.equal(track(r).assets.large_text,'Corrected album');r.unload();
 });
 await test('confirmed idle followed by the same song starts a new timer',async()=>{
   let r=runtime();await r.tick(25);let first=track(r).timestamps.start;r.state.song=null;await r.tick(35);r.emit();assert.equal(track(r),undefined);r.state.song='One';await r.tick(40);r.emit();assert.ok(track(r).timestamps.start>first+30000);assert.match(r.report(),/Timer: Estimated between polls/);r.unload();
 });
 await test('long polling intervals use detection instead of backdating a transition',async()=>{
   let r=runtime({settings:{interval:'120'}});await r.tick(35);let first=track(r).timestamps.start;r.state.song='Two';await r.tick(140);r.emit();assert.equal(track(r).details,'Two');assert.ok(track(r).timestamps.start>first);assert.ok(r.apiTimes.includes(track(r).timestamps.start));assert.match(r.report(),/Timer: Since detection/);r.unload();
 });
 await test('long adaptive idle gap does not invent a playback start',async()=>{
   let r=runtime({song:null,settings:{adaptivePolling:true}});await r.tick(1000);r.state.song='Resumed';await r.tick(140);r.emit();assert.equal(track(r).details,'Resumed');assert.ok(r.apiTimes.includes(track(r).timestamps.start));assert.match(r.report(),/Timer: Since detection/);r.unload();
 });
 await test('timer resets after network failure and ignores untrusted response timestamps',async()=>{
   let r=runtime();await r.tick(25);let first=track(r).timestamps.start;r.state.apiStatus=503;await r.tick(25);r.emit();assert.equal(track(r),undefined);
   r.state.apiStatus=200;r.state.apiBody={recenttracks:{track:[{name:'One',artist:{'#text':'Artist'},album:{'#text':'Album'},date:{uts:'999999999999999999'},duration:'-1',start:1,'@attr':{nowplaying:'true'}}]}};await r.tick(100);r.emit();assert.ok(track(r).timestamps.start>first+25000);assert.ok(r.apiTimes.includes(track(r).timestamps.start));assert.match(r.report(),/Timer: Since detection/);r.unload();
 });
 await test('timer resets on privacy revocation and never exports exact timestamps in safe diagnostics',async()=>{
   let r=runtime();await r.tick(25);let first=track(r).timestamps.start;r.state.status='invisible';r.emit();await r.tick(60);r.state.status='online';r.emit();await r.tick(45);r.emit();let start=track(r).timestamps.start;assert.ok(start>first+60000);assert.match(r.report(),/Timer: Since detection/);r.press('copyDiagnostics');await r.tick(0);assert.ok(!r.copied.at(-1).includes(String(start)));r.set('elapsed',false);await r.tick(45);r.emit();assert.equal(track(r).timestamps,undefined);assert.match(r.report(),/Timer: Hidden/);r.unload();
 });
 await test('timer resets after clock discontinuity and cannot publish a future timestamp',async()=>{
   let r=runtime();await r.tick(25);let first=track(r).timestamps.start;r.jump(3600);r.emit();assert.equal(track(r),undefined);await r.tick(45);r.emit();assert.ok(track(r).timestamps.start>first+3500000);r.jump(-300);r.emit();assert.equal(track(r),undefined);await r.tick(60);r.emit();assert.ok(track(r).timestamps.start<=r.now());assert.match(r.report(),/Timer: Since detection/);r.unload();
 });
 await test('timer estimate does not change the Last.fm polling frequency',async()=>{
   let r=runtime();await r.tick(25);let n=r.apiTimes.length;await r.tick(300);assert.equal(r.apiTimes.length-n,20);r.unload();
 });
 await test('generic mode change immediately purges track metadata from diagnostics and local command',async()=>{
   let r=runtime({song:'SYNTHETIC_PRIVATE_TRACK'});await r.tick(25);assert.ok(r.report().includes('SYNTHETIC_PRIVATE_TRACK'));r.set('privacyMode',true);assert.ok(!r.report().includes('SYNTHETIC_PRIVATE_TRACK'));r.state.localCommand();assert.ok(!r.toasts.at(-1).includes('SYNTHETIC_PRIVATE_TRACK'));r.emit();assert.equal(track(r),undefined);await r.tick(45);r.emit();assert.equal(track(r).details,'Listening to music');r.unload();
 });
 await test('silent privacy and credential edits cannot leak stale track through local displays',async()=>{
   let r=runtime({song:'SYNTHETIC_PRIVATE_TRACK'});await r.tick(25);r.settings.privacyMode=true;assert.ok(!r.report().includes('SYNTHETIC_PRIVATE_TRACK'));r.state.localCommand();assert.ok(!r.toasts.at(-1).includes('SYNTHETIC_PRIVATE_TRACK'));r.settings.privacyMode=false;r.settings.apiKey='';assert.ok(!r.report().includes('SYNTHETIC_PRIVATE_TRACK'));r.emit();assert.equal(track(r),undefined);r.unload();
 });
 await test('unknown or malformed gateway frames block Last.fm polls until valid visible frame',async()=>{
   for(const bad of [{status:'unknown',activities:[]},{status:'invisible'},{status:'online',activities:null},null,{}]){
    let r=runtime({settingsResponse:{show_current_game:true,status:'online'}});await r.tick(25);assert.ok(track(r));r.state.frameOverride=bad;r.emit(bad);const n=r.apiTimes.length;await r.tick(75);assert.equal(r.apiTimes.length,n);assert.match(r.report(),/Blocked/);delete r.state.frameOverride;r.emit({status:'online',activities:[]});await r.tick(50);r.emit();assert.ok(track(r));r.unload();
   }
 });
 await test('publication owner timeout revokes cached authorization immediately and waits for lane settlement',async()=>{
   let r=runtime();await r.tick(25);r.state.song='Two';let saw=false;
   r.state.onMe=(n,time)=>{if(!saw&&time%5000!==0&&r.report().includes('Track: Two')){saw=true;r.state.meHang=true;}return ID;};
   // Make the targeted publication lookup itself hang rather than the next lookup.
   for(let i=0;i<40&&!saw;i++)await r.tick(1);assert.ok(saw);await r.tick(10);r.emit();assert.equal(track(r),undefined);let n=r.meCount();await r.tick(25);assert.equal(r.meCount(),n);r.releaseMe();await r.tick(75);r.emit();assert.ok(track(r));r.unload();
 });
 await test('late artwork timeout cannot repopulate diagnostic state after privacy loss',async()=>{
   let r=runtime({proxyHang:true});await r.tick(6);r.set('privacyMode',true);r.releaseProxy();await r.tick(45);r.emit();assert.equal(track(r).details,'Listening to music');assert.match(r.report(),/Artwork: Artwork disabled/);assert.ok(!r.report().includes('Proxy: Resolved'));r.unload();
 });
 await test('malformed boolean options default to privacy and reject truthy string publication',async()=>{
   let r=runtime({settings:{publish:'true'}});await r.tick(45);assert.equal(r.calls.length,0);assert.equal(r.count(),0);r.unload();
   r=runtime({settings:{privacyMode:'false',clickable:'true',shareProfile:'true',elapsed:'true',showLogo:'true'}});await r.tick(45);r.emit();assert.equal(track(r).details,'Listening to music');assert.equal(track(r).timestamps,undefined);assert.equal(track(r).assets,undefined);assert.ok(!JSON.stringify(track(r)).includes('test_user'));r.unload();
   r=runtime({settings:{privacyMode:false,clickable:'true',trackLink:'true',listening:'true',shareProfile:'true'}});await r.tick(45);r.emit();assert.equal(track(r).details_url,undefined);assert.equal(track(r).type,0);assert.deepEqual(track(r).buttons,['Last.fm']);r.unload();
 });
 await test('temporary pause remains manual after forward or backward clock discontinuity',async()=>{
   for(const gap of [3600,-300]){let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(10);r.jump(gap);r.emit();await r.tick(1000);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Paused: true/);r.press('resume');await r.tick(50);r.emit();assert.ok(track(r));r.unload();}
 });
 await test('unload guards retained commands and callbacks and ignores late responses',async()=>{
   let r=runtime({proxyHang:true});await r.tick(6);r.unload();let n=r.calls.length,toast=r.toasts.length;r.state.localCommand();r.press('resume');r.press('stop');r.press('diagnostics');r.releaseProxy();await r.tick(60);assert.equal(r.calls.length,n);assert.equal(r.toasts.length,toast);r.emit();assert.equal(track(r),undefined);
 });
 await test('deterministic mixed malformed responses and settings preserve publication invariants',async()=>{
   let r=runtime();let seed=317;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
   const badBodies=[null,{},[],{recenttracks:{track:null}},{recenttracks:{track:[null,1,{name:'x','@attr':{nowplaying:'true'}}]}}];
   for(let i=0;i<32;i++){
    const v=random()%8;
    r.state.apiBody=v===0?badBodies[random()%badBodies.length]:null;
    r.state.privacy=v!==1;r.state.status=v===2?'invisible':v===3?'unknown':'online';
    r.settings.privacyMode=v===4?'false':v===5;
    r.settings.publish=v===6?'true':true;
    r.event('settings');r.emit();await r.tick(45);r.emit();
    const a=track(r);
    if(!r.state.privacy||r.state.status!=='online'||r.settings.publish!==true)assert.equal(a,undefined);
    if(a&&r.settings.privacyMode!==false){assert.equal(a.details,'Listening to music');assert.equal(a.timestamps,undefined);assert.equal(a.assets,undefined);}
    assert.ok(!JSON.stringify(r.last()).includes(key));
   }
   r.unload();
 });
 await test('delayed artwork cannot refill a purged cache after a Last.fm outage',async()=>{
   let r=runtime({proxyHang:true,namedHang:true});await r.tick(12);assert.match(r.report(),/Pending operations:.*named/);r.state.apiStatus=503;await r.tick(13);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Cache entries: 0/);r.releaseProxy();r.releaseNamed();await r.tick(4);assert.match(r.report(),/Cache entries: 0/);assert.match(r.report(),/Proxy: Not checked/);r.state.apiStatus=200;await r.tick(100);r.emit();assert.ok(track(r).assets.large_image.startsWith('mp:'));assert.match(r.report(),/Cache entries: [12]/);r.unload();
 });
 await test('generic mode never classifies artwork in local diagnostics including silent setting changes',async()=>{
   for(const art of [img,'','https://invalid.example/image.png']){let r=runtime({art,settings:{privacyMode:true}});await r.tick(25);r.emit();assert.equal(track(r).details,'Listening to music');assert.match(r.report(),/API images: Hidden by privacy mode/);assert.equal(r.calls.filter(x=>typeof x==='object'||typeof x==='string'&&x.includes('/assets')).length,0);r.unload();}
   let r=runtime();await r.tick(25);assert.match(r.report(),/API images: accepted/);r.settings.privacyMode=true;assert.match(r.report(),/API images: Hidden by privacy mode/);assert.match(r.report(),/Artwork: Artwork disabled/);assert.match(r.report(),/Proxy: Hidden by privacy mode/);assert.match(r.report(),/Logo: Disabled/);r.press('copyDiagnostics');await r.tick(0);assert.match(r.copied.at(-1),/Proxy: Hidden by privacy mode/);assert.ok(!r.copied.at(-1).includes('Actual cover resolved'));r.emit();assert.equal(track(r),undefined);r.unload();
 });
 await test('credential changes cancel temporary resume and require explicit manual resume',async()=>{
   for(const [setting,value] of [['username','another_synthetic_user'],['apiKey','b'.repeat(32)]]){let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(30);r.set(setting,value);let n=r.apiTimes.length;await r.tick(920);r.emit();assert.equal(track(r),undefined);assert.equal(r.apiTimes.length,n);assert.match(r.report(),/Paused: true/);r.press('copyDiagnostics');await r.tick(0);assert.match(r.copied.at(-1),/Temporary pause: false/);r.press('resume');await r.tick(50);r.emit();assert.ok(track(r));r.unload();}
 });
 await test('silent publication disable and re-enable or credential edits cancel temporary resume',async()=>{
   for(const [setting,value] of [['publish',false],['username','another_synthetic_user'],['apiKey','b'.repeat(32)],['privacyMode',true]]){let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(30);const original=r.settings[setting];r.settings[setting]=value;await r.tick(15);r.settings[setting]=original;let n=r.apiTimes.length;await r.tick(920);r.emit();assert.equal(track(r),undefined);assert.equal(r.apiTimes.length,n);assert.match(r.report(),/Paused: true/);r.unload();}
 });
 await test('temporary pause cancels on session reset, application or privacy preference change',async()=>{
   for(const kind of ['ready','application','privacy']){let r=runtime();await r.tick(25);r.press('temporaryPause');await r.tick(10);if(kind==='ready')r.event('ready');else if(kind==='application')r.set('applicationId',OTHER);else r.set('privacyMode',true);await r.tick(950);r.emit();assert.equal(track(r),undefined);assert.match(r.report(),/Paused: true/);r.unload();}
 });
 await test('cosmetic changes preserve timer only after a fresh matching track observation',async()=>{
   let r=runtime();await r.tick(95);r.emit();const start=track(r).timestamps.start;r.set('showLogo',false);r.set('format','artist');r.emit();assert.equal(track(r),undefined);await r.tick(45);r.emit();assert.equal(track(r).timestamps.start,start);assert.equal(track(r).name,'Artist');r.settings.display='track';await r.tick(45);r.emit();assert.equal(track(r).timestamps.start,start);r.unload();
 });
 await test('cosmetic timer seed cannot survive a changed song, privacy loss or credentials change',async()=>{
   for(const kind of ['song','privacy','credential','outage','silent-credential']){let r=runtime();await r.tick(95);r.emit();const start=track(r).timestamps.start;r.set('showLogo',false);if(kind==='song')r.state.song='Different';if(kind==='privacy'){r.state.status='invisible';r.emit();await r.tick(30);r.state.status='online';r.emit();}if(kind==='credential')r.set('username','another_synthetic_user');if(kind==='silent-credential')r.settings.username='another_synthetic_user';if(kind==='outage'){r.state.apiStatus=503;await r.tick(20);r.state.apiStatus=200;}await r.tick(100);r.emit();assert.ok(track(r).timestamps.start>start);r.unload();}
 });
 console.log(`${checks.length} test groups passed`);
})().catch(e=>{console.error(e);process.exitCode=1;});
