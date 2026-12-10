/* Firebase adapter for MIMS V3; no privileged credentials. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,updateProfile,sendEmailVerification} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,getDocFromServer,getDocsFromServer,getCountFromServer,query,where,limit,orderBy,setDoc,updateDoc,deleteDoc,runTransaction,writeBatch,serverTimestamp,Timestamp,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp(window.MIMS_CONFIG), auth=getAuth(app), db=getFirestore(app);
await auth.authStateReady();
const D=(...p)=>doc(db,...p.map(String)), C=(...p)=>collection(db,...p.map(String)), uid=()=>auth.currentUser.uid, P=u=>D('profiles',u), stamp=serverTimestamp, date=v=>Timestamp.fromDate(new Date(v)), nowId=()=>Date.now()*1000+crypto.getRandomValues(new Uint32Array(1))[0]%1000, day=()=>Math.floor((Date.now()+32400000)/86400000);
let currentChannel=1;
const wrap=async f=>{try{return {data:await f(),error:null}}catch(error){return {data:null,error}}};
const get=async ref=>{const s=await getDocFromServer(ref);return s.exists()?s.data():null};
const own=()=>get(P(uid()));
const isAdmin=p=>p?.status==='approved'&&['admin','root'].includes(p.role);
const convert=v=>v instanceof Timestamp?v.toDate().toISOString():Array.isArray(v)?v.map(convert):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,convert(x)])):v;
const all=async(ref,...constraints)=>(await getDocsFromServer(query(ref,...constraints))).docs.map(s=>convert({...s.data(),id:s.data().id??s.id}));
const channels=[{id:1,name:'전체 채팅'},{id:2,name:'자유 대화'},{id:3,name:'회의'},{id:4,name:'프로젝트'},{id:5,name:'아이디어 연구소'},{id:6,name:'관리자 전용',restricted:true}];
const extraIds=Array.from({length:14},(_,i)=>i+7);
async function chatDirectory(staff){const base=channels.filter(c=>!c.restricted||staff);const list=await Promise.all([...base,...extraIds.map(id=>({id,name:'',extra:true}))].map(async c=>{const cfg=await get(D('chat_channel_config',c.id));if(c.extra&&!cfg)return null;return {...c,topic:'',locked:false,slow:0,archived:false,category:'general',...(cfg?{name:cfg.name,topic:cfg.topic,locked:cfg.locked,slow:cfg.slow,archived:!!cfg.archived,category:cfg.category||'general'}:{})}}));return list.filter(Boolean)}
async function ensureProfile(nickname){if(!await get(P(uid())))await setDoc(P(uid()),{id:uid(),nickname:(nickname||auth.currentUser.displayName||'신규 회원').trim().slice(0,30)||'신규 회원',role:'member',status:'pending',points:0,last_day:-1,joined_at:stamp()});}
async function read(table,filters,options={}){
 const eq=k=>filters.find(f=>f[0]===k&&f[1]==='eq')?.[2];
 const p=await own(), admin=isAdmin(p);
 if(table==='applications'){if(!admin)throw Error('관리자 전용');return all(C('applications'),orderBy('created_at','desc'),limit(100));}
 if(table==='profiles'){if(eq('id')){const v=await get(P(eq('id')));return v?[convert(v)]:[]}return all(C('profiles'),...(admin?[]:[where('status','==','approved')]));}
 if(table==='settings'){const v=await get(D('settings','main'));return [v||{maintenance:false}]}
 if(table==='channels')return chatDirectory(admin);
 if(table==='leaders'){const gen=eq('generation');const ids=gen?(gen===5?[4]:[gen]):[1,3,4];const result=(await Promise.all(ids.filter(i=>i!==2||admin).map(async i=>{const v=await get(D(i===2?'classified':'leaders',i));return v?{...convert(v),generation:i}:null}))).filter(Boolean);const current=result.find(x=>x.generation===4);if(current?.successor_name&&(!gen||gen===5))result.push({generation:5,name:current.successor_name,note:'예상 교주 · 미확정'});return gen?result.filter(x=>x.generation===gen):result;}
 if(table==='messages'){const ids=eq('channel_id')?[eq('channel_id')]:(await chatDirectory(admin)).map(c=>c.id);if(eq('channel_id'))currentChannel=eq('channel_id');const constraints=eq('channel_id')&&['id','created_at'].includes(options.sort?.[0])&&options.sort[1]===false&&Number.isFinite(options.n)?[orderBy(options.sort[0],'desc'),limit(options.n)]:[];return (await Promise.all(ids.map(i=>all(C('channels',i,'messages'),...constraints)))).flat()}
 if(table==='reactions'){const cid=eq('channel_id')??currentChannel;return (await all(C('channels',cid,'reactions'))).map(x=>({...x,channel_id:cid}));}
 if(table==='posts'){const kind=eq('kind');let list=await all(C('posts'),...(kind?[where('kind','==',kind)]:[]));if(kind==='suggestion')list=list.concat(await all(C('private_posts'),...(admin?[]:[where('author','==',uid())])));return list;}
 if(table==='point_log')return all(C('point_log'),...(admin?[]:[where('target','==',uid())]));
 if(table==='attendance'){const df=filters.find(f=>f[0]==='day'&&['eq','gte'].includes(f[1]));const idx=df?Math.floor(Date.parse(df[2]+'T00:00:00Z')/86400000):NaN;const constraints=Number.isFinite(idx)?[where('dayIndex',df[1]==='eq'?'==':'>=',idx)]:[];return (await all(C('attendance'),...constraints)).map(v=>({...v,day:new Date(v.dayIndex*86400000).toISOString().slice(0,10)}));}
 return all(C(table));
}
class Q{
 constructor(table,opts){this.table=table;this.opts=opts;this.filters=[];this.sort=null;this.n=Infinity;}
 eq(k,v){this.filters.push([k,'eq',v]);return this} neq(k,v){this.filters.push([k,'neq',v]);return this} gt(k,v){this.filters.push([k,'gt',v]);return this} gte(k,v){this.filters.push([k,'gte',v]);return this} order(k,opt={}){this.sort=[k,opt.ascending!==false];return this} limit(n){this.n=n;return this}
 async run(){try{if(this.opts?.head&&this.table==='messages'&&this.filters.length===0){const p=await own();const ids=(await chatDirectory(isAdmin(p))).map(c=>c.id);const values=await Promise.all(ids.map(id=>getCountFromServer(C('channels',id,'messages'))));return {data:null,count:values.reduce((n,x)=>n+x.data().count,0),error:null};}let data=await read(this.table,this.filters,{sort:this.sort,n:this.n});for(const [k,op,v] of this.filters)data=data.filter(x=>op==='eq'?x[k]===v:op==='neq'?x[k]!==v:op==='gt'?x[k]>v:x[k]>=v);if(this.sort){const [k,asc]=this.sort;data.sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*(asc?1:-1))}const count=data.length;return {data:this.opts?.head?null:data.slice(0,this.n),count,error:null}}catch(error){return {data:null,error}}}
 then(resolve,reject){return this.run().then(resolve,reject)}
}
const digest=async code=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code.trim()))),b=>b.toString(16).padStart(2,'0')).join('');
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const log=(b,action,detail)=>b.set(D('audit',nowId()),{actor:uid(),action,detail,created_at:stamp()});
const M=(id)=>D('channels',currentChannel,'messages',id);
const validMedia=v=>typeof v==='string'&&v.length<=220000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
const mediaRef=(cid,mid)=>D('channels',cid,'media',mid);

const aiIds={'nvidia/nemotron-3-ultra-550b-a55b:free':'ultra','nvidia/nemotron-3.5-super-vl:free':'super-vl','google/gemma-4-31b-it:free':'gemma','nvidia/nemotron-3.5-lightning:free':'lightning','google/gemma-4-26b-a4b-it:free':'gemma26','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free':'nano-omni'};
const aiDefault=()=>({enabled:false,shared:false,overrides:[],model:'nvidia/nemotron-3.5-super-vl:free'});
const aiCfg=()=>D('ai_client_config','main'),aiW=u=>D('ai_wallets',u),aiK=m=>D('ai_client_keys',m==='shared'?'shared':aiIds[m]);
const aiCost=(m,e)=>({'ultra':{xhigh:20,high:15,medium:10},'super-vl':{xhigh:20,high:15,medium:10},gemma:{high:8,medium:7,low:6},lightning:{high:5,medium:3,low:1},gemma26:{high:8,medium:7,low:6},'nano-omni':{high:5,medium:3,low:1}}[aiIds[m]]?.[e]||0);
async function aiChange(target,delta,kind,model='',effort=''){
 const actor=uid(),id=crypto.randomUUID(),ref=aiW(target);
 return runTransaction(db,async t=>{
  if(uid()!==actor)throw Error('로그인 변경');
  const snap=await t.get(ref),old=snap.exists()?snap.data().balance:0,next=old+delta;
  if(!Number.isSafeInteger(next)||next<0||next>1000000)throw Error(next<0?'AI 토큰 부족':'잔액 범위 초과');
  t.set(ref,{balance:next,last_id:id,last_delta:delta,last_kind:kind,last_model:model,last_effort:effort,last_actor:actor,updated_at:stamp()});
  t.set(D('ai_wallets',target,'transactions',id),{delta,kind,model,effort,actor,at:stamp()});
  return {balance:next,id};
 });
}

function communityId(id){if(!Number.isSafeInteger(id)||id<=0)throw Error('게시글 번호 오류');return id}
const postRef=id=>D('posts',communityId(id)),postMedia=id=>D('post_media',communityId(id));
function communityFields(title,body,category,images,pinned){title=String(title||'').trim();body=String(body||'').trim();if(!title||title.length>120||body.length>4000||!['general','question','share','showcase','important','event','update'].includes(category)||!Array.isArray(images)||images.length>3||!images.every(validMedia)||typeof pinned!=='boolean')throw Error('게시글 또는 첨부 형식을 확인하세요.');return {title,body,category,pinned,image_count:images.length}}

const chatCid=c=>{if(!Number.isInteger(c)||c<1||c>20)throw Error('채널 오류');return c},chatMid=m=>{if(!Number.isSafeInteger(m)||m<=0)throw Error('메시지 번호 오류');return m};
const chatMessage=(c,m)=>D('channels',chatCid(c),'messages',chatMid(m));
const timeoutActive=v=>v&&Number(v.seconds)>0&&v.at?.toMillis()+v.seconds*1000>Date.now();
async function chatConfig(c){chatCid(c);const base=channels.find(x=>x.id===c),cfg=await get(D('chat_channel_config',c));if(!base&&!cfg)throw Error('채널 없음');return {id:c,...base,topic:'',locked:false,slow:0,archived:false,category:'general',...cfg}}
async function chatCheck(c){const p=await own();if(p?.status!=='approved'||(c===6&&!isAdmin(p)))throw Error('채널 권한 없음');const [config,t,rate]=await Promise.all([chatConfig(c),get(D('chat_timeouts',uid())),get(D('channels',c,'send_state',uid()))]);if(timeoutActive(t))throw Error('채팅 타임아웃 적용 중 · '+new Date(t.at.toMillis()+t.seconds*1000).toLocaleString('ko-KR')+'까지');if(config.archived)throw Error('보관된 채널입니다.');if(!isAdmin(p)&&config.locked)throw Error('관리자가 채널을 잠갔습니다.');if(!isAdmin(p)&&config.slow&&rate?.at?.toMillis()+config.slow*1000>Date.now())throw Error('슬로우 모드 · 잠시 후 다시 보내세요.');return config}
const handlers={
 async chat_status({cid}){const actor=uid();const [config,t,rate]=await Promise.all([chatConfig(cid),get(D('chat_timeouts',actor)),get(D('channels',cid,'send_state',actor))]);return {config:convert(config),timeout:t?convert(t):null,last:rate?.at?convert(rate.at):null}},
 async chat_timeout({target,seconds,reason}){const actor=uid(),[p,t]=await Promise.all([own(),get(P(target))]);if(!isAdmin(p)||!t||target===actor||t.role==='root'||(p.role!=='root'&&t.role!=='member'))throw Error('제재 권한 없음');if(![0,60,300,600,1800,3600,86400,604800,2419200].includes(seconds))throw Error('시간 오류');reason=String(reason||'').trim().slice(0,200);const b=writeBatch(db);b.set(D('chat_timeouts',target),{seconds,reason,actor,at:stamp()});log(b,'chat_timeout',target+' / '+seconds+'s');await b.commit()},
 async chat_timeout_get({target}){if(!isAdmin(await own()))throw Error('관리자 전용');return convert(await get(D('chat_timeouts',target)))},
 async chat_channel_save({cid,name,topic,locked,slow,category='general',archived=false}){if(!isAdmin(await own()))throw Error('관리자 전용');chatCid(cid);name=String(name||'').trim();topic=String(topic||'').trim();if(!name||name.length>40||topic.length>200||typeof locked!=='boolean'||typeof archived!=='boolean'||(cid<=6&&archived)||!['general','work','social'].includes(category)||![0,5,10,15,30,60,120,300,600].includes(slow))throw Error('채널 설정 오류');const b=writeBatch(db);b.set(D('chat_channel_config',cid),{name,topic,locked,slow,category,archived,actor:uid(),at:stamp()});log(b,'chat_channel',String(cid));await b.commit()},
 async chat_channel_create({name,topic,category}){if(!isAdmin(await own()))throw Error('관리자 전용');name=String(name||'').trim();topic=String(topic||'').trim();if(!name||name.length>40||topic.length>200||!['general','work','social'].includes(category))throw Error('채널 설정 오류');return runTransaction(db,async t=>{const slots=await Promise.all(extraIds.map(id=>t.get(D('chat_channel_config',id))));const i=slots.findIndex(x=>!x.exists());if(i<0)throw Error('추가 채널 한도 14개');const id=extraIds[i];t.set(D('chat_channel_config',id),{name,topic,category,locked:false,slow:0,archived:false,actor:uid(),at:stamp()});return id})},
 async chat_pin({cid,mid,pinned}){if(!isAdmin(await own())||typeof pinned!=='boolean')throw Error('관리자 전용');await updateDoc(chatMessage(cid,mid),{pinned})},
 async chat_pins({cid}){chatCid(cid);return (await all(C('channels',cid,'messages'),where('pinned','==',true),limit(100))).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))},
 async chat_report({cid,mid,reason}){chatCid(cid);chatMid(mid);reason=String(reason||'').trim();if(!reason||reason.length>300)throw Error('신고 사유 1~300자');const ref=D('chat_reports',uid()+'_'+cid+'_'+mid);await setDoc(ref,{cid,mid,reporter:uid(),reason,status:'open',at:stamp()})},
 async chat_reports(){if(!isAdmin(await own()))throw Error('관리자 전용');const reports=await all(C('chat_reports'),orderBy('at','desc'),limit(100));return Promise.all(reports.map(async r=>({...r,message:convert(await get(chatMessage(r.cid,r.mid)))})))},
 async chat_report_resolve({id,status}){if(!isAdmin(await own())||!['resolved','dismissed'].includes(status))throw Error('관리자 전용');await updateDoc(D('chat_reports',id),{status,reviewer:uid(),reviewed_at:stamp()})},

 async community_save({id,kind,title,body,category,images=[],pinned=false}){const actor=uid(),p=await own(),staff=isAdmin(p);if(p?.status!=='approved'||!['board','notice'].includes(kind)||(kind==='notice'&&!staff))throw Error('작성 권한 없음');const fields=communityFields(title,body,category,images,pinned);if(id==null){id=nowId();if(!staff&&pinned)throw Error('고정은 관리자 전용');const b=writeBatch(db);b.set(postRef(id),{id,kind,...fields,author:actor,status:'open',private:false,answer:'',event_at:null,created_at:stamp(),edited_at:null});if(images.length)b.set(postMedia(id),{images,updated_by:actor,updated_at:stamp()});await b.commit();return id}
  const ref=postRef(id),media=postMedia(id);await runTransaction(db,async t=>{const snap=await t.get(ref);if(!snap.exists())throw Error('게시글이 삭제되었습니다.');const old=snap.data();if(old.kind!==kind||(!staff&&(old.author!==actor||kind!=='board'||pinned!==(old.pinned||false))))throw Error('수정 권한 없음');if(uid()!==actor)throw Error('로그인 변경');t.update(ref,{...fields,edited_at:stamp()});if(images.length)t.set(media,{images,updated_by:actor,updated_at:stamp()});else if(old.image_count)t.delete(media)});return id
 },
 async community_pin({id,pinned}){if(!isAdmin(await own())||typeof pinned!=='boolean')throw Error('관리자 전용');await updateDoc(postRef(id),{pinned,edited_at:stamp()})},
 async community_delete({id}){const p=await own(),actor=uid(),ref=postRef(id);await runTransaction(db,async t=>{const snap=await t.get(ref);if(!snap.exists())return;const old=snap.data();if(!['board','notice'].includes(old.kind)||(!isAdmin(p)&&(old.kind!=='board'||old.author!==actor)))throw Error('삭제 권한 없음');if(uid()!==actor)throw Error('로그인 변경');t.delete(ref);if(old.image_count)t.delete(postMedia(id))})},
 async community_images({id}){const x=await get(postRef(id));if(!x||!['board','notice'].includes(x.kind))throw Error('게시글 없음');if(!x.image_count)return [];const m=await get(postMedia(id));return Array.isArray(m?.images)&&m.images.length<=3&&m.images.every(validMedia)?m.images:[]},
 async community_detail({id}){const actor=uid(),ref=postRef(id),post=await get(ref);if(!post||!['board','notice'].includes(post.kind))throw Error('게시글 없음');const likes=C('posts',id,'likes'),comments=C('posts',id,'comments');const [images,cs,n,liked]=await Promise.all([post.image_count?get(postMedia(id)):null,all(comments,orderBy('created_at','desc'),limit(100)),getCountFromServer(likes),get(D('posts',id,'likes',actor))]);return {post:convert(post),images:Array.isArray(images?.images)&&images.images.length<=3&&images.images.every(validMedia)?images.images:[],comments:cs.reverse(),likes:n.data().count,liked:!!liked}},
 async community_comment({id,cid,body,remove=false}){communityId(id);const actor=uid();if(cid!=null&&!/^[a-f0-9-]{36}$/.test(cid))throw Error('댓글 번호 오류');const ref=D('posts',id,'comments',cid||crypto.randomUUID());if(remove){if(!cid)throw Error('댓글 번호 오류');await deleteDoc(ref);return true}body=String(body||'').trim();if(!body||body.length>1000)throw Error('댓글은 1~1000자입니다.');if(cid)await updateDoc(ref,{body,edited_at:stamp()});else await setDoc(ref,{author:actor,body,created_at:stamp(),edited_at:null});return true},
 async community_like({id}){communityId(id);const ref=D('posts',id,'likes',uid());return runTransaction(db,async t=>{const snap=await t.get(ref);if(snap.exists()){t.delete(ref);return false}t.set(ref,{created_at:stamp()});return true})},

 async ai_status(){const c=await get(aiCfg())||aiDefault();return {...c,version:73,configured:c.enabled&&(c.shared||c.overrides.length>0)}},
 async ai_wallet(){const u=uid(),w=await get(aiW(u));const history=await all(C('ai_wallets',u,'transactions'),orderBy('at','desc'),limit(30));return {balance:w?.balance||0,pending:false,history:history.map(x=>({delta:x.delta,at:x.at,reason:x.kind==='refund'?'AI 실패 환급':['spend','success'].includes(x.kind)?'AI 질문 · '+x.model+' / '+x.effort:x.delta>0?'관리자 지급':'관리자 회수'}))}},
 async ai_grant({target,amount}){const profile=await own();if(profile?.status!=='approved'||profile.role!=='root')throw Error('AI 토큰 지급·회수는 ROOT 전용입니다.');if(typeof target!=='string'||!Number.isSafeInteger(amount)||!amount||Math.abs(amount)>100000)throw Error('수량 확인');return aiChange(target,amount,'grant')},
 async ai_config({key,scope='shared',model,enabled,remove=false}){if(!isAdmin(await own()))throw Error('관리자 전용');if(scope!=='shared'&&!Object.hasOwn(aiIds,scope))throw Error('모델 범위 오류');if(!Object.hasOwn(aiIds,model)||typeof enabled!=='boolean')throw Error('설정 오류');if(key&&!/^sk-or-v1-[A-Za-z0-9_-]{20,200}$/.test(key))throw Error('키 형식 오류');
  await runTransaction(db,async t=>{const snap=await t.get(aiCfg()),c=snap.exists()?snap.data():aiDefault();let next={...c,model,enabled};if(remove){t.delete(aiK(scope));if(scope==='shared')next.shared=false;else next.overrides=next.overrides.filter(m=>m!==scope)}else if(key){t.set(aiK(scope),{key});if(scope==='shared')next.shared=true;else next.overrides=[...new Set([...next.overrides,scope])]}if(!next.shared&&!next.overrides.length)next.enabled=false;t.set(aiCfg(),next)});return true},
 async ai_admin_key({scope='shared'}){if(!isAdmin(await own()))throw Error('관리자 전용');if(scope!=='shared'&&!Object.hasOwn(aiIds,scope))throw Error('모델 범위 오류');return (await get(aiK(scope)))?.key||null},
 async ai_prepare({model,effort,scope:preferred}){const u=uid(),cost=aiCost(model,effort),[c,w]=await Promise.all([get(aiCfg()),get(aiW(u))]);if(!c?.enabled||!cost||(!c.shared&&!c.overrides.includes(model)))throw Error('선택 모델 공용 키 미등록');if((w?.balance||0)<cost)throw Error('AI 토큰 부족');const scope=preferred||(c.overrides.includes(model)?model:'shared');if(!(scope==='shared'&&c.shared)&&!(scope===model&&c.overrides.includes(model)))throw Error('선택 키 미등록');const k=await get(aiK(scope));if(!k?.key)throw Error('공용 키가 없습니다.');return {key:k.key,cost,scope,owner:u,balance:w.balance}},
 async ai_charge_success({model,effort,owner}){if(uid()!==owner)throw Error('로그인 변경');const cost=aiCost(model,effort);if(!cost)throw Error('요금 설정 오류');const charge=await aiChange(owner,-cost,'success',model,effort);return {...charge,cost}},
 async ai_spend({model,effort}){const c=await get(aiCfg()),cost=aiCost(model,effort);if(!c?.enabled||!cost||(!c.shared&&!c.overrides.includes(model)))throw Error('선택 모델의 공용 키가 활성화되지 않았습니다.');const charge=await aiChange(uid(),-cost,'spend',model,effort);return {...charge,cost,scope:c.overrides.includes(model)?model:'shared'}},
 async ai_refund({id,owner}){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||uid()!==owner)throw Error('환급 요청 오류');const actor=uid(),ref=aiW(actor),origin=D('ai_wallets',actor,'transactions',id),refund=D('ai_wallets',actor,'transactions','r-'+id);
  return runTransaction(db,async t=>{if(uid()!==actor)throw Error('로그인 변경');const [w,o,r]=await Promise.all([t.get(ref),t.get(origin),t.get(refund)]);if(!w.exists()||!o.exists())throw Error('원래 거래 없음');if(r.exists())return {balance:w.data().balance,already:true};const l=o.data(),delta=-l.delta,next=w.data().balance+delta;if(l.kind!=='spend'||l.actor!==actor||!Number.isSafeInteger(delta)||delta<=0||next>1000000)throw Error('환급할 수 없는 거래');t.set(ref,{balance:next,last_id:'r-'+id,last_delta:delta,last_kind:'refund',last_model:l.model,last_effort:l.effort,last_actor:actor,updated_at:stamp(),refund_of:id});t.set(refund,{delta,kind:'refund',model:l.model,effort:l.effort,actor,at:stamp(),refund_of:id});return {balance:next,already:false}});
 },
 async ai_get_key({scope}){if(scope!=='shared'&&!Object.hasOwn(aiIds,scope))throw Error('모델 범위 오류');const value=await get(aiK(scope));if(!value?.key)throw Error('공용 API 키가 없습니다. 관리자에게 문의하세요.');return value.key},

 async read_chat_image({cid,mid}){const v=await get(mediaRef(cid,mid));return v&&validMedia(v.data)?v.data:null},
 async read_archive_image({generation}){if(![1,2,3,4].includes(generation))throw Error('잘못된 기록');const v=await get(D('leader_media',generation));return v&&validMedia(v.data)?v.data:null},
 async save_archive_image({generation,image}){const p=await own();if(p?.role!=='root'||p?.status!=='approved')throw Error('ROOT 전용 기능');if(![1,2,3,4].includes(generation)||!validMedia(image))throw Error('이미지 형식 또는 크기 오류');await setDoc(D('leader_media',generation),{data:image,updated_by:uid(),updated_at:stamp()})},
 async delete_archive_image({generation}){const p=await own();if(p?.role!=='root'||p?.status!=='approved'||![1,2,3,4].includes(generation))throw Error('권한 없음');await deleteDoc(D('leader_media',generation))},
 async review_application({id,action}){if(!isAdmin(await own()))throw Error('관리자 전용');if(!['pending','accepted','rejected','delete'].includes(action))throw Error('잘못된 상태');const ref=D('applications',id);if(action==='delete')await deleteDoc(ref);else await updateDoc(ref,{status:action,reviewed_at:stamp(),reviewed_by:uid()});},
 async save_leader({generation,name,note}){const p=await own();if(p?.role!=='root'||p?.status!=='approved')throw Error('ROOT 전용 기능');if(![1,2,3,4].includes(generation)||typeof name!=='string'||!name.trim()||name.trim().length>80||typeof note!=='string'||note.length>200)throw Error('기록을 확인하세요');await setDoc(D(generation===2?'classified':'leaders',generation),{generation,name:name.trim(),note:note.trim()},{merge:true});},
 async save_command({successor,chief}){const p=await own();if(p?.role!=='root'||p?.status!=='approved')throw Error('ROOT 전용 기능');if(typeof successor!=='string'||!successor.trim()||successor.trim().length>80||typeof chief!=='string'||!chief.trim()||chief.trim().length>80)throw Error('이름을 확인하세요');await setDoc(D('leaders',4),{generation:4,successor_name:successor.trim(),chief_name:chief.trim()},{merge:true});},
 async redeem({code}){const k=await digest(code);await runTransaction(db,async t=>{const i=await t.get(D('invites',k));if(!i.exists()||i.data().remaining<=0||i.data().expires_at.toMillis()<=Date.now())throw Error('유효하지 않은 초대 코드');t.update(i.ref,{remaining:i.data().remaining-1,last_used_by:uid()});t.update(P(uid()),{status:'approved',invite_id:k})})},
 async create_invite({label,uses,hours}){const token=newCode(),k=await digest(token);await setDoc(D('invites',k),{label,remaining:uses,expires_at:Timestamp.fromMillis(Date.now()+hours*3600000),created_at:stamp(),last_used_by:''});return token},
 async list_invites(){return all(C('invites'))},
 async revoke_invite({iid}){await updateDoc(D('invites',iid),{remaining:0})},
 async manage_user({target,new_role,new_status}){const b=writeBatch(db);b.update(P(target),{role:new_role,status:new_status});log(b,'permission',target+' → '+new_role+'/'+new_status);await b.commit()},
 async set_maintenance({enabled}){await setDoc(D('settings','main'),{maintenance:enabled})},
 async send_message({cid,content,reply,image}){const actor=uid();chatCid(cid);await chatCheck(cid);if(uid()!==actor)throw Error('로그인 변경');const id=nowId(),ref=chatMessage(cid,id),message={id,channel_id:cid,author:actor,body:content.trim(),reply_to:reply||null,created_at:stamp(),edited_at:null};if(message.body.length>2000||(!message.body&&!image))throw Error('메시지 내용 확인');const b=writeBatch(db);if(image){if(!validMedia(image))throw Error('이미지 크기 또는 형식 오류');b.set(ref,{...message,has_image:true});b.set(mediaRef(cid,id),{data:image,author:actor,created_at:stamp()})}else b.set(ref,message);b.set(D('channels',cid,'send_state',actor),{at:stamp(),mid:id});await b.commit()},
 async change_message({cid,mid,content,remove}){const channel=cid??currentChannel,ref=D('channels',channel,'messages',mid);if(remove){const old=await get(ref);if(!old)return;if(old.has_image===true){const batch=writeBatch(db);batch.delete(ref);batch.delete(mediaRef(channel,mid));await batch.commit()}else await deleteDoc(ref)}else await updateDoc(ref,{body:content.trim(),edited_at:stamp()})},
 async react({cid,mid,symbol}){const ref=D('channels',cid??currentChannel,'reactions',mid+'_'+uid()+'_'+symbol);await runTransaction(db,async t=>{const d=await t.get(ref);if(d.exists())t.delete(ref);else t.set(ref,{message_id:mid,user_id:uid(),emoji:symbol})})},
 async check_in(){const k=uid()+'_'+day();await runTransaction(db,async t=>{const p=(await t.get(P(uid()))).data();if(p.last_day>=day())throw Error('이미 출석했습니다');t.update(P(uid()),{points:p.points+10,last_day:day()});t.set(D('attendance',k),{user_id:uid(),dayIndex:day(),created_at:stamp()});t.set(D('point_log',k),{target:uid(),actor:uid(),delta:10,reason:'출석',created_at:stamp()})})},
 async adjust_points({target,amount,reason}){await runTransaction(db,async t=>{const p=(await t.get(P(target))).data();t.update(P(target),{points:p.points+amount});t.set(D('point_log',nowId()),{target,actor:uid(),delta:amount,reason,created_at:stamp()});log(t,'points',target+' / '+amount)})},
 async add_post({category,heading,content,hidden,schedule}){const id=nowId(),priv=category==='suggestion'&&!!hidden;await setDoc(D(priv?'private_posts':'posts',id),{id,kind:category,title:heading,body:content,author:uid(),status:'open',private:priv,answer:'',event_at:schedule?date(schedule):null,created_at:stamp()})},
 async update_post({pid,next_status,response,remove}){let ref=D('posts',pid);if(!await get(ref))ref=D('private_posts',pid);if(remove)await deleteDoc(ref);else await updateDoc(ref,isAdmin(await own())?{status:next_status,answer:response}:{status:next_status})},
 async add_poll({heading,choices,deadline}){const id=nowId();await setDoc(D('polls',id),{id,title:heading,options:choices,closes_at:date(deadline),author:uid(),created_at:stamp(),totals:Object.fromEntries(choices.map((_,i)=>[String(i+1),0]))})},
 async cast_vote({pid,selected}){const ref=D('polls',pid), v=D('polls',pid,'votes',uid()), key=String(selected);await runTransaction(db,async t=>{const p=(await t.get(ref)).data(), old=await t.get(v);if(old.exists())throw Error('이미 투표했습니다');t.update(ref,{totals:{...p.totals,[key]:p.totals[key]+1}});t.set(v,{choice:key})})},
 async poll_results({pid}){const [p,v]=await Promise.all([get(D('polls',pid)),get(D('polls',pid,'votes',uid()))]);return Object.entries(p.totals).map(([k,total])=>({choice:Number(k),total,mine:v?.choice===k}))}
};
window.MIMS_FIREBASE={
 from:table=>({select:(_,opts)=>new Q(table,opts)}),
 rpc:(fn,args)=>wrap(()=>handlers[fn](args||{})),
 auth:{
  getIdToken:async()=>{if(!auth.currentUser||auth.currentUser.isAnonymous)throw Error('로그인이 필요합니다.');return auth.currentUser.getIdToken()},
  getSession:async()=>({data:{session:auth.currentUser?{user:{id:uid(),email:auth.currentUser.email}}:null}}),
  signUp:({email,password,options})=>wrap(async()=>{const c=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(c.user,{displayName:options?.data?.nickname||'신규 회원'});await ensureProfile(options?.data?.nickname);await sendEmailVerification(c.user).catch(()=>{});await signOut(auth);return c.user}),
  signInWithPassword:({email,password})=>wrap(async()=>{const c=await signInWithEmailAndPassword(auth,email,password);await ensureProfile();return c.user}),
  resetPasswordForEmail:email=>wrap(()=>sendPasswordResetEmail(auth,email)),
  signOut:()=>wrap(()=>signOut(auth)),
  onAuthStateChange:fn=>onAuthStateChanged(auth,u=>{if(!u)fn('SIGNED_OUT')})
 },
 channel:()=>({on(_type,_filter,callback){this.callback=callback;return this},subscribe(){let unsub=null,last=null;const timer=setInterval(()=>{if(last===currentChannel)return;last=currentChannel;unsub?.();unsub=onSnapshot(C('channels',last,'messages'),()=>this.callback?.(),()=>{});},500);this.close=()=>{clearInterval(timer);unsub?.()};return this}}),
 watchChat(cid,onChange,onError){const refs=[query(C('channels',cid,'messages'),orderBy('created_at','desc'),limit(100)),query(C('channels',cid,'reactions'),limit(1000)),D('chat_channel_config',cid),D('chat_timeouts',uid()),D('channels',cid,'send_state',uid())];const unsub=refs.map(ref=>onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites)onChange()},err=>onError?.(err)));return ()=>unsub.forEach(fn=>fn())},
 removeChannel:async c=>c.close?.(),
 ensureProfile
};
