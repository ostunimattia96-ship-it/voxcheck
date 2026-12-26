'use strict';
/* =====================================================================
   Vox Check: analisi spettrale, EQ consigliata, rilevamento innesco.
   Tutto gira in locale nel browser. Nessun dato esce dal computer.
   ===================================================================== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmtF=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'').replace('.',',')+' kHz':Math.round(f)+' Hz';
const fmtDb=g=>(g>0?'+':g<0?'−':'')+Math.abs(g).toFixed(1).replace('.0','').replace('.',',')+' dB';
const NOTES=['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'];
function noteName(f){const m=Math.round(69+12*Math.log2(f/440));return NOTES[((m%12)+12)%12]+(Math.floor(m/12)-1)}

/* ---------------- biquad (Audio EQ Cookbook) ---------------- */
let FS=48000;
function coef(t,f0,g,Q){
  const w=2*Math.PI*f0/FS,c=Math.cos(w),s=Math.sin(w),A=Math.pow(10,g/40),al=s/(2*Q);
  let b0,b1,b2,a0,a1,a2;
  if(t==='pk'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A}
  else if(t==='ls'){const k=2*Math.sqrt(A)*al;
    b0=A*((A+1)-(A-1)*c+k);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-k);
    a0=(A+1)+(A-1)*c+k;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-k}
  else if(t==='hs'){const k=2*Math.sqrt(A)*al;
    b0=A*((A+1)+(A-1)*c+k);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-k);
    a0=(A+1)-(A-1)*c+k;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-k}
  else{b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2;a0=1+al;a1=-2*c;a2=1-al}
  return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
}
function magDb(k,f){
  const w=2*Math.PI*f/FS,c1=Math.cos(w),s1=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
  const nr=k[0]+k[1]*c1+k[2]*c2,ni=-(k[1]*s1+k[2]*s2),dr=1+k[3]*c1+k[4]*c2,di=-(k[3]*s1+k[4]*s2);
  return 10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di));
}
/* banda = {t:'hp'|'pk'|'ls'|'hs', f, g (hp: dB/ott), q, why} */
function bandDb(b,f){
  if(b.t==='hp')return Math.round(b.g/12)*magDb(coef('hp',b.f,0,0.7071),f);
  return magDb(coef(b.t,b.f,b.g,b.q),f);
}
const eqDb=(bands,f)=>bands.reduce((s,b)=>s+bandDb(b,f),0);

/* ---------------- profili e target (dB rispetto a 1 kHz) ---------------- */
const VT=[[40,-30],[63,-22],[100,-8],[160,2],[250,5],[400,3],[630,1],[1000,0],[1600,-2],[2500,-5],[4000,-8],[6300,-12],[10000,-18],[16000,-28],[20000,-36]];
const VF=[[40,-36],[63,-30],[100,-20],[160,-8],[250,2],[400,4],[630,2],[1000,0],[1600,-2],[2500,-5],[4000,-8],[6300,-12],[10000,-18],[16000,-28],[20000,-36]];
const PROFILES={
 'vm-p':{name:'Voce uomo · parlato',hp:100,ref:[250,3000],pts:VT,voice:true},
 'vf-p':{name:'Voce donna · parlato',hp:130,ref:[300,3000],pts:VF,voice:true},
 'vm-c':{name:'Voce uomo · cantato',hp:80,ref:[250,3000],voice:true,
   pts:[[40,-30],[63,-22],[100,-6],[160,3],[250,4],[400,2],[630,1],[1000,0],[1600,-2],[2500,-4],[4000,-6],[6300,-10],[10000,-15],[16000,-25],[20000,-34]]},
 'vf-c':{name:'Voce donna · cantato',hp:110,ref:[300,3000],voice:true,
   pts:[[40,-36],[63,-30],[100,-18],[160,-6],[250,3],[400,3],[630,2],[1000,0],[1600,-2],[2500,-4],[4000,-6],[6300,-10],[10000,-15],[16000,-25],[20000,-34]]},
 'ac':{name:'Chitarra acustica',hp:80,ref:[200,2500],
   pts:[[40,-30],[63,-20],[100,-9],[160,-2],[250,0],[400,0],[630,-1],[1000,-3],[1600,-5],[2500,-7],[4000,-10],[6300,-14],[10000,-20],[16000,-30],[20000,-38]]},
 'el':{name:'Chitarra elettrica',hp:80,ref:[200,2500],
   pts:[[40,-30],[63,-20],[100,-8],[160,-1],[250,1],[400,2],[630,2],[1000,1],[1600,1],[2500,0],[4000,-4],[6300,-12],[10000,-24],[16000,-40],[20000,-50]]},
 'ba':{name:'Basso',hp:35,ref:[50,300],
   pts:[[25,-20],[40,-8],[63,0],[100,2],[160,-1],[250,-5],[400,-9],[630,-13],[1000,-17],[1600,-22],[2500,-28],[4000,-34],[10000,-46],[20000,-60]]},
 'ke':{name:'Piano / tastiera',hp:40,ref:[100,2000],
   pts:[[30,-20],[63,-9],[100,-3],[160,0],[250,1],[400,0],[630,-1],[1000,-3],[1600,-5],[2500,-7],[4000,-10],[6300,-14],[10000,-20],[16000,-28],[20000,-36]]},
  'cl':{name:'Chitarra classica',hp:80,ref:[200,2500],
    pts:[[40,-32],[63,-22],[100,-10],[160,-2],[250,0],[400,0],[630,-1],[1000,-3],[1600,-6],[2500,-9],[4000,-13],[6300,-18],[10000,-26],[16000,-36],[20000,-44]]},
  'sx':{name:'Sax',hp:90,ref:[250,3000],
    pts:[[40,-34],[63,-26],[100,-14],[160,-4],[250,1],[400,2],[630,1],[1000,0],[1600,-1],[2500,-3],[4000,-7],[6300,-12],[10000,-19],[16000,-28],[20000,-36]]},
  'vl':{name:'Violino',hp:150,ref:[300,4000],
    pts:[[40,-40],[100,-30],[160,-18],[250,-6],[400,1],[630,2],[1000,1],[1600,0],[2500,-1],[4000,-4],[6300,-8],[10000,-14],[16000,-22],[20000,-30]]},
  'pc':{name:'Percussioni (conga, cajon, varie)',hp:60,ref:[200,4000],
    pts:[[40,-20],[63,-10],[100,-4],[160,0],[250,0],[400,-1],[630,-2],[1000,-3],[1600,-4],[2500,-5],[4000,-7],[6300,-9],[10000,-13],[16000,-22],[20000,-30]]},
  'dk':{name:'Batteria · cassa',hp:30,ref:[50,400],
    pts:[[25,-12],[40,-3],[63,2],[100,3],[160,-1],[250,-6],[400,-10],[630,-10],[1000,-8],[2500,-5],[4000,-6],[6300,-12],[10000,-20],[20000,-40]]},
  'dr':{name:'Batteria · rullante',hp:80,ref:[150,4000],
    pts:[[40,-30],[63,-22],[100,-10],[160,0],[250,1],[400,-2],[630,-4],[1000,-4],[2500,-3],[4000,-4],[6300,-7],[10000,-12],[16000,-22],[20000,-30]]},
  'dt':{name:'Batteria · tom',hp:70,ref:[100,3000],
    pts:[[40,-26],[63,-14],[100,-3],[160,2],[250,2],[400,-2],[630,-5],[1000,-5],[2500,-4],[4000,-6],[6300,-10],[10000,-17],[20000,-36]]},
  'df':{name:'Batteria · timpano (floor tom)',hp:45,ref:[60,1500],
    pts:[[30,-14],[50,-2],[80,3],[120,2],[200,0],[400,-4],[800,-7],[1600,-6],[3000,-5],[5000,-8],[8000,-14],[20000,-38]]},
  'dh':{name:'Batteria · charleston',hp:300,ref:[3000,12000],
    pts:[[100,-40],[250,-28],[500,-18],[1000,-10],[2000,-4],[4000,0],[6300,1],[10000,0],[16000,-6],[20000,-12]]},
  'do':{name:'Batteria · overhead / piatti',hp:120,ref:[200,8000],
    pts:[[40,-34],[100,-16],[160,-6],[250,-2],[630,-1],[1000,-1],[2500,-1],[4000,-2],[8000,-5],[12500,-9],[20000,-18]]}
};
function interp(pts,f){
  if(f<=pts[0][0])return pts[0][1];
  for(let i=1;i<pts.length;i++){
    if(f<=pts[i][0]){const [f0,d0]=pts[i-1],[f1,d1]=pts[i];const x=Math.log(f/f0)/Math.log(f1/f0);return d0+(d1-d0)*x}
  }
  return pts[pts.length-1][1];
}

/* ---------------- sensazioni: dizionario italiano ---------------- */
const FEELS=[
 {id:'rimbombo',label:'rimbombo nei bassi',re:/rimbomb|boom|bassi (troppi|esagerat|tanti)|troppi bassi|gonfi|gonfia|rombo|pesante/,f:100,w:1.0,db:3},
 {id:'fango',label:'fango, impastato',re:/fang|impast|pastos|confus|sporc|melm/,f:300,w:0.8,db:3},
 {id:'scatola',label:'scatola, cavo',re:/scatol|cartone|cav[oa]\b|chius[oa]/,f:550,w:0.8,db:3},
 {id:'nasale',label:'nasale, telefono',re:/nasal|megafon|telefon|nasell/,f:1000,w:0.6,db:3},
 {id:'aspro',label:'aspro, duro, tagliente',re:/asp[ro]|aspra|dur[oa]\b|taglient|aggressiv|stanc|fastidios|urlat/,f:3000,w:0.7,db:3},
 {id:'sibil',label:'sibilanti taglienti',re:/sibil|le esse|esse tagli/,f:7000,w:0.5,db:3,deess:true},
 {id:'cupo',label:'cupo, poca aria',re:/cup[oa]\b|spent[oa]|opac|scur[oa]\b|senza aria|poca aria|smorzat|ovattat|manca(no)? (le )?alte|poche alte/,f:8000,w:1.4,db:-3},
 {id:'sottile',label:'sottile, senza corpo',re:/sottil|magr[oa]|senza corpo|poco corpo|povera|fredd[oa]|pochi bassi|poco basso|poca bassa/,f:150,w:1.0,db:-3},
 {id:'coperto',label:'coperto, poca presenza',re:/coperta|coperto|poca presenza|poco presen|non si capisc|poco chiar|poco intelleg|indietro|sepolt/,f:3000,w:0.7,db:-3},
 {id:'troppaaria',label:'troppa aria, frizzante',re:/troppa aria|frizzant|troppo brillant|squillant|argentin|troppe alte/,f:10000,w:1.5,db:3},
 {id:'metallico',label:'metallico',re:/metallic|latta|plasticos/,f:5000,w:0.7,db:3},
 {id:'fischio',label:'rischio di fischio',re:/fischia|feedback|innesc|rientr|larsen/,flag:'feedback'}
];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function parseFeel(text){
  const t=' '+norm(text)+' ',out=[];let flags=[];
  for(const e of FEELS){
    const m=e.re.exec(t);if(!m)continue;
    const before=t.slice(Math.max(0,m.index-22),m.index);
    if(/\bnon\s+(e\s+|ho\s+|sembra\s+|mi\s+pare\s+)?(troppo\s+|per niente\s+)?$/.test(before))continue;
    let mod=1,tag='';
    if(/(molto|troppo|tanto|parecchio|decisamente|estremamente|davvero)\s*(\w+\s)?$/.test(before)){mod=1.6;tag='molto '}
    else if(/(un po|leggermente|appena|lievemente|poco)\s*(\w+\s)?$/.test(before)){mod=0.5;tag='un po\' '}
    if(e.flag){flags.push(e.flag);out.push({id:e.id,label:e.label,mod:1,tag:''});continue}
    out.push({id:e.id,label:e.label,f:e.f,w:e.w,db:e.db*mod,tag,deess:e.deess});
  }
  return {items:out,flags};
}
function feelDelta(items,f){
  let d=0;
  for(const it of items){ if(it.f==null)continue;
    const x=Math.log2(f/it.f),s=it.w/2;d+=it.db*Math.exp(-0.5*(x/s)*(x/s));}
  return d;
}

/* ---------------- motore audio ---------------- */
const FFT=16384;
const A={ctx:null,an:null,stream:null,kind:null,fd:null,td:null,sr:48000,timer:null,fileBuf:null,fileSrc:null,nodes:[],P:null,bandLo:[],bandHi:[],centers:[],bandDb:null,bandPk:null,fbOsc:null};
const S={mixer:null,profile:'vm-p',mic:'g',tilt:0,feel:{items:[],flags:[],text:''},rec:null,ltas:null,fine:null,usedSec:0,result:null,lastLevel:{peak:-120,rms:-120},sens:1,tracks:[],hits:[],status:'ok',peakHold:null};
(function loadPrefs(){try{const p=JSON.parse(localStorage.getItem('voxcheck')||'{}');
  if(p.profile&&PROFILES[p.profile])S.profile=p.profile; if(p.mic)S.mic=p.mic; if(typeof p.tilt==='number')S.tilt=p.tilt; if(p.sens)S.sens=p.sens;}catch(e){}})();
const savePrefs=()=>{try{localStorage.setItem('voxcheck',JSON.stringify({profile:S.profile,mic:S.mic,tilt:S.tilt,sens:S.sens}))}catch(e){}};

function setupBands(){
  A.centers=[];A.bandLo=[];A.bandHi=[];
  const binHz=A.sr/FFT;
  for(let k=0;;k++){
    const fc=25*Math.pow(2,k/6);if(fc>18000)break;
    A.centers.push(fc);
    const lo=Math.ceil(fc/Math.pow(2,1/12)/binHz),hi=Math.floor(fc*Math.pow(2,1/12)/binHz);
    if(hi<lo){const b=Math.round(fc/binHz);A.bandLo.push(b);A.bandHi.push(b)}else{A.bandLo.push(lo);A.bandHi.push(hi)}
  }
  A.bandW=A.centers.map(fc=>10*Math.log10(Math.max(fc*(Math.pow(2,1/12)-Math.pow(2,-1/12))/binHz,0.05)));
  const NB=FFT/2;A.wPa=new Float32Array(NB);A.wPc=new Float32Array(NB);
  for(let i=1;i<NB;i++){const f=i*binHz,f2=f*f;
    const ra=(12194*12194*f2*f2)/((f2+20.6*20.6)*Math.sqrt((f2+107.7*107.7)*(f2+737.9*737.9))*(f2+12194*12194));
    const rc=(12194*12194*f2)/((f2+20.6*20.6)*(f2+12194*12194));
    A.wPa[i]=Math.pow(10,(20*Math.log10(ra+1e-20)+2.0)/10);A.wPc[i]=Math.pow(10,(20*Math.log10(rc+1e-20)+0.06)/10)}
  A.binLo=Math.ceil(20/binHz);A.binHi=Math.floor(20000/binHz);
  A.bandDb=new Float32Array(A.centers.length);
  A.bandPk=new Float32Array(A.centers.length).fill(-140);
}

async function stopInput(){
  if(typeof MV!=='undefined')MV.idle();
  if(typeof PN!=='undefined'&&PN.on)PN.stop();
  clearInterval(A.timer);A.timer=null;
  try{A.fbOsc&&A.fbOsc.stop()}catch(e){}
  A.fbOsc=null;
  try{A.fileSrc&&A.fileSrc.stop()}catch(e){}
  A.fileSrc=null;
  if(A.stream)A.stream.getTracks().forEach(t=>t.stop());
  A.stream=null;
  if(A.ctx){try{await A.ctx.close()}catch(e){}}
  A.ctx=null;A.an=null;A.kind=null;
  S.rec=null;S.tracks=[];
}

async function startInput(kind){
  await stopInput();
  const ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
  await ctx.resume();
  A.ctx=ctx;A.sr=ctx.sampleRate;FS=ctx.sampleRate;
  const an=ctx.createAnalyser();an.fftSize=FFT;an.smoothingTimeConstant=0;an.minDecibels=-150;an.maxDecibels=0;
  A.an=an;A.fd=new Float32Array(an.frequencyBinCount);A.td=new Float32Array(FFT);A.P=new Float32Array(an.frequencyBinCount);
  setupBands();
  if(kind==='mic'){
    const id=$('#dev').value;
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){const e=new Error('nomedia');e.name='NoMediaError';throw e}
    const gum=navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const stream=await Promise.race([gum,new Promise((_,rej)=>setTimeout(()=>{const e=new Error('timeout');e.name='TimeoutError';rej(e)},12000))]);
    A.stream=stream;ctx.createMediaStreamSource(stream).connect(an);
    refreshDevices();
  }else if(kind==='phone'){
    if(!(window.LINK&&LINK.live&&LINK.stream)){const e=new Error('nolink');e.name='NoLinkError';throw e}
    LINK.attach();
    ctx.createMediaStreamSource(LINK.stream).connect(an);
  }else if(kind==='demo'){
    buildDemo(ctx,an);
  }else if(kind==='file'){
    if(!A.fileBuf)throw new Error('Scegli prima un file audio.');
    const src=ctx.createBufferSource();src.buffer=A.fileBuf;src.loop=true;src.connect(an);src.start();A.fileSrc=src;
  }
  A.kind=kind;
  S.fine=new Float64Array(an.frequencyBinCount);S.peakHold=new Float32Array(an.frequencyBinCount).fill(-140);
  A.timer=setInterval(tick,33);
}

function buildDemo(ctx,an){
  const len=ctx.sampleRate*4,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
  let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
  for(let i=0;i<len;i++){const w=Math.random()*2-1;
    b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;
    d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926;}
  const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
  const mk=(type,f,g,q)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;if(g!=null)n.gain.value=g;if(q)n.Q.value=q;return n};
  const hp=mk('highpass',70,null,0.7),b1f=mk('peaking',300,9,1),b2f=mk('peaking',3000,5,1.5),sh=mk('highshelf',6000,-9,0.7);
  const g=ctx.createGain();g.gain.value=0.5;
  src.connect(hp);hp.connect(b1f);b1f.connect(b2f);b2f.connect(sh);sh.connect(g);g.connect(an);src.start();
}
function demoFeedback(){
  if(!A.ctx||A.kind!=='demo')return;
  const ctx=A.ctx,o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=2430;g.gain.value=0.0003;
  g.gain.setValueAtTime(0.0003,ctx.currentTime);g.gain.exponentialRampToValueAtTime(0.25,ctx.currentTime+7);
  o.connect(g);g.connect(A.an);o.start();o.stop(ctx.currentTime+9);A.fbOsc=o;
}

/* ---------------- ciclo di analisi ---------------- */
let lastUi=0;
function tick(){
  const an=A.an;if(!an)return;
  an.getFloatFrequencyData(A.fd);an.getFloatTimeDomainData(A.td);
  const fd=A.fd,P=A.P,N=fd.length;
  /* livelli */
  let pk=0,sum=0;const n0=FFT-4096;
  for(let i=n0;i<FFT;i++){const v=A.td[i];const a=Math.abs(v);if(a>pk)pk=a;sum+=v*v}
  const rms=10*Math.log10(sum/4096+1e-14),peak=20*Math.log10(pk+1e-7);
  S.lastLevel={peak,rms};
  /* potenze per bin e per banda */
  for(let i=0;i<N;i++)P[i]=Math.pow(10,fd[i]/10);
  const nb=A.centers.length;
  for(let b=0;b<nb;b++){let s=0,c=0;for(let i=A.bandLo[b];i<=A.bandHi[b];i++){s+=P[i];c++}
    const db=10*Math.log10(s/c+1e-16);A.bandDb[b]=db;if(db>A.bandPk[b])A.bandPk[b]=db;else A.bandPk[b]-=0.4;}
  /* pesature e livello SPL stimato */
  let sP=0,sA=0,sC=0;
  for(let i=A.binLo;i<A.binHi;i++){const p=P[i];sP+=p;sA+=p*A.wPa[i];sC+=p*A.wPc[i]}
  const rA=10*Math.log10(sA/(sP+1e-30)+1e-20),rC=10*Math.log10(sC/(sP+1e-30)+1e-20);
  S.rA=rA;S.rC=rC;S.emaRms=S.emaRms==null?rms:S.emaRms+0.04*(rms-S.emaRms);
  /* registrazione */
  const R=S.rec;
  if(R){
    R.elapsed=(performance.now()-R.t0)/1000;R.frames++;if(rms<R.fl)R.fl=rms;
    const gate=R.kind==='noise'?-200:R.kind==='pos'?-66:Math.max(-62,R.noise+10);
    if(rms>gate){
      R.used++;
      const e=R.bandE;
      for(let b=0;b<nb;b++){R.band[b]+=Math.pow(10,A.bandDb[b]/10);e[b]+=Math.pow(10,(A.bandDb[b]+A.bandW[b])/10)}
      if(R.kind==='voice')for(let i=0;i<N;i++)S.fine[i]+=P[i];
      R.pw+=Math.pow(10,rms/10);R.ra+=rA;R.rc+=rC;if(peak>R.pk)R.pk=peak;
    }
    if(R.elapsed>=R.dur)finishMeasure();
  }
  detectFeedback(performance.now()/1000,fd,rms);
  if(!document.hidden){
    const t=performance.now();
    if(t-lastUi>33){lastUi=t;drawAll(rms,peak)}
  }
}

/* ---------------- rilevamento innesco ---------------- */
function detectFeedback(t,fd,rms){
  const binHz=A.sr/FFT,N=fd.length;
  const lo=Math.round(90/binHz),hi=Math.min(N-6,Math.round(14000/binHz));
  /* somme prefisse in dB per media locale */
  if(!detectFeedback.pre||detectFeedback.pre.length!==N+1)detectFeedback.pre=new Float64Array(N+1);
  const pre=detectFeedback.pre;pre[0]=0;for(let i=0;i<N;i++)pre[i+1]=pre[i]+fd[i];
  const sens=S.sens,cand=[];
  for(let i=lo;i<=hi;i++){
    const v=fd[i];
    if(v<-85||v<fd[i-1]||v<fd[i+1]||v<fd[i-2]||v<fd[i+2])continue;
    const W=Math.max(14,Math.round(i*0.07));
    const a=Math.max(0,i-W),b=Math.min(N,i+W+1);
    const mean=(pre[b]-pre[a]-(fd[i-1]+fd[i]+fd[i+1]))/(b-a-3);
    const prom=v-mean;
    const sharp=v-Math.max(fd[i-5],fd[i+5]);
    if(prom>=14/sens&&sharp>=9)cand.push({bin:i,db:v,prom,sharp});
  }
  cand.sort((x,y)=>y.prom-x.prom);
  const used=new Set(),tracks=S.tracks;
  for(const c of cand.slice(0,8)){
    let tr=tracks.find(x=>Math.abs(x.bin-c.bin)<=2&&!used.has(x));
    if(!tr){tr={bin:c.bin,f:0,first:t,hist:[],harm:false,level:'watch'};tracks.push(tr)}
    used.add(tr);tr.bin=c.bin;tr.last=t;tr.db=c.db;tr.prom=c.prom;tr.f=refineFreq(fd,c.bin,binHz);
    tr.hist.push([t,c.db]);while(tr.hist.length&&t-tr.hist[0][0]>1.2)tr.hist.shift();
  }
  for(let k=tracks.length-1;k>=0;k--){if(t-tracks[k].last>0.35)tracks.splice(k,1)}
  let worst='ok',msg='Nessun picco sospetto.',wf=0;
  for(const tr of tracks){
    const age=t-tr.first;
    /* crescita su ~0.6 s */
    let g=0;const h=tr.hist;
    if(h.length>5){const t1=h[h.length-1][0];let j=0;while(j<h.length-1&&t1-h[j][0]>0.65)j++;
      const dt=t1-h[j][0];if(dt>0.25)g=(h[h.length-1][1]-h[j][1])/dt;}
    tr.growth=g;tr.age=age;
    /* armoniche: voce/nota tenuta */
    let harm=0;for(const m of [2,3]){const bb=Math.round(tr.bin*m);if(bb<N-8){
      const w=Math.max(14,Math.round(bb*0.07));let s=0,c=0;for(let q=Math.max(0,bb-w);q<Math.min(N,bb+w);q++){s+=fd[q];c++}
      let mx=-200;for(let q=bb-2;q<=bb+2;q++)if(fd[q]>mx)mx=fd[q];if(mx-s/c>12)harm++}}
    tr.harm=harm>=2;
    let lvl='watch';
    const gs=g*sens;
    if(!tr.harm){
      if((gs>=8&&age>=0.3)||(gs>=5&&tr.prom>=28&&age>=0.3)||(age>=2.5&&tr.prom>=30&&tr.db>-35))lvl='alarm';
      else if((gs>=3&&age>=0.4)||(age>=1.2&&tr.prom>=22*(1/sens)))lvl='warn';
    }else if(gs>=10&&age>=0.4)lvl='warn';
    tr.level=lvl;
    if(lvl==='alarm'){worst='bad';msg=`Innesco a ${fmtF(tr.f)} (${noteName(tr.f)}): taglio consigliato ${fmtDb(-cutFor(tr))}, Q 10`;wf=tr.f;registerHit(tr,t)}
    else if(lvl==='warn'&&worst!=='bad'){worst='warn';msg=`Picco persistente a ${fmtF(tr.f)} (${noteName(tr.f)}), +${Math.max(0,g).toFixed(0)} dB/s`;wf=tr.f}
  }
  if(!tracks.length)S.lastClear=t;
  S.status=worst;S.statusMsg=msg;S.statusF=wf;
}
function refineFreq(fd,i,binHz){
  const a=fd[i-1],b=fd[i],c=fd[i+1];const den=a-2*b+c;const p=den!==0?0.5*(a-c)/den:0;
  return (i+clamp(p,-0.5,0.5))*binHz;
}
const cutFor=tr=>clamp(Math.round((tr.prom*0.25+2)*2)/2,3,9);
function registerHit(tr,t){
  const f=tr.f;let h=S.hits.find(x=>Math.abs(Math.log2(x.f/f))<1/6);
  if(!h){h={f,n:0,first:Date.now(),last:0,prom:tr.prom,cut:cutFor(tr)};S.hits.push(h);S.hits.sort((a,b)=>a.f-b.f);renderHits()}
  if(t-h.last>1.5){h.n++;h.last=t;h.cut=Math.min(9,Math.max(h.cut,cutFor(tr)));h.f=(h.f*(h.n-1)+f)/h.n;renderHits()}
}


/* ---------------- generatore rumore rosa (uscita Mac, non passa dall'analisi) ---------------- */
const PN={ctx:null,gain:null,src:null,on:false,
  async start(){
    if(PN.on)return;
    const ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback'});
    await ctx.resume();
    const len=ctx.sampleRate*10,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,ss=0;
    for(let i=0;i<len;i++){const w=Math.random()*2-1;
      b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;
      d[i]=b0+b1+b2+b3+b4+b5+b6+w*.5362;b6=w*.115926;ss+=d[i]*d[i]}
    const rms=Math.sqrt(ss/len);for(let i=0;i<len;i++)d[i]/=rms; /* rms = 1 */
    /* un loop senza scatti: dissolvenza incrociata ai bordi */
    const xf=Math.floor(ctx.sampleRate*0.2);for(let i=0;i<xf;i++){const a=i/xf;d[i]=d[i]*a+d[len-xf+i]*(1-a)}
    const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.loopStart=0;src.loopEnd=(len-xf)/ctx.sampleRate;
    const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=20;hp.Q.value=.707;
    const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=20000;lp.Q.value=.707;
    const lim=ctx.createDynamicsCompressor();lim.threshold.value=-3;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.05;
    const g=ctx.createGain();g.gain.value=0;
    const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2);
    const sel=(S.pa&&S.pa.src)||'LR';
    const gl=ctx.createGain(),gr=ctx.createGain();gl.gain.value=sel==='R'?0:1;gr.gain.value=sel==='L'?0:1;
    src.connect(hp);hp.connect(lp);lp.connect(g);g.connect(lim);
    lim.connect(gl);lim.connect(gr);gl.connect(merge,0,0);gr.connect(merge,0,1);merge.connect(ctx.destination);
    src.start();
    PN.ctx=ctx;PN.gain=g;PN.src=src;PN.on=true;
    PN.setLevel(true);
    PN.ui();
  },
  lin(){return Math.pow(10,(+$('#pnLevel').value)/20)},
  setLevel(ramp){
    if(!PN.on)return;
    const t=PN.ctx.currentTime,g=PN.gain.gain;
    g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);
    g.linearRampToValueAtTime(PN.lin(),t+(ramp?2:.15));
  },
  async stop(){
    if(!PN.on)return;
    PN.on=false;const ctx=PN.ctx;
    try{const t=ctx.currentTime;PN.gain.gain.cancelScheduledValues(t);PN.gain.gain.setValueAtTime(PN.gain.gain.value,t);PN.gain.gain.linearRampToValueAtTime(0,t+.25)}catch(e){}
    PN.ctx=null;PN.gain=null;PN.src=null;PN.ui();
    setTimeout(()=>{try{ctx.close()}catch(e){}},400);
  },
  ui(){
    const b=$('#btnPnToggle'),s=$('#pnState');if(!b)return;
    b.textContent=PN.on?'Spegni rumore rosa':'Accendi rumore rosa';
    const ch={LR:'sinistro e destro',L:'solo sinistro',R:'solo destro',SUB:'sinistro e destro (per i sub)'}[(S.pa&&S.pa.src)||'LR'];
    s.textContent=PN.on?`ACCESO a ${$('#pnLevel').value} dBFS, canali: ${ch}.`:'Spento.';
    $('#pnBox').classList.toggle('on',PN.on);
  },
  bind(){
    if(!$('#btnPnToggle')||$('#btnPnToggle').dataset.b)return;$('#btnPnToggle').dataset.b=1;
    $('#btnPnToggle').onclick=()=>PN.on?PN.stop():PN.start();
    $('#pnLevel').addEventListener('input',()=>{$('#pnLevelTxt').textContent=$('#pnLevel').value+' dBFS';PN.setLevel(false);PN.ui()});
    $('#paSrc').addEventListener('change',()=>{if(PN.on){PN.stop().then?0:0;setTimeout(()=>PN.start(),500)}});
  }
};
window.addEventListener('pagehide',()=>PN.stop());

/* ---------------- misuratore dB (SPL se calibrato, altrimenti dBFS) ---------------- */
const MV={f:null,max:null,pw:0,n:0,pk:-140,pkT:0,
  reset(){MV.max=null;MV.pw=0;MV.n=0},
  update(rms,peak){
    const w=S.pa.w,rat=w==='A'?S.rA:w==='C'?S.rC:0,off=S.pa.off,T=$('#mvT').value;
    if($('#mvW').value!==w){$('#mvW').value=w;MV.reset()}
    const raw=rms+rat+(off==null?0:off);
    const a=T==='F'?0.25:0.04;
    MV.f=MV.f==null?raw:MV.f+a*(raw-MV.f);
    const v=MV.f;
    if(MV.max==null||v>MV.max)MV.max=v;
    MV.pw+=Math.pow(10,raw/10);MV.n++;
    const leq=10*Math.log10(MV.pw/MV.n);
    const u=off==null?'dBFS':'dB'+(w==='Z'?' SPL':w==='A'?'(A)':'(C)');
    const hi=off!=null&&v>=95;
    $('#mvVal').textContent=v.toFixed(1);$('#mvUnit').textContent=u;
    $('#mvVal').classList.toggle('hot',hi);
    $('#mvMax').textContent=MV.max.toFixed(1);$('#mvLeq').textContent=leq.toFixed(1);
    const lo=off==null?-80:30,hiR=off==null?0:120;
    const pc=x=>Math.max(0,Math.min(100,(x-lo)/(hiR-lo)*100));
    $('#mvBar').style.width=pc(v)+'%';
    const pkv=off==null?peak:peak+rat+off;const nowT=performance.now();
    if(pkv>MV.pk||nowT-MV.pkT>1500){MV.pk=pkv;MV.pkT=nowT}
    $('#mvPk').style.left=pc(MV.pk)+'%';
    $('#meter').classList.toggle('clip',peak>-1);
  },
  idle(){$('#mvVal').textContent='--';$('#mvMax').textContent='--';$('#mvLeq').textContent='--';$('#mvBar').style.width='0%';MV.f=null},
  info(){
    const off=S.pa.off;
    $('#mvInfo').textContent=off==null?'Non calibrato: valori in dBFS, solo relativi. Per i dB SPL confronta con un fonometro (anche un\'app sul telefono) e premi Calibra.':`Calibrato (scarto ${off>=0?'+':''}${off.toFixed(1)} dB). Vale finché non cambi gain del microfono o ingresso.`;
    $('#mvW').value=S.pa.w;
  },
  bind(){
    $('#mvW').onchange=()=>{S.pa.w=$('#mvW').value;savePa();MV.reset();const s=$('#splW');if(s)s.value=S.pa.w};
    $('#mvT').onchange=()=>{MV.f=null};
    $('#mvReset').onclick=()=>MV.reset();
    $('#mvCal').onclick=()=>{
      const ref=parseFloat($('#mvRef').value),w=S.pa.w,rat=w==='A'?S.rA:w==='C'?S.rC:0;
      if(!A.an||S.emaRms==null){$('#mvInfo').textContent='Avvia prima l\'ascolto, con un suono stabile vicino al fonometro.';return}
      if(!isFinite(ref)){$('#mvInfo').textContent='Scrivi il valore che legge il fonometro.';return}
      S.pa.off=ref-(S.emaRms+rat);savePa();MV.reset();MV.f=null;MV.info();if(typeof renderPa==='function')renderPa();
    };
  }
};
/* ---------------- misura e analisi ---------------- */
function syncButtons(){
  const run=!!A.an,rec=!!S.rec;
  ['#btnMeasure','#btnPaNoise','#btnPaPos'].forEach(s=>{const e=$(s);if(e)e.disabled=!run||rec});
  const rd=$('#btnRedo');if(rd)rd.disabled=!run&&!S.ltas;
  const pu=$('#btnPaUndo');if(pu)pu.disabled=rec||!(S.pa&&S.pa.pos&&S.pa.pos.length);
  ['#btnStopMeasure','#btnPaStop'].forEach(s=>{const e=$(s);if(e)e.disabled=!rec});
  if(!rec)$$('.prog').forEach(p=>p.hidden=true);
}
function startMeasure(opt){
  if(!A.an)return;
  opt=(opt&&opt.kind)?opt:{kind:'voice'};
  const dur=opt.dur||+$('#dur').value;
  if(opt.kind==='voice')S.fine.fill(0);
  S.rec={kind:opt.kind,name:opt.name||'',src:opt.src||'',t0:performance.now(),dur,frames:0,used:0,elapsed:0,band:new Float64Array(A.centers.length),bandE:new Float64Array(A.centers.length),pw:0,ra:0,rc:0,noise:-70,pk:-140,fl:0};
  syncButtons();
  (opt.kind==='voice'?$('#prog'):$('#paProg')).hidden=false;
}
function finishMeasure(){
  const R=S.rec;if(!R)return;S.rec=null;
  if(S.pnAuto){S.pnAuto=false;PN.stop()}
  syncButtons();
  const usedSec=R.used*0.033,msg=R.kind==='voice'?$('#measureTxt'):$('#paMsg');
  if(R.kind==='noise'){
    S.pa.noise=Array.from(R.bandE,v=>10*Math.log10(v/Math.max(R.used,1)+1e-16));
    msg.textContent='Rumore di fondo misurato. Ora accendi il rumore rosa e misura le posizioni.';
    paAnalyze();return;
  }
  if(R.used<30){msg.textContent=R.kind==='pos'?'Segnale troppo basso o assente: controlla che il rumore rosa sia acceso e alza il gain del microfono.':'Segnale troppo basso o assente: avvicinati al microfono, alza il gain e ripeti la misura.';return}
  if(R.kind==='pos'){
    const off=S.pa.off,z=10*Math.log10(R.pw/R.used+1e-20),ra=R.ra/R.used,rc=R.rc/R.used;
    S.pa.pos.push({name:R.name,src:R.src,bandE:Array.from(R.bandE,v=>10*Math.log10(v/R.used+1e-16)),spl:off==null?null:{Z:z+off,A:z+off+ra,C:z+off+rc}});
    msg.textContent=`Posizione «${R.name}» misurata (${usedSec.toFixed(0)} s).`;
    paAnalyze();return;
  }
  S.dyn={pk:R.pk,rms:10*Math.log10(R.pw/R.used+1e-20),floor:R.fl};
  S.ltas=Array.from(R.band,v=>10*Math.log10(v/R.used+1e-16));
  S.centers=A.centers.slice();
  S.fineDb=Array.from(S.fine,v=>10*Math.log10(v/R.used+1e-16));
  S.usedSec=usedSec;S.sr=A.sr;
  msg.textContent=`Misura completata: ${usedSec.toFixed(1)} s di segnale utile.`;
  if(typeof renderFx==='function')renderFx();
  runAnalysis();
}
function smooth3(a,valid){
  return a.map((v,i)=>{let s=0,c=0;for(let k=-1;k<=1;k++){const j=i+k;if(j>=0&&j<a.length&&valid[j]){s+=a[j];c++}}return c?s/c:0});
}
const MIXPRESETS={
 p3:{label:'Analogico 3 bande fisse (basso, medio, alto)',hp:{m:'fixed',f:80},ls:{m:'fixed',f:80},hs:{m:'fixed',f:12000},pk:{n:1,m:'fixed',fixed:[2500],q:'fix',qv:0.9,fmin:100,fmax:8000},gmax:15,knob:true},
 p4:{label:'Analogico 4 bande (medio con sweep)',hp:{m:'fixed',f:80},ls:{m:'fixed',f:80},hs:{m:'fixed',f:12000},pk:{n:1,m:'sweep',fixed:[2500],q:'fix',qv:1,fmin:100,fmax:8000},gmax:15,knob:true},
 p5:{label:'Analogico 5 bande (2 medi con sweep)',hp:{m:'fixed',f:80},ls:{m:'fixed',f:100},hs:{m:'fixed',f:10000},pk:{n:2,m:'sweep',fixed:[2500],q:'fix',qv:1,fmin:200,fmax:6000},gmax:15,knob:true},
 d2:{label:'Semplice 2 bande (basso, alto)',hp:{m:'fixed',f:100},ls:{m:'fixed',f:100},hs:{m:'fixed',f:10000},pk:{n:0,m:'free',fixed:[2500],q:'var',qv:1,fmin:100,fmax:8000},gmax:12,knob:true},
 d4:{label:'Digitale 4 bande + passa-alto',hp:{m:'var',f:80},ls:{m:'free',f:100},hs:{m:'free',f:10000},pk:{n:2,m:'free',fixed:[2500],q:'var',qv:1,fmin:100,fmax:8000},gmax:15,knob:false},
 d6:{label:'Digitale 6 bande + passa-alto',hp:{m:'var',f:80},ls:{m:'free',f:100},hs:{m:'free',f:10000},pk:{n:4,m:'free',fixed:[2500],q:'var',qv:1,fmin:100,fmax:8000},gmax:15,knob:false},
 d8:{label:'Digitale 8 bande + passa-alto',hp:{m:'var',f:80},ls:{m:'free',f:100},hs:{m:'free',f:10000},pk:{n:6,m:'free',fixed:[2500],q:'var',qv:1,fmin:100,fmax:8000},gmax:15,knob:false}
};
function knobHour(pos){const h=12+(clamp(pos,0,1)-0.5)*10;let H=Math.floor(h);const half=(h-H)>=0.75?(H++,0):(h-H)>=0.25?30:0;H=((H-1+12)%12)+1;return 'ore '+H+(half?':30':'')}
function greedyFit(centers,r,valid,cfg,bands,opt){
  const n=centers.length,unfixed=[],items=opt.items||[];
  const slots=[];
  if(cfg.ls.m!=='no')slots.push({t:'ls',m:cfg.ls.m,f:cfg.ls.f,used:null,label:'Basso (LOW)'});
  if(cfg.hs.m!=='no')slots.push({t:'hs',m:cfg.hs.m,f:cfg.hs.f,used:null,label:'Alto (HIGH)'});
  if(cfg.pk.m==='fixed'){cfg.pk.fixed.forEach((f,k)=>slots.push({t:'pk',m:'fixed',fixedF:f,used:null,label:cfg.pk.fixed.length>1?'Medio '+(k+1):'Medio (MID)'}))}
  else for(let k=0;k<cfg.pk.n;k++)slots.push({t:'pk',m:cfg.pk.m,used:null,label:cfg.pk.n>1?'Medio '+(k+1):'Medio (MID)'});
  const free=t=>slots.filter(s=>s.t===t&&!s.used);
  const gmax=cfg.gmax,maxBoost=Math.min(gmax,opt.maxBoost);
  let boosts=0,guard=0;const dead=new Array(n).fill(false);
  while(guard++<24){
    const vv=valid.map((x,i)=>x&&!dead[i]);
    const rs=smooth3(r,vv);
    let bi=-1,bv=0;
    for(let i=0;i<n;i++)if(vv[i]){const a=Math.abs(rs[i]);if(a>bv){bv=a;bi=i}}
    if(bi<0)break;
    const v=rs[bi],sign=Math.sign(v);
    if(sign>0?v<2.0:-v<2.5)break;
    let lo=bi,hi=bi;const half=Math.abs(v)/2;
    while(lo>0&&vv[lo-1]&&Math.sign(rs[lo-1])===sign&&Math.abs(rs[lo-1])>=half)lo--;
    while(hi<n-1&&vv[hi+1]&&Math.sign(rs[hi+1])===sign&&Math.abs(rs[hi+1])>=half)hi++;
    const bw=Math.max((hi-lo+1)/6,0.33),fc=centers[bi];
    let gain=-sign*Math.min(Math.abs(v)*0.8,sign>0?6:maxBoost);
    gain=clamp(Math.round(gain*2)/2,-gmax,gmax);
    const markDead=()=>{for(let i=lo;i<=hi;i++)dead[i]=true};
    if(gain===0){markDead();continue}
    if(gain>0&&(boosts>=2||(opt.minBoostBw&&bw<opt.minBoostBw))){markDead();continue}
    const twin=bands.find(o=>o.t!=='hp'&&Math.abs(Math.log2(o.f/fc))<1/6);
    if(twin){
      const ng=clamp(twin.g+gain,-Math.min(gmax,8),Math.min(gmax,maxBoost+1)),dg=ng-twin.g;
      if(dg===0){markDead();continue}
      const delta=Object.assign({},twin,{g:dg});
      for(let i=0;i<n;i++)r[i]+=bandDb(delta,centers[i]);
      twin.g=ng;twin.why=explain(twin,items);
      for(let i=lo;i<=hi;i++)dead[i]=Math.abs(r[i])<1.5;
      continue;
    }
    let band=null,slot=null;
    if(fc<=150){slot=free('ls')[0];if(slot)band={t:'ls',f:slot.m==='fixed'?slot.f:200,g:gain,q:0.7}}
    else if(fc>=8500){slot=free('hs')[0];if(slot)band={t:'hs',f:slot.m==='fixed'?slot.f:7000,g:gain,q:0.7}}
    if(!band&&fc<150){markDead();unfixed.push({f:fc,v,low:true});continue}
    if(!band){
      let best=null,bestD=9;
      for(const s of free('pk')){
        let f;
        if(s.m==='fixed')f=s.fixedF;else if(s.m==='sweep')f=clamp(fc,cfg.pk.fmin,cfg.pk.fmax);else f=Math.round(fc/5)*5;
        const dist=Math.abs(Math.log2(f/fc));if(dist<bestD){bestD=dist;best={s,f}}
      }
      if(best&&bestD<=0.5){
        slot=best.s;
        const q=cfg.pk.q==='var'?clamp(1/(2*Math.sinh(Math.LN2/2*bw)),0.7,5):cfg.pk.qv;
        band={t:'pk',f:best.f,g:gain,q:Math.round(q*10)/10};
      }
    }
    if(!band){markDead();unfixed.push({f:fc,v});continue}
    band.slot=slot;slot.used=band;
    band.why=explain(band,items);
    if(gain>0)boosts++;
    bands.push(band);
    for(let i=0;i<n;i++)r[i]+=bandDb(band,centers[i]);
    for(let i=lo;i<=hi;i++)dead[i]=Math.abs(r[i])<1.5;
  }
  for(let k=bands.length-1;k>=0;k--)if(bands[k].t!=='hp'&&Math.abs(bands[k].g)<1)bands.splice(k,1);
  return unfixed;
}
function runAnalysis(){
  const prof=PROFILES[S.profile],centers=S.centers||defaultCenters(),n=centers.length;
  const cfg=S.mixer;
  const hasMeasure=!!S.ltas&&S.centers;
  const target=centers.map(f=>interp(prof.pts,f)+S.tilt*Math.log2(f/1000));
  const meas=hasMeasure?S.ltas.slice():target.slice();
  let off=0,cnt=0;
  if(hasMeasure){for(let i=0;i<n;i++)if(centers[i]>=prof.ref[0]&&centers[i]<=prof.ref[1]){off+=meas[i]-target[i];cnt++}off=cnt?off/cnt:0}
  const aligned=meas.map(v=>v-off);
  const feelD=centers.map(f=>feelDelta(S.feel.items,f));
  const d=aligned.map((v,i)=>v-target[i]+feelD[i]);
  let hp=prof.hp,slope=12;
  if(S.mic==='l'&&prof.voice)hp+=10;
  if(S.mic==='p'){hp=Math.max(hp,130);if(cfg.hp.m==='var')slope=24}
  const bands=[],notes=[];
  if(cfg.hp.m==='fixed'){hp=cfg.hp.f;slope=12}
  if(cfg.hp.m!=='none')bands.push({t:'hp',f:Math.round(hp/5)*5,g:slope,q:0.7,slot:{label:'Passa-alto (LOW CUT)',m:cfg.hp.m},why:'Toglie rimbombo, colpi di mano e rumori sotto la gamma utile'});
  else notes.push('Questo mixer non ha il passa-alto: toglilo con il microfono (più lontano dai rumori) o con un filtro esterno.');
  const hpF=bands.length?bands[0].f:50;
  const valid=centers.map(f=>f>=hpF*1.35&&f<=15000);
  const r=d.map((v,i)=>v+(bands.length?bandDb(bands[0],centers[i]):0));
  const unfixed=greedyFit(centers,r,valid,cfg,bands,{maxBoost:S.mic==='p'?3:4,items:S.feel.items});
  const deess=S.feel.items.some(x=>x.deess);
  const eq=centers.map(f=>eqDb(bands,f));
  const after=aligned.map((v,i)=>v+eq[i]);
  const rmsDev=fn=>{let s=0,c=0;for(let i=0;i<n;i++)if(centers[i]>=100&&centers[i]<=12000){const e=fn(i);s+=e*e;c++}return Math.sqrt(s/c)};
  const devBefore=rmsDev(i=>aligned[i]-target[i]),devAfter=rmsDev(i=>after[i]-target[i]);
  const reso=hasMeasure?findResonances(prof):[];
  S.result={centers,target,aligned,after,eq,bands,devBefore,devAfter,hasMeasure,reso,deess,prof,unfixed,notes,cfg};
  renderResult();
}
function qWord(q){return q>=3?'stretto':q>=1.5?'medio':'largo'}
function mixerSteps(R){
  const cfg=R.cfg,K=cfg.knob;
  const li=[];
  R.bands.forEach(b=>{
    const lab=b.slot&&b.slot.label?b.slot.label:'';
    if(b.t==='hp'){
      li.push(`<li><b>${lab}</b>: attivalo${b.slot.m==='fixed'?` (frequenza fissa a ${fmtF(b.f)})`:` a circa ${fmtF(b.f)}`}.</li>`);
      return;
    }
    const parts=[];
    const sw=b.slot.m==='sweep';
    if(b.slot.m==='sweep'){
      const pos=Math.log(b.f/cfg.pk.fmin)/Math.log(cfg.pk.fmax/cfg.pk.fmin);
      parts.push(`frequenza ${fmtF(b.f)}${K?` (manopola ${knobHour(pos)})`:''}`);
    }else if(b.slot.m==='fixed'){parts.push(`banda fissa a ${fmtF(b.slot.f||b.slot.fixedF||b.f)}`)}
    else parts.push(`frequenza ${fmtF(b.f)}`);
    const gp=(b.g+cfg.gmax)/(2*cfg.gmax);
    parts.push(`guadagno ${fmtDb(b.g)}${K?` (manopola ${knobHour(gp)})`:''}`);
    if(b.t==='pk'&&cfg.pk.q==='var')parts.push(`Q ${String(b.q).replace('.',',')} (${qWord(b.q)})`);
    if(b.t==='pk'&&cfg.pk.q==='fix')parts.push('larghezza fissa del mixer');
    li.push(`<li><b>${lab}</b>: ${parts.join(', ')}.<br><span class="why">${b.why||''}</span></li>`);
  });
  R.unfixed.slice(0,3).forEach(u=>u.low?li.push(`<li class="warnli">Nei bassi (${fmtF(u.f)}) c'è un eccesso e questo mixer non ha una banda adatta: alza il passa-alto o allontana un po' il microfono dalla bocca.</li>`):li.push(`<li class="warnli">Con questo mixer non posso correggere la zona ${zone(u.f)} (${fmtF(u.f)}): ${u.v>0?'c\'è un eccesso':'manca energia'}. Serve una banda in più, o correggi con posizione e distanza del microfono.</li>`));
  R.notes.forEach(t=>li.push(`<li class="warnli">${t}</li>`));
  if(R.bands.length===1&&R.bands[0].t==='hp'&&!R.unfixed.length)li.push('<li>Il resto è già vicino al target: lascia le altre bande a zero (0 dB).</li>');
  return `<h3 style="margin:0 0 6px">Cosa fare sul mixer</h3><ol class="msteps">${li.join('')}</ol>`;
}
function defaultCenters(){const c=[];for(let k=0;;k++){const f=25*Math.pow(2,k/6);if(f>18000)break;c.push(f)}return c}
function zone(f){
  if(f<120)return 'rimbombo';if(f<250)return 'corpo';if(f<500)return 'fango';if(f<900)return 'scatola';
  if(f<1500)return 'nasale';if(f<2300)return 'medio-alti';if(f<4500)return 'presenza';if(f<9000)return 'sibilanza e brillantezza';return 'aria';
}
function explain(b,items){
  const z=zone(b.f);const fe=items.find(it=>it.f!=null&&Math.abs(Math.log2(b.f/it.f))<0.8&&Math.sign(it.db)===Math.sign(-b.g));
  const base=b.g<0?`Eccesso di energia nella zona ${z}`:`Manca energia nella zona ${z}`;
  return fe?`${base}. Conferma la sensazione «${fe.label}»`:base;
}
function findResonances(prof){
  const fd=S.fineDb,binHz=S.sr/FFT,N=fd.length,out=[];
  const lo=Math.round(100/binHz),hi=Math.round(12000/binHz);
  for(let i=lo;i<hi;i++){
    if(fd[i]<fd[i-1]||fd[i]<fd[i+1]||fd[i]<fd[i-2]||fd[i]<fd[i+2])continue;
    const W=Math.max(14,Math.round(i*0.07));let s=0,c=0;
    for(let q=i-W;q<=i+W;q++){if(Math.abs(q-i)<=3)continue;s+=fd[q];c++}
    const prom=fd[i]-s/c;
    if(prom>=9)out.push({f:i*binHz,prom});
  }
  out.sort((a,b)=>b.prom-a.prom);
  const res=[];for(const o of out){if(res.length>=3)break;if(res.every(x=>Math.abs(Math.log2(x.f/o.f))>1/4))res.push(o)}
  return res;
}

/* ---------------- grafici SVG ---------------- */
const W=640,L=44,Rr=12;
const px=(f,w=W)=>L+(Math.log10(f)-Math.log10(20))/(Math.log10(20000)-Math.log10(20))*(w-L-Rr);
function gridSvg(h,T,B,yfn,ys,fmt,w=W){
  let g='';
  ys.forEach(d=>{g+=`<line x1="${L}" x2="${w-Rr}" y1="${yfn(d)}" y2="${yfn(d)}" stroke="${css('--grid')}" stroke-width="${d===0?1.4:.7}"/><text x="${L-6}" y="${yfn(d)+4}" font-size="11" text-anchor="end">${fmt(d)}</text>`});
  [[30,'30'],[50,'50'],[100,'100'],[200,'200'],[500,'500'],[1000,'1k'],[2000,'2k'],[5000,'5k'],[10000,'10k']].forEach(([f,l])=>{
    g+=`<line x1="${px(f,w)}" x2="${px(f,w)}" y1="${T}" y2="${h-B}" stroke="${css('--grid')}" stroke-width=".7"/><text x="${px(f,w)}" y="${h-10}" font-size="11" text-anchor="middle">${l}</text>`});
  return g;
}
function pathOf(xs,ys){return xs.map((x,i)=>(i?'L':'M')+x.toFixed(1)+' '+ys[i].toFixed(1)).join('')}
function specSvg(res,o){
  o=o||{};const H=260,T=12,B=26,lo=o.lo!=null?o.lo:-44,hi=o.hi!=null?o.hi:12;
  const y=d=>T+(hi-clamp(d,lo,hi))/(hi-lo)*(H-T-B);
  const xs=res.centers.map(f=>px(f));
  const lines=(arr)=>pathOf(xs,arr.map(y));
  let g=gridSvg(H,T,B,y,o.ticks||[-40,-30,-20,-10,0,10],d=>d>0?'+'+d:d);
  const extra=(o.extra||[]).map(a=>`<path d="${lines(a)}" fill="none" stroke="${css('--muted')}" stroke-width="1" opacity=".55"/>`).join('');
  const tgt=css('--muted'),bef=css('--cut'),aft=css('--ok');
  /* area fra dopo e target */
  const fill=pathOf(xs,res.after.map(y))+'L'+xs[xs.length-1]+' '+y(0)+'L'+xs[0]+' '+y(0)+'Z';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spettro misurato, previsto dopo EQ e target">${g}${extra}
   <path d="${lines(res.target)}" fill="none" stroke="${tgt}" stroke-width="2" stroke-dasharray="6 5"/>
   <path d="${lines(res.aligned)}" fill="none" stroke="${bef}" stroke-width="2.4" stroke-linejoin="round"/>
   <path d="${lines(res.after)}" fill="none" stroke="${aft}" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
}
function eqSvg(bands,h=230,centersFn){
  const H=h,T=12,B=26,DM=12;
  const y=d=>T+(DM-clamp(d,-DM,DM))/(2*DM)*(H-T-B);
  const pts=[];for(let i=0;i<=160;i++){const f=20*Math.pow(1000,i/160);pts.push([px(f),y(eqDb(bands,f))])}
  const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');
  const area=line+'L'+px(20000)+' '+y(0)+'L'+px(20)+' '+y(0)+'Z';
  const id='e'+Math.random().toString(36).slice(2,7);
  let g=gridSvg(H,T,B,y,[-12,-6,0,6,12],d=>d>0?'+'+d:d);
  let m='';
  bands.forEach((b,i)=>{const col=(b.t==='hp'||b.g<0)?css('--cut'):css('--boost');const yy=y(eqDb(bands,b.f));
    m+=`<circle cx="${px(b.f)}" cy="${yy}" r="9" fill="${css('--panel')}" stroke="${col}" stroke-width="2"/><text x="${px(b.f)}" y="${yy+4}" font-size="11" text-anchor="middle" style="fill:${col}">${i+1}</text>`});
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva EQ"><defs>
   <clipPath id="${id}u"><rect x="${L}" y="${T}" width="${W-L-Rr}" height="${y(0)-T}"/></clipPath>
   <clipPath id="${id}d"><rect x="${L}" y="${y(0)}" width="${W-L-Rr}" height="${H-B-y(0)}"/></clipPath></defs>${g}
   <path d="${area}" fill="${css('--boost')}" opacity=".28" clip-path="url(#${id}u)"/><path d="${area}" fill="${css('--cut')}" opacity=".28" clip-path="url(#${id}d)"/>
   <path d="${line}" fill="none" stroke="${css('--ink')}" stroke-width="2.2" stroke-linejoin="round"/>${m}</svg>`;
}
function bandRows(bands){
  return '<thead><tr><th>#</th><th>Tipo</th><th>Frequenza</th><th>Guadagno</th><th>Perché</th></tr></thead><tbody>'+bands.map((b,i)=>{
    const tipo=b.t==='hp'?'Passa-alto':b.t==='pk'?'Picco':b.t==='ls'?'Shelf basso':'Shelf alto';
    const cls=b.t==='hp'||b.g<0?'cut':'boost';
    const val=b.t==='hp'?b.g+' dB/ott':fmtDb(b.g)+(b.t==='pk'?` · Q ${String(b.q).replace('.',',')}`:'');
    return `<tr><td class="mono">${i+1}</td><td><span class="tag ${cls}">${tipo}</span></td><td class="mono">${fmtF(b.f)}</td><td class="mono">${val}</td><td>${b.why||''}</td></tr>`}).join('')+'</tbody>';
}

/* ---------------- render risultato ---------------- */
function renderResult(){
  const R=S.result;if(!R)return;
  $('#resEmpty').hidden=true;$('#res').hidden=false;
  const imp=R.devBefore-R.devAfter;
  $('#kpis').innerHTML=
   `<div class="kpi"><small>Scostamento prima</small><b>${R.devBefore.toFixed(1).replace('.',',')} dB</b></div>
    <div class="kpi"><small>Previsto dopo</small><b>${R.devAfter.toFixed(1).replace('.',',')} dB</b></div>
    <div class="kpi"><small>${R.hasMeasure?'Segnale utile':'Fonte'}</small><b>${R.hasMeasure?S.usedSec.toFixed(0)+' s':'Sensazioni'}</b></div>`;
  $('#mixSteps').innerHTML=mixerSteps(R);
  $('#chSpec').innerHTML=R.hasMeasure?specSvg(R):'<p class="hint">Nessuna misura: la curva sotto parte solo dalle sensazioni scritte. Fai una misura per vedere anche lo spettro.</p>';
  $('#chEq').innerHTML=eqSvg(R.bands);
  $('#bandTbl').innerHTML=bandRows(R.bands);
  let x='';
  if(R.reso.length){x+=`<b>Picchi stretti nella misura</b><ul>`+R.reso.map(o=>`<li>${fmtF(o.f)} (${noteName(o.f)}): ${o.prom.toFixed(0)} dB sopra l'intorno. Può essere una nota tenuta, una risonanza del microfono o della sala. Se la senti fastidiosa, notch ${fmtDb(-clamp(Math.round(o.prom*0.3),2,6))}, Q 8.</li>`).join('')+'</ul>'}
  if(R.deess)x+=`<p><b>Sibilanti:</b> un de-esser centrato a ${S.profile.startsWith('vf')?'6-9':'5-7'} kHz è meglio di un taglio fisso. Riduzione 3-6 dB.</p>`;
  if(S.feel.flags.includes('feedback'))x+=`<p><b>Rischio di fischio:</b> apri il Monitor innesco e fai il ring-out prima di aggiungere boost.</p>`;
  if(R.hasMeasure&&R.bands.length===1)x+=`<p>La misura è già vicina al target: ${R.bands[0].f} Hz di passa-alto e basta. Se all'orecchio qualcosa non va, scrivilo nel box qui sotto.</p>`;
  $('#reso').innerHTML=x;
}

/* ---------------- disegno live ---------------- */
function fitCanvas(c){
  const r=c.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.round(r.width*dpr),h=Math.round((c.dataset.h||c.getAttribute('height'))*dpr);
  c.dataset.h=c.dataset.h||c.getAttribute('height');
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  c.style.height=c.dataset.h+'px';
  return {ctx:c.getContext('2d'),w,h,dpr};
}
function drawBase(c,dbLo,dbHi){
  const {ctx,w,h,dpr}=fitCanvas(c);
  ctx.clearRect(0,0,w,h);
  const pl=36*dpr,pr=8*dpr,pt=8*dpr,pb=20*dpr;
  const x=f=>pl+(Math.log10(f)-Math.log10(20))/3*(w-pl-pr);
  const y=d=>pt+(dbHi-clamp(d,dbLo,dbHi))/(dbHi-dbLo)*(h-pt-pb);
  ctx.strokeStyle=css('--grid');ctx.fillStyle=css('--muted');ctx.lineWidth=1;ctx.font=`${10*dpr}px ${css('--mono')}`;
  for(let d=Math.ceil(dbLo/20)*20;d<=dbHi;d+=20){ctx.beginPath();ctx.moveTo(pl,y(d));ctx.lineTo(w-pr,y(d));ctx.stroke();ctx.textAlign='right';ctx.fillText(d,pl-4*dpr,y(d)+3*dpr)}
  [[50,'50'],[100,'100'],[200,'200'],[500,'500'],[1000,'1k'],[2000,'2k'],[5000,'5k'],[10000,'10k']].forEach(([f,l])=>{
    ctx.beginPath();ctx.moveTo(x(f),pt);ctx.lineTo(x(f),h-pb);ctx.stroke();ctx.textAlign='center';ctx.fillText(l,x(f),h-6*dpr)});
  return {ctx,w,h,dpr,x,y,pl,pr,pt,pb};
}
function drawAll(rms,peak){
  /* meter */
  const pct=clamp((peak+60)/60,0,1)*100;
  $('#mBar').style.width=pct+'%';$('#mBar').style.setProperty('--w',(100/Math.max(pct,1)*100)+'%');
  $('#mPeak').style.left=pct+'%';
  $('#mTxt').textContent=`${peak.toFixed(0)} pk · ${rms.toFixed(0)} rms`;
  $('#mHint').textContent=!A.an?'Avvia l\'ascolto, poi premi «Misura».':peak>-1?'Clip: abbassa il gain o il livello del trasmettitore.':peak<-42?'Livello molto basso: alza il gain di ingresso (picchi attorno a −12 dBFS).':peak<-24?'Livello un po\' basso ma utilizzabile.':peak>-6?'Livello alto: lascia un po\' più di margine.':'Livello buono.';
  /* stato globale */
  const st=$('#status');st.className='status '+(S.status==='bad'?'bad':S.status==='warn'?'warn':'ok');
  st.lastElementChild.textContent=!A.an?'Fermo':S.status==='bad'?'INNESCO '+fmtF(S.statusF):S.status==='warn'?'Attenzione '+fmtF(S.statusF):'Stabile';
  const bn=$('#banner');bn.className='banner '+S.status;
  bn.innerHTML=`<b>${S.status==='bad'?'Innesco':S.status==='warn'?'Attenzione':'Stabile'}</b><span>${A.an?S.statusMsg:'Avvia l\'ascolto per monitorare.'}</span>`;
  if(S.rec){
    const R=S.rec,p=clamp(R.elapsed/R.dur,0,1);
    $$('.prog i').forEach(e=>e.style.width=p*100+'%');
    (R.kind==='voice'?$('#measureTxt'):$('#paMsg')).textContent=`Misuro${R.kind==='noise'?' il silenzio':R.kind==='pos'?' «'+R.name+'»':''}… ${R.elapsed.toFixed(0)} / ${R.dur} s`;
  }
  if(!$('#tab-analisi').hidden)drawLive();
  if(!$('#tab-monitor').hidden)drawMon();
  MV.update(rms,peak);
  if(!$('#tab-pa').hidden)drawPa(rms,peak);
}
function drawLive(){
  const c=$('#cvLive'),b=drawBase(c,-100,-10);
  const {ctx,dpr,x,y}=b;
  if(!A.an)return;
  ctx.lineWidth=1.6*dpr;
  const nb=A.centers.length;
  ctx.strokeStyle=css('--muted');ctx.globalAlpha=.5;ctx.beginPath();
  for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(A.bandPk[i]);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke();ctx.globalAlpha=1;
  ctx.strokeStyle=css('--accent');ctx.lineWidth=2.2*dpr;ctx.beginPath();
  for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(A.bandDb[i]);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke();
  const R=S.rec;
  if(R&&R.used>5){ctx.strokeStyle=css('--boost');ctx.lineWidth=2.4*dpr;ctx.beginPath();
    for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(10*Math.log10(R.band[i]/R.used+1e-16));i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke()}
}
function drawMon(){
  const c=$('#cvMon'),b=drawBase(c,-110,-10);
  const {ctx,dpr,x,y,w,h,pt,pb}=b;
  if(!A.an)return;
  const fd=A.fd,binHz=A.sr/FFT,N=fd.length;
  const ph=S.peakHold;
  for(let i=0;i<N;i++){if(fd[i]>ph[i])ph[i]=fd[i];else ph[i]-=0.25}
  const cols=Math.floor(w);
  /* inviluppo per colonna */
  const env=new Float32Array(cols).fill(-200),envp=new Float32Array(cols).fill(-200);
  for(let i=Math.round(20/binHz);i<N&&i*binHz<=20000;i++){
    const X=Math.round(x(i*binHz));if(X<0||X>=cols)continue;
    if(fd[i]>env[X])env[X]=fd[i];if(ph[i]>envp[X])envp[X]=ph[i];
  }
  const draw=(arr,col,wd,fill)=>{ctx.beginPath();let first=true;for(let X=0;X<cols;X++){if(arr[X]<-190)continue;const Y=y(arr[X]);if(first){ctx.moveTo(X,Y);first=false}else ctx.lineTo(X,Y)}
    if(fill){ctx.lineTo(w-8*dpr,h-pb);ctx.lineTo(36*dpr,h-pb);ctx.closePath();ctx.fillStyle=col;ctx.globalAlpha=.18;ctx.fill();ctx.globalAlpha=1}
    ctx.strokeStyle=col;ctx.lineWidth=wd;ctx.stroke()};
  draw(envp,css('--muted'),1*dpr,false);
  draw(env,css('--accent'),1.6*dpr,true);
  /* marcatori */
  ctx.font=`${11*dpr}px ${css('--mono')}`;ctx.textAlign='center';
  for(const tr of S.tracks){
    const X=x(tr.f),Y=y(tr.db);
    const col=tr.level==='alarm'?css('--bad'):tr.level==='warn'?css('--warn'):css('--muted');
    ctx.strokeStyle=col;ctx.lineWidth=(tr.level==='watch'?1:2)*dpr;
    ctx.beginPath();ctx.moveTo(X,pt);ctx.lineTo(X,h-pb);ctx.setLineDash([4*dpr,4*dpr]);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(X,Y,5*dpr,0,7);ctx.fillStyle=col;ctx.fill();
    if(tr.level!=='watch'||tr.age>0.8){ctx.fillStyle=col;ctx.fillText(fmtF(tr.f)+(tr.harm?' (armonica)':''),clamp(X,50*dpr,w-50*dpr),pt+12*dpr)}
  }
  /* notch hits sul grafico */
  for(const hh of S.hits){ctx.fillStyle=css('--boost');ctx.globalAlpha=.8;ctx.fillRect(x(hh.f)-1*dpr,h-pb-8*dpr,2*dpr,8*dpr);ctx.globalAlpha=1}
}

/* ---------------- elenco innesco ---------------- */
function hitBands(){return S.hits.slice(0,6).map(h=>({t:'pk',f:Math.round(h.f),g:-h.cut,q:10,why:'Innesco'}))}
function renderHits(){
  const tb=$('#hitTbl tbody');
  tb.innerHTML=S.hits.length?S.hits.map(h=>`<tr><td class="mono">${fmtF(h.f)}</td><td class="mono">${noteName(h.f)}</td><td class="mono">${h.n}×</td><td class="mono">${fmtDb(-h.cut)} · Q 10</td></tr>`).join(''):'<tr><td colspan="4" class="hint">Ancora nessuna frequenza segnalata.</td></tr>';
  const b=hitBands();
  $('#chNotch').innerHTML=b.length?eqSvg(b,200)+`<p class="hint">${b.map((x,i)=>`${i+1}. ${fmtF(x.f)} ${fmtDb(x.g)}`).join(' · ')}</p>`:'<p class="hint">I notch compariranno qui.</p>';
}

/* ---------------- interfaccia ---------------- */
async function refreshDevices(){
  try{
    const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');
    const sel=$('#dev'),cur=sel.value;
    sel.innerHTML='<option value="">Predefinito</option>'+devs.map(d=>`<option value="${d.deviceId}">${(d.label||'Ingresso').replace(/</g,'')}</option>`).join('');
    sel.value=cur;
  }catch(e){}
}
let kind='mic';
function setKind(k){
  kind=k;$$('.seg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===k));
  $('#devwrap').hidden=k!=='mic';
  $('#btnFb').hidden=k!=='demo';
}
$$('.seg button').forEach(b=>b.onclick=()=>{
  setKind(b.dataset.kind);
  if(b.dataset.kind==='file')$('#file').click();
  if(b.dataset.kind==='phone'&&!(window.LINK&&LINK.live))LINK.openMac();
});
$('#file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const ab=await f.arrayBuffer();const tmp=new (window.AudioContext||window.webkitAudioContext)();A.fileBuf=await tmp.decodeAudioData(ab);tmp.close();
    $('#btnInput').textContent='Avvia ascolto';$('#measureTxt').textContent='File caricato: '+f.name+'. Premi «Avvia ascolto».';
  }catch(err){$('#measureTxt').textContent='Non riesco a leggere questo file audio.'}
};
function showErr(html){
  const e=$('#inErr');e.innerHTML=html;e.hidden=!html;
  const b=$('#btnOpenMic');if(b)b.onclick=()=>{try{window.webkit.messageHandlers.native.postMessage('micSettings')}catch(x){}};
}
async function micHelp(err){
  const native=!!window.__native;
  const n=err&&err.name;
  const btn=native?' <button type="button" id="btnOpenMic" class="btn small">Apri le impostazioni del microfono</button>':'';
  const settings='Apri <b>Impostazioni di Sistema → Privacy e sicurezza → Microfono</b> e attiva <b>Vox Check</b>, poi premi di nuovo «Avvia ascolto».';
  if(n==='NotAllowedError'||n==='SecurityError'||n==='TimeoutError')return `<b>Il microfono non è consentito a Vox Check.</b> ${settings}${btn}`;
  if(n==='NotFoundError'||n==='OverconstrainedError')return '<b>Non trovo un ingresso audio.</b> Collega un microfono o scegli un altro ingresso dall\'elenco «Ingresso».';
  if(n==='NotReadableError')return `<b>Il microfono è occupato o non accessibile.</b> Chiudi le altre app che lo usano (videochiamate, registratori). ${settings}${btn}`;
  if(n==='NoLinkError')return '<b>L\'iPhone non è collegato.</b> Premi «iPhone» in alto e segui i due passi.';
  if(n==='NoMediaError')return '<b>Il microfono non è disponibile in questa finestra.</b> Riavvia l\'app.';
  return '<b>Non riesco ad avviare l\'ascolto.</b> '+((err&&err.message)||String(err))+'. Prova con «Demo» per controllare che l\'app funzioni, poi riprova con il microfono.';
}
$('#btnInput').onclick=async()=>{
  const btn=$('#btnInput');
  if(A.an){await stopInput();btn.textContent='Avvia ascolto';syncButtons();S.status='ok';showErr('');return}
  if(kind==='phone'&&!(window.LINK&&LINK.live)){LINK.openMac();return}
  showErr('');btn.disabled=true;btn.textContent=kind==='mic'?'Attendo il permesso del microfono…':'Avvio…';
  try{
    await startInput(kind);
    btn.textContent='Ferma ascolto';syncButtons();
    $('#measureTxt').textContent=kind==='demo'?'Segnale di prova: rumore rosa con gobba a 300 Hz e picco a 3 kHz.':'';
  }catch(err){
    btn.textContent='Avvia ascolto';
    if(kind==='file'&&err&&/file audio/.test(err.message))showErr('<b>Scegli prima un file audio</b> con il pulsante «File», poi premi «Avvia ascolto».');
    else showErr(await micHelp(err));
    try{await stopInput()}catch(e){}
  }finally{btn.disabled=false}
};
$('#btnMeasure').onclick=startMeasure;
$('#btnStopMeasure').onclick=()=>{if(S.rec){S.rec.dur=S.rec.elapsed}};
function clearMeasure(){
  S.rec=null;S.ltas=null;S.fineDb=null;S.centers=null;S.usedSec=0;S.result=null;S.dyn=null;if(typeof renderFx==='function')renderFx();
  if(S.fine)S.fine.fill(0);
  $$('.prog').forEach(p=>p.hidden=true);
  if(S.feel&&S.feel.items&&S.feel.items.length){runAnalysis()}
  else{$('#res').hidden=true;$('#resEmpty').hidden=false}
}
$('#btnRedo').onclick=()=>{
  const had=!!(S.ltas||S.rec);
  if(PN&&S.pnAuto){S.pnAuto=false;PN.stop()}
  clearMeasure();syncButtons();
  if(A.an){$('#measureTxt').textContent=had?'Misura precedente eliminata. Ne parte una nuova: parla o suona normalmente.':'';startMeasure()}
  else $('#measureTxt').textContent='Misura eliminata. Avvia l\'ascolto e premi «Misura».';
};
$('#btnFb').onclick=demoFeedback;
/* tipi di microfono ammessi per ogni sorgente: chiave -> etichetta (la prima è la predefinita) */
const MIC_VOICE=[['g','Gelato (palmare)'],['a','Archetto'],['l','Lavalier'],['p','Panoramico / teatro'],['d','Linea / DI / non so']];
const MICSET={
  'vm-p':MIC_VOICE,'vf-p':MIC_VOICE,'vm-c':MIC_VOICE,'vf-c':MIC_VOICE,
  'ac':[['m','Microfono davanti alla cassa'],['l','Clip-on / lavalier'],['d','Piezo o DI']],
  'cl':[['m','Microfono davanti alla cassa'],['l','Clip-on / lavalier'],['d','Piezo o DI']],
  'el':[['m','Microfono davanti all\'ampli'],['d','DI o simulatore']],
  'ba':[['d','DI'],['m','Microfono davanti all\'ampli']],
  'ke':[['d','DI (linea)'],['m','Microfono sull\'ampli o sulla cassa']],
  'sx':[['m','Microfono vicino alla campana'],['l','Clip-on sulla campana']],
  'vl':[['l','Clip-on'],['m','Microfono vicino'],['d','Pickup o DI']],
  'pc':[['m','Microfono ravvicinato'],['p','Panoramico sopra']],
  'dk':[['m','Microfono ravvicinato']],'dr':[['m','Microfono ravvicinato']],
  'dt':[['m','Microfono ravvicinato']],'df':[['m','Microfono ravvicinato']],
  'dh':[['m','Microfono a condensatore']],
  'do':[['p','Overhead a condensatore']]
};
function fillMics(){
  const set=MICSET[S.profile]||MIC_VOICE,sel=$('#mictype');
  sel.innerHTML=set.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
  if(!set.some(([k])=>k===S.mic))S.mic=set[0][0];
  sel.value=S.mic;
  sel.disabled=set.length===1;
}
fillMics();
$('#profile').value=S.profile;$('#tilt').value=S.tilt;
const tiltTxt=v=>v==0?'neutro':(v>0?'+':'−')+Math.abs(v).toString().replace('.',',')+' dB/ott';
$('#tiltOut').textContent=tiltTxt(S.tilt);
$('#profile').onchange=e=>{const prevSet=MICSET[S.profile];S.profile=e.target.value;if(MICSET[S.profile]!==prevSet)S.mic=null;fillMics();savePrefs();if(typeof renderFx==='function')renderFx();if(S.result||S.feel.items.length)runAnalysis()};
$('#mictype').onchange=e=>{S.mic=e.target.value;savePrefs();if(S.result)runAnalysis()};
$('#tilt').oninput=e=>{S.tilt=+e.target.value;$('#tiltOut').textContent=tiltTxt(S.tilt);savePrefs();if(S.result)runAnalysis()};
$('#sens').value=S.sens;
const sensTxt=v=>v<0.85?'bassa':v>1.25?'alta':'normale';
$('#sensOut').textContent=sensTxt(S.sens);
$('#sens').oninput=e=>{S.sens=+e.target.value;$('#sensOut').textContent=sensTxt(S.sens);savePrefs()};
$('#btnClearHits').onclick=()=>{S.hits=[];renderHits()};

/* sensazioni */
const CHIPS=[['rimbombo','rimbombo'],['fango','fangosa'],['scatola','scatola'],['nasale','nasale'],['aspro','aspra'],['sibil','sibilanti taglienti'],['cupo','cupa, poca aria'],['sottile','sottile'],['coperto','coperta, poca presenza'],['troppaaria','troppa aria'],['metallico','metallica'],['fischio','rischio fischio']];
$('#feelChips').innerHTML=CHIPS.map(([id,t])=>`<button type="button" class="chip" data-w="${t}">${t}</button>`).join('');
$$('#feelChips .chip').forEach(c=>c.onclick=()=>{
  const ta=$('#feel');const w=c.dataset.w;
  ta.value=(ta.value.trim()?ta.value.trim().replace(/[.,]$/,'')+', ':'')+w;
});
function applyFeel(){
  const text=$('#feel').value;S.feel=Object.assign(parseFeel(text),{text});
  const it=S.feel.items;
  $('#feelOut').textContent=it.length?'Ho capito: '+it.map(x=>(x.tag||'')+x.label).join(' · ')+'.':(text.trim()?'Non ho riconosciuto parole che conosco. Prova con: fangosa, scatola, nasale, aspra, sibilanti, cupa, sottile, coperta, rimbombo, troppa aria, metallica.':'Scrivi come senti il suono.');
  $$('#feelChips .chip').forEach(c=>c.classList.toggle('on',it.some(x=>x.label.startsWith(c.dataset.w.split(',')[0].split(' ')[0].slice(0,4)))));
  if(it.length)runAnalysis();
}
$('#btnFeel').onclick=applyFeel;
$('#btnFeelClear').onclick=()=>{$('#feel').value='';S.feel={items:[],flags:[],text:''};$('#feelOut').textContent='Sensazioni azzerate.';$$('#feelChips .chip').forEach(c=>c.classList.remove('on'));if(S.result)runAnalysis()};
$('#feel').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();applyFeel()}});

/* schede */
$$('.tabs button').forEach(b=>b.onclick=()=>{
  $$('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));
  $$('.tab').forEach(t=>t.hidden=t.id!=='tab-'+b.dataset.tab);
  if(b.dataset.tab==='monitor')renderHits();
});
document.addEventListener('visibilitychange',()=>{});
renderHits();
setKind('mic');
if('mediaDevices' in navigator){refreshDevices()}else{$('#measureTxt').textContent='Questo browser non permette l\'accesso al microfono. Usa Chrome o Safari su 127.0.0.1.'}

/* ---------------- configurazione mixer ---------------- */
function loadMixers(){try{return JSON.parse(localStorage.getItem('voxcheck.mixers')||'{}')}catch(e){return {}}}
function saveMixers(m){try{localStorage.setItem('voxcheck.mixers',JSON.stringify(m))}catch(e){}}
function saveCur(){try{localStorage.setItem('voxcheck.mixer',JSON.stringify({cfg:S.mixer,sel:$('#mixSel').value}))}catch(e){}}
function fillMixSel(selVal){
  const sel=$('#mixSel'),saved=loadMixers();
  sel.innerHTML='<optgroup label="Tipi comuni">'+Object.entries(MIXPRESETS).map(([k,p])=>`<option value="p:${k}">${p.label}</option>`).join('')+'</optgroup>'+
    (Object.keys(saved).length?'<optgroup label="I miei mixer">'+Object.keys(saved).map(k=>`<option value="s:${k.replace(/"/g,'')}">${k.replace(/</g,'')}</option>`).join('')+'</optgroup>':'')+
    '<option value="custom">Personalizzato</option>';
  sel.value=selVal;if(sel.value!==selVal)sel.value='custom';
}
function cfgToUi(c){
  $('#mxHp').value=c.hp.m;$('#mxHpF').value=c.hp.f;
  $('#mxLs').value=c.ls.m;$('#mxLsF').value=c.ls.f;$('#mxHs').value=c.hs.m;$('#mxHsF').value=c.hs.f;
  $('#mxPkN').value=c.pk.n;$('#mxPkM').value=c.pk.m;$('#mxPkMin').value=c.pk.fmin;$('#mxPkMax').value=c.pk.fmax;
  $('#mxPkFixed').value=c.pk.fixed.join(', ');$('#mxPkQ').value=c.pk.q;$('#mxPkQv').value=c.pk.qv;
  $('#mxG').value=c.gmax;$('#mxKnob').checked=!!c.knob;
  showMixFields(c);
}
function showMixFields(c){
  $('#mxHpF').hidden=c.hp.m!=='fixed';
  $('#mxLsF').hidden=c.ls.m!=='fixed';$('#mxHsF').hidden=c.hs.m!=='fixed';
  $('#mxPkNw').hidden=c.pk.m==='fixed';
  $('#mxPkRange').hidden=c.pk.m!=='sweep';
  $('#mxPkFixedw').hidden=c.pk.m!=='fixed';
  $('#mxPkQv').hidden=c.pk.q!=='fix';
}
function uiToCfg(){
  const num=(id,d)=>{const v=parseFloat($(id).value);return isFinite(v)&&v>0?v:d};
  const fixed=($('#mxPkFixed').value.split(/[,;\s]+/).map(parseFloat).filter(x=>x>=20&&x<=20000));
  const c={
    hp:{m:$('#mxHp').value,f:num('#mxHpF',80)},
    ls:{m:$('#mxLs').value,f:num('#mxLsF',100)},hs:{m:$('#mxHs').value,f:num('#mxHsF',10000)},
    pk:{n:clamp(Math.round(num('#mxPkN',0)||0),0,8),m:$('#mxPkM').value,fmin:num('#mxPkMin',100),fmax:num('#mxPkMax',8000),fixed:fixed.length?fixed:[2500],q:$('#mxPkQ').value,qv:num('#mxPkQv',1)},
    gmax:+$('#mxG').value,knob:$('#mxKnob').checked
  };
  if($('#mxPkN').value==='0')c.pk.n=0;
  if(c.pk.fmax<=c.pk.fmin*1.5){c.pk.fmax=c.pk.fmin*4}
  return c;
}
function setMixer(c,selVal){
  S.mixer=JSON.parse(JSON.stringify(c));cfgToUi(S.mixer);fillMixSel(selVal);saveCur();
  if(S.result||S.feel.items.length)runAnalysis();
}
(function initMixer(){
  let cur=null;
  try{cur=JSON.parse(localStorage.getItem('voxcheck.mixer')||'null')}catch(e){}
  const base=(cur&&cur.cfg&&cur.cfg.pk&&cur.cfg.hp)?cur.cfg:MIXPRESETS.d4;
  S.mixer=JSON.parse(JSON.stringify(base));cfgToUi(S.mixer);fillMixSel(cur&&cur.sel?cur.sel:'p:d4');
})();
$('#mixSel').onchange=e=>{
  const v=e.target.value;
  if(v.startsWith('p:'))setMixer(MIXPRESETS[v.slice(2)],v);
  else if(v.startsWith('s:')){const m=loadMixers()[v.slice(2)];if(m){setMixer(m,v);$('#mixName').value=v.slice(2)}}
};
$$('#mixCfg select,#mixCfg input').forEach(el=>{
  const h=()=>{S.mixer=uiToCfg();showMixFields(S.mixer);$('#mixSel').value='custom';saveCur();if(S.result||S.feel.items.length)runAnalysis()};
  el.addEventListener('change',h);if(el.type==='number'||el.type==='text')el.addEventListener('input',h);
});
$('#btnMixSave').onclick=()=>{
  const name=$('#mixName').value.trim().replace(/[<>"]/g,'');
  if(!name){$('#mixMsg').textContent='Scrivi un nome (per esempio «Teatro, banco Yamaha»).';return}
  const m=loadMixers();m[name]=uiToCfg();saveMixers(m);fillMixSel('s:'+name);S.mixer=m[name];saveCur();$('#mixMsg').textContent='Salvato: '+name+'.';
};
$('#btnMixDel').onclick=()=>{
  const v=$('#mixSel').value;if(!v.startsWith('s:')){$('#mixMsg').textContent='Puoi eliminare solo i mixer salvati da te.';return}
  const m=loadMixers();delete m[v.slice(2)];saveMixers(m);fillMixSel('p:d4');$('#mixMsg').textContent='Eliminato.';
};

/* ---------------- Impianto (PA) ---------------- */
const ISO31=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
const ISO15=[25,40,63,100,160,250,400,630,1000,1600,2500,4000,6300,10000,16000];
const PA_TARGETS={flat:{label:'Piatta (il rumore rosa è una linea dritta)',s:0},s1:{label:'Discesa leggera, −1 dB/ott',s:1},s15:{label:'Discesa −1,5 dB/ott (parlato, sale piccole)',s:1.5},x:{label:'Curva X: piatta fino a 2 kHz, poi −3 dB/ott',x:true}};
function paTarget(f,key){const t=PA_TARGETS[key]||PA_TARGETS.flat;if(t.x)return f>2000?-3*Math.log2(f/2000):0;return clamp(-t.s*Math.log2(f/1000),-9,4)}
S.pa={noise:null,pos:[],src:'LR',target:'flat',eq:'geq31',lowcut:60,room:'m',use:'p',name:'',last:null,off:null,w:'A',mode:'foh',hf:1.5,lf:-1};
try{const p=JSON.parse(localStorage.getItem('voxcheck.pa')||'{}');for(const k of ['src','target','eq','lowcut','room','use','name','off','w','mode','hf','lf'])if(p[k]!=null)S.pa[k]=p[k]}catch(e){}
const savePa=()=>{try{const {src,target,eq,lowcut,room,use,name,off,w,mode,hf,lf}=S.pa;localStorage.setItem('voxcheck.pa',JSON.stringify({src,target,eq,lowcut,room,use,name,off,w,mode,hf,lf}))}catch(e){}};
const paSel=()=>S.pa.pos.filter(p=>p.src===S.pa.src);
const SRCN={LR:'Main L+R',L:'Solo sinistro',R:'Solo destro',SUB:'Solo sub'};
function paProto(){
  const room=S.pa.room,use=S.pa.use;
  const foh=S.pa.mode==='foh',npos={s:3,m:5,l:7}[room],secs={s:20,m:20,l:30}[room],spl=use==='p'?78:85;
  const rows=[
   ['Prepara','EQ del main e grafico azzerati, canali muti, processore e limitatori come per lo spettacolo, sub accesi.'],
   ['Segnale','Rumore rosa dal generatore del mixer, su Main L+R. In alternativa dal Mac con il jack su un canale del mixer (riquadro «Rumore rosa dal Mac» qui sotto): in quel caso il livello lo regoli col fader del canale.'],
   ['Livello dal mixer','Digitale: −20 dBFS. Analogico: circa −10 dB sul meter (0 = +4 dBu). Fader Main a 0 dB.'],
   ['Livello in sala',`Porta il rumore a circa ${spl} dB SPL (pesatura C, slow) al centro della platea. Regola i finali o il processore, non il livello del mixer.`],
   ['Microfono',foh?'Sul banco regia, all\'altezza delle orecchie, rivolto al palco, fermo su un\'asta o sul cavalletto. Non toccare il gain tra un passaggio e l\'altro.':'Omnidirezionale se possibile, a 1,5 m da terra, ad almeno 1 m da pareti e poltrone, rivolto al palco. Non toccare il gain tra una posizione e l\'altra.'],
   ['Sequenza',foh?`Silenzio 10 s, poi 3 passaggi di ${secs} s sul Main L+R dal punto di regia, spostando il microfono di circa 30 cm tra un passaggio e l\'altro (chiamali Regia 1, 2, 3). Poi un passaggio solo sinistro e uno solo destro, poi i sub da soli se ci sono. Durante la misura nessuno parla.`:`Silenzio 10 s, poi Main L+R in ${npos} posizioni (${secs} s ciascuna), poi solo sinistro e solo destro al centro, poi i sub da soli se ci sono. Durante la misura nessuno parla.`],
   ['Applica e verifica',foh?'Imposta le correzioni consigliate, poi rifai un passaggio dalla regia: lo scostamento deve scendere sotto 3 dB. Il risultato è una stima: la compensazione sposta la misura dalla regia verso la media della sala, ma fai comunque un giro d\'ascolto con musica nota.':'Imposta le correzioni consigliate, poi rimisura il centro: lo scostamento deve scendere sotto 3 dB.']
  ];
  return '<thead><tr><th>#</th><th>Passo</th><th>Cosa fare e a che livello</th></tr></thead><tbody>'+rows.map((r,i)=>`<tr><td class="mono">${i+1}</td><td><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')+'</tbody>';
}
const PA_CRIT=['Scostamento medio dal target (100 Hz-10 kHz): 3 dB o meno','Nessun punto oltre ±6 dB dal target','Differenza di livello fra le posizioni (200 Hz-4 kHz): 6 dB o meno','Sinistro e destro entro 2 dB al centro','Rumore di fondo almeno 12 dB sotto il rumore rosa in ogni banda'];
function paAnalyze(){
  const pa=S.pa,P=paSel();
  if(!P.length){pa.last=null;renderPa();return}
  const centers=defaultCenters(),n=centers.length;
  const foh=pa.mode==='foh';
  const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const comp=centers.map(f=>foh?(pa.hf||0)*sm(Math.log2(f/3000)/1.5+0.5)+(pa.lf||0)*(1-sm(Math.log2(f/100)/1.5+0.5)):0);
  const avg=centers.map((_,i)=>10*Math.log10(P.reduce((s,p)=>s+Math.pow(10,p.bandE[i]/10),0)/P.length)+comp[i]);
  const target=centers.map(f=>paTarget(f,pa.target));
  let off=0,c=0;for(let i=0;i<n;i++)if(centers[i]>=250&&centers[i]<=4000){off+=avg[i]-target[i];c++}off/=c;
  const aligned=avg.map(v=>v-off);
  const snrBad=centers.map((_,i)=>pa.noise?(avg[i]-pa.noise[i])<12:false);
  const valid=centers.map((f,i)=>f>=Math.max(40,pa.lowcut)&&f<=16000&&!snrBad[i]);
  const d=aligned.map((v,i)=>v-target[i]);
  let eq,eqBands=null,geq=null,unfixed=[];
  if(pa.eq.startsWith('geq')){
    const is15=pa.eq==='geq15',freqs=is15?ISO15:ISO31,hb=is15?1/3:1/6,Q=is15?2.1:4.3;
    const raw=freqs.map(f=>{let s=0,k=0;for(let i=0;i<n;i++)if(valid[i]&&Math.abs(Math.log2(centers[i]/f))<=hb){s+=d[i];k++}return k?clamp(-s/k*0.7,-6,3):0});
    let vals=raw.map(v=>Math.abs(v)<1?0:Math.round(v));
    vals=vals.map((v,k)=>{if(v>0){const a=vals[k-1]||0,b=vals[k+1]||0;if(Math.min(a,b)<v/2)return 0}return v});
    geq={freqs,vals,Q};
    eq=centers.map(f=>geq.vals.reduce((s,v,k)=>s+(v?bandDb({t:'pk',f:freqs[k],g:v,q:Q},f):0),0));
  }else{
    const cfg=JSON.parse(JSON.stringify(pa.eq==='peq8'?MIXPRESETS.d8:MIXPRESETS.d4));cfg.hp.m='none';cfg.gmax=12;
    eqBands=[];unfixed=greedyFit(centers,d.slice(),valid,cfg,eqBands,{maxBoost:3,minBoostBw:0.5,items:[]});
    eq=centers.map(f=>eqDb(eqBands,f));
  }
  const after=aligned.map((v,i)=>v+eq[i]);
  const dev=arr=>{let s=0,k=0,mx=0;for(let i=0;i<n;i++)if(valid[i]&&centers[i]>=100&&centers[i]<=10000){const e=arr[i]-target[i];s+=e*e;k++;mx=Math.max(mx,Math.abs(e))}return {rms:k?Math.sqrt(s/k):0,max:mx}};
  const before=dev(aligned),aft=dev(after);
  const midI=centers.map((f,i)=>f>=200&&f<=4000?i:-1).filter(i=>i>=0),hfI=centers.map((f,i)=>f>=4000&&f<=8000?i:-1).filter(i=>i>=0);
  const lvl=(p,ix)=>10*Math.log10(ix.reduce((s,i)=>s+Math.pow(10,p.bandE[i]/10),0)/ix.length);
  let spread=null,hfSpread=null;
  if(P.length>1){const lv=P.map(p=>lvl(p,midI)),hf=P.map(p=>lvl(p,hfI)-lvl(p,midI));spread=Math.max(...lv)-Math.min(...lv);hfSpread=Math.max(...hf)-Math.min(...hf)}
  const Ls=S.pa.pos.filter(p=>p.src==='L'),Rs=S.pa.pos.filter(p=>p.src==='R');
  let lr=null;
  if(Ls.length&&Rs.length){const m=a=>10*Math.log10(a.reduce((s,p)=>s+Math.pow(10,lvl(p,midI)/10),0)/a.length);lr=Math.abs(m(Ls)-m(Rs))}
  const w=pa.w==='Z'?'Z':pa.w;const spls=P.filter(p=>p.spl).map(p=>p.spl[w]);
  const splAvg=spls.length?10*Math.log10(spls.reduce((s,v)=>s+Math.pow(10,v/10),0)/spls.length):null;
  const lowSnr=centers.filter((f,i)=>snrBad[i]&&f>=250&&f<=4000).length;
  const checks=[
    {ok:before.rms<=3,t:`Scostamento medio dal target: ${before.rms.toFixed(1).replace('.',',')} dB prima, ${aft.rms.toFixed(1).replace('.',',')} dB previsto dopo (limite 3 dB)`},
    {ok:before.max<=6,t:`Scostamento massimo: ${before.max.toFixed(1).replace('.',',')} dB prima, ${aft.max.toFixed(1).replace('.',',')} dB dopo (limite 6 dB)`}
  ];
  if(foh){
    if(P.length>1){checks.push({ok:spread<=3,t:`Ripetibilità fra i passaggi dalla regia: ${spread.toFixed(1).replace('.',',')} dB di differenza (limite 3 dB)${spread>3?'. Microfono mosso, gain cambiato o rumore in sala: ripeti':''}`});spread=null}
    else checks.push({ok:null,t:'Fai almeno 2 o 3 passaggi spostando il microfono di 30 cm: servono a vedere se la misura è stabile'});
    checks.push({ok:null,t:`Stima da un solo punto, con compensazione alti ${fmtDb(pa.hf)} e bassi ${fmtDb(pa.lf)} verso la media della sala: conferma con un giro d'ascolto`});
  }
  if(spread!=null)checks.push({ok:spread<=6,t:`Livello fra le posizioni: ${spread.toFixed(1).replace('.',',')} dB di differenza (limite 6 dB)${spread>6?'. L\'EQ non lo risolve: controlla copertura e puntamento delle casse':''}`},
    {ok:hfSpread<=6,t:`Acuti fra le posizioni: ${hfSpread.toFixed(1).replace('.',',')} dB di differenza (limite 6 dB)${hfSpread>6?'. Possibile mancanza di copertura in alto (casse, delay o fill)':''}`});
  else if(!foh)checks.push({ok:null,t:'Uniformità: misura almeno 2 posizioni per controllarla'});
  if(lr!=null)checks.push({ok:lr<=2,t:`Sinistro e destro: ${lr.toFixed(1).replace('.',',')} dB di differenza (limite 2 dB)`});
  if(pa.noise)checks.push({ok:lowSnr===0,t:lowSnr?`Rumore di fondo troppo vicino al segnale in ${lowSnr} bande: alza il rumore rosa o riduci i rumori della sala`:'Rumore di fondo sufficientemente basso'});
  else checks.push({ok:null,t:'Rumore di fondo non misurato: premi «Misura silenzio»'});
  const unf=unfixed.length;
  const state=(before.rms<=3&&before.max<=6)?'ok':(aft.rms<=3&&aft.max<=6)?'fix':'bad';
  pa.last={centers,target,aligned,after,eq,geq,eqBands,before,aft,checks,state,splAvg,n:P.length,extra:P.map(p=>p.bandE.map((v,i)=>v-off+comp[i])),unf,ts:Date.now()};
  renderPa();
}
function geqSvg(freqs,vals){
  const W2=640,H=190,T=14,B=30,DM=8,l=L,r=Rr,N=freqs.length,bw=(W2-l-r)/N;
  const y=d=>T+(DM-clamp(d,-DM,DM))/(2*DM)*(H-T-B);
  let g='';
  [-6,-3,0,3,6].forEach(d=>{g+=`<line x1="${l}" x2="${W2-r}" y1="${y(d)}" y2="${y(d)}" stroke="${css('--grid')}" stroke-width="${d===0?1.4:.7}"/><text x="${l-6}" y="${y(d)+4}" font-size="11" text-anchor="end">${d>0?'+'+d:d}</text>`});
  const short=f=>f>=1000?(f/1000).toString().replace('.',',')+'k':String(f).replace('.',',');
  freqs.forEach((f,k)=>{
    const v=vals[k],x=l+k*bw+bw*0.15,w=bw*0.7;
    if(v)g+=`<rect x="${x}" y="${Math.min(y(0),y(v))}" width="${w}" height="${Math.abs(y(v)-y(0))}" rx="2" fill="${v<0?css('--cut'):css('--boost')}"/>`;
    if(freqs.length<=15||k%2===0)g+=`<text x="${l+k*bw+bw/2}" y="${H-10}" font-size="${freqs.length>15?9:10}" text-anchor="middle">${short(f)}</text>`;
  });
  return `<svg viewBox="0 0 ${W2} ${H}" role="img" aria-label="Valori dei cursori dell'equalizzatore grafico">${g}</svg>`;
}
function paText(){
  const L2=S.pa.last;if(!L2)return '';
  const out=[`Vox Check · Verifica impianto`,`${S.pa.name||'Senza nome'} · ${new Date(L2.ts).toLocaleString('it-IT')}`,`Misura: ${SRCN[S.pa.src]}, ${L2.n} posizioni, target: ${PA_TARGETS[S.pa.target].label}`,''];
  if(L2.geq){out.push('EQ grafico ('+L2.geq.freqs.length+' bande), cursori da muovere:');L2.geq.freqs.forEach((f,k)=>{if(L2.geq.vals[k])out.push(`  ${fmtF(f)}: ${fmtDb(L2.geq.vals[k])}`)});if(!L2.geq.vals.some(v=>v))out.push('  nessuna correzione necessaria')}
  else{out.push('EQ parametrico:');L2.eqBands.forEach((b,k)=>out.push(`  ${k+1}. ${b.t==='ls'?'Shelf basso':b.t==='hs'?'Shelf alto':'Picco'} ${fmtF(b.f)} ${fmtDb(b.g)}${b.t==='pk'?' Q '+String(b.q).replace('.',','):''}`));if(!L2.eqBands.length)out.push('  nessuna correzione necessaria')}
  out.push('','Controlli:');L2.checks.forEach(c=>out.push(`  ${c.ok===null?'·':c.ok?'OK':'ATTENZIONE'} ${c.t}`));
  return out.join('\n');
}
function renderPa(){
  const pa=S.pa;
  $('#paProto').innerHTML=paProto();
  $$('.fohonly').forEach(e=>e.hidden=S.pa.mode!=='foh');$('#paHf').value=S.pa.hf;$('#paLf').value=S.pa.lf;
  $('#paCrit').innerHTML='<p class="hint" style="margin-top:10px"><b>Criteri di accettazione</b></p><ul class="crit">'+PA_CRIT.map(t=>`<li>${t}</li>`).join('')+'</ul>';
  $('#paPos').innerHTML='<thead><tr><th>Posizione</th><th>Sorgente</th><th>SPL</th><th></th></tr></thead><tbody>'+(S.pa.pos.length?S.pa.pos.map((p,i)=>`<tr><td>${p.name.replace(/</g,'')}</td><td>${SRCN[p.src]}</td><td class="mono">${p.spl?p.spl[pa.w].toFixed(0)+' dB'+(pa.w==='Z'?'':pa.w):'—'}</td><td><button type="button" class="btn small" data-del="${i}">Togli</button></td></tr>`).join(''):'<tr><td colspan="4" class="hint">Nessuna posizione misurata.</td></tr>')+'</tbody>';
  $$('#paPos [data-del]').forEach(b=>b.onclick=()=>{S.pa.pos.splice(+b.dataset.del,1);paAnalyze()});
  $('#splInfo').textContent=pa.off==null?'Non calibrato: vedrai solo i livelli in dBFS.':`Calibrato: offset ${pa.off.toFixed(1)} dB. I dB SPL sono una stima, valgono quanto il microfono e il fonometro usati.`;
  const L2=pa.last;
  $('#paEmpty').hidden=!!L2;$('#paRes').hidden=!L2;
  $('#paPrintHead').textContent=`Vox Check · Verifica impianto · ${pa.name||'Senza nome'} · ${new Date().toLocaleDateString('it-IT')}`;
  if(!L2)return;
  const st={ok:['Conforme','ok','Nessuna correzione necessaria.'],fix:['Da correggere con l\'EQ','warn','Con le correzioni qui sotto rientri nei criteri.'],bad:['Da correggere, l\'EQ non basta','bad','Leggi i controlli: il problema è fuori dall\'equalizzatore o serve più rumore rosa.']}[L2.state];
  $('#paVerdict').className='banner '+st[1];$('#paVerdict').innerHTML=`<b>${st[0]}</b><span>${st[2]}</span>`;
  $('#paKpis').innerHTML=`<div class="kpi"><small>Scostamento prima</small><b>${L2.before.rms.toFixed(1).replace('.',',')} dB</b></div><div class="kpi"><small>Previsto dopo</small><b>${L2.aft.rms.toFixed(1).replace('.',',')} dB</b></div><div class="kpi"><small>${L2.splAvg!=null?'Livello medio':'Posizioni'}</small><b>${L2.splAvg!=null?L2.splAvg.toFixed(0)+' dB'+(pa.w==='Z'?'':pa.w):L2.n}</b></div>`;
  $('#paChecks').innerHTML=L2.checks.map(c=>`<li class="${c.ok===null?'':c.ok?'okli':'warnli'}">${c.t}</li>`).join('');
  $('#paSpec').innerHTML=specSvg(L2,{lo:-24,hi:12,ticks:[-20,-10,0,10],extra:L2.extra});
  if(L2.geq){
    $('#paEqHead').textContent='Cursori da muovere sul grafico';
    const rows=L2.geq.freqs.map((f,k)=>L2.geq.vals[k]?`<tr><td class="mono">${fmtF(f)}</td><td class="mono">${fmtDb(L2.geq.vals[k])}</td></tr>`:'').join('');
    $('#paEq').innerHTML=geqSvg(L2.geq.freqs,L2.geq.vals)+(rows?`<div class="tw"><table><thead><tr><th>Cursore</th><th>Guadagno</th></tr></thead><tbody>${rows}</tbody></table></div><p class="hint">Gli altri cursori restano a 0. I tagli sono limitati a −6 dB e i boost a +3 dB: meglio abbassare che alzare, e un buco stretto di solito è una riflessione che l'EQ non corregge.</p>`:'<p class="hint">Nessun cursore da muovere.</p>');
  }else{
    $('#paEqHead').textContent='Bande dell\'EQ parametrico';
    $('#paEq').innerHTML=eqSvg(L2.eqBands)+(L2.eqBands.length?`<div class="tw"><table>${bandRows(L2.eqBands)}</table></div>`:'<p class="hint">Nessuna banda da impostare.</p>')+(L2.unf?'<p class="hint">Alcune zone non sono correggibili con le bande scelte: prova con più bande.</p>':'');
  }
  renderPaHist();
}
function loadHist(){try{return JSON.parse(localStorage.getItem('voxcheck.pa.hist')||'[]')}catch(e){return []}}
function renderPaHist(){
  const h=loadHist();
  $('#paHist').innerHTML=h.length?'<div class="tw"><table><thead><tr><th>Data</th><th>Nome</th><th>Misura</th><th>Esito</th><th>Scostamento</th></tr></thead><tbody>'+h.slice().reverse().map(e=>`<tr><td class="mono">${new Date(e.ts).toLocaleDateString('it-IT')}</td><td>${(e.name||'Senza nome').replace(/</g,'')}</td><td>${e.src}</td><td>${e.state}</td><td class="mono">${e.b} → ${e.a} dB</td></tr>`).join('')+'</tbody></table></div>':'<p class="hint">Nessuna verifica salvata.</p>';
}
function drawPa(rms,peak){
  const c=$('#cvPa'),b=drawBase(c,-24,12),{ctx,dpr,x,y}=b;
  const off=S.pa.off,w=S.pa.w,rat=w==='A'?S.rA:w==='C'?S.rC:0;
  $('#paLevel').textContent=!A.an?'Ascolto fermo: premi «Avvia ascolto» in alto.':(off==null?`${rms.toFixed(0)} dBFS rms · picchi ${peak.toFixed(0)} dBFS · calibra per avere i dB SPL`:`≈ ${(rms+off+rat).toFixed(0)} dB SPL${w==='Z'?'':' ('+w+')'} · picchi ${peak.toFixed(0)} dBFS`)+(A.an&&peak>-1?' · MICROFONO IN CLIP, abbassa il gain':'');
  if(!A.an)return;
  const nb=A.centers.length,e=Array.from({length:nb},(_,i)=>A.bandDb[i]+A.bandW[i]);
  let ref=0,k=0;for(let i=0;i<nb;i++)if(A.centers[i]>=250&&A.centers[i]<=4000){ref+=e[i];k++}ref/=k;
  ctx.setLineDash([6*dpr,5*dpr]);ctx.strokeStyle=css('--muted');ctx.lineWidth=1.6*dpr;ctx.beginPath();
  for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(paTarget(A.centers[i],S.pa.target));i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle=css('--accent');ctx.lineWidth=2.2*dpr;ctx.beginPath();
  for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(e[i]-ref);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke();
  const R=S.rec;
  if(R&&R.kind==='pos'&&R.used>5){ctx.strokeStyle=css('--boost');ctx.lineWidth=2.4*dpr;ctx.beginPath();
    const rr=Array.from(R.bandE,v=>10*Math.log10(v/R.used+1e-16));let rf=0,kk=0;for(let i=0;i<nb;i++)if(A.centers[i]>=250&&A.centers[i]<=4000){rf+=rr[i];kk++}rf/=kk;
    for(let i=0;i<nb;i++){const X=x(A.centers[i]),Y=y(rr[i]-rf);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.stroke()}
}
function paBind(){
  const pa=S.pa;
  $('#paTarget').innerHTML=Object.entries(PA_TARGETS).map(([k,t])=>`<option value="${k}">${t.label}</option>`).join('');
  $('#paRoom').value=pa.room;$('#paUse').value=pa.use;$('#paName').value=pa.name;$('#paSrc').value=pa.src;$('#paTarget').value=pa.target;$('#paEqType').value=pa.eq;$('#paLow').value=pa.lowcut;$('#splW').value=pa.w;$('#paMode').value=pa.mode;$('#paHf').value=pa.hf;$('#paLf').value=pa.lf;$$('.fohonly').forEach(e=>e.hidden=pa.mode!=='foh');
  const on=(id,fn)=>$(id).addEventListener('change',()=>{fn();savePa();paAnalyze()});
  on('#paRoom',()=>{pa.room=$('#paRoom').value;const d={s:[0,0],m:[1.5,-1],l:[3,-2]}[pa.room];pa.hf=d[0];pa.lf=d[1]});on('#paMode',()=>pa.mode=$('#paMode').value);on('#paHf',()=>pa.hf=clamp(parseFloat($('#paHf').value)||0,-6,6));on('#paLf',()=>pa.lf=clamp(parseFloat($('#paLf').value)||0,-6,6));on('#paUse',()=>pa.use=$('#paUse').value);
  on('#paSrc',()=>pa.src=$('#paSrc').value);on('#paTarget',()=>pa.target=$('#paTarget').value);on('#paEqType',()=>pa.eq=$('#paEqType').value);
  on('#paLow',()=>pa.lowcut=clamp(parseFloat($('#paLow').value)||60,20,200));on('#splW',()=>pa.w=$('#splW').value);
  $('#paName').addEventListener('input',()=>{pa.name=$('#paName').value;savePa();$('#paPrintHead').textContent=`Vox Check · Verifica impianto · ${pa.name||'Senza nome'} · ${new Date().toLocaleDateString('it-IT')}`});
  $('#btnPaNoise').onclick=async()=>{if(PN.on){await PN.stop();await new Promise(r=>setTimeout(r,700))}$('#paMsg').textContent='Rumore rosa SPENTO. Misuro il silenzio della sala.';startMeasure({kind:'noise',dur:10})};
  PN.bind();PN.ui();
  $('#btnPaPos').onclick=async()=>{
    const name=$('#paPosName').value.trim()||('Posizione '+(S.pa.pos.length+1));
    const src=S.pa.src,dur=+$('#paDur').value;
    if($('#pnAuto')&&$('#pnAuto').checked){
      $('#btnPaPos').disabled=true;
      if(!PN.on){$('#paMsg').textContent='Accendo il rumore rosa (salita di 2 secondi)…';try{await PN.start()}catch(e){$('#paMsg').textContent='Non riesco ad accendere il rumore dal Mac: '+e.message;syncButtons();return}await new Promise(r=>setTimeout(r,2300))}
      if(!A.an){syncButtons();return}
      S.pnAuto=true;
    }
    startMeasure({kind:'pos',dur,name,src});$('#paPosName').value='';
  };
  $('#btnPaStop').onclick=()=>{if(S.rec)S.rec.dur=S.rec.elapsed};
  $('#btnPaClear').onclick=()=>{if(S.rec&&S.rec.kind!=='voice'){S.rec=null;if(S.pnAuto){S.pnAuto=false;PN.stop()}}S.pa.pos=[];S.pa.noise=null;S.pa.last=null;$('#paMsg').textContent='Misure azzerate.';renderPa();syncButtons()};
  $('#btnPaUndo').onclick=()=>{
    const i=S.pa.pos.map(p=>p.src).lastIndexOf(S.pa.src);
    if(i<0){$('#paMsg').textContent='Nessuna posizione da eliminare per questa sorgente.';return}
    const n=S.pa.pos.splice(i,1)[0];
    $('#paMsg').textContent='Posizione «'+n.name+'» eliminata. Rimisurala quando vuoi.';paAnalyze();syncButtons();
  };
  $('#btnSplCal').onclick=()=>{
    const ref=parseFloat($('#splRef').value);
    if(!A.an||S.emaRms==null){$('#splInfo').textContent='Avvia l\'ascolto e accendi il rumore rosa prima di calibrare.';return}
    if(!isFinite(ref)){$('#splInfo').textContent='Scrivi il valore letto dal fonometro.';return}
    const w=S.pa.w,rat=w==='A'?S.rA:w==='C'?S.rC:0;
    S.pa.off=ref-(S.emaRms+rat);savePa();renderPa();
  };
  $('#btnSplClr').onclick=()=>{S.pa.off=null;savePa();renderPa()};
  $('#btnPaSave').onclick=()=>{
    const L2=S.pa.last;if(!L2){$('#paMsg').textContent='Misura prima almeno una posizione.';return}
    const h=loadHist();h.push({ts:Date.now(),name:S.pa.name,src:SRCN[S.pa.src],state:{ok:'Conforme',fix:'Da correggere',bad:'Non basta l\'EQ'}[L2.state],b:L2.before.rms.toFixed(1),a:L2.aft.rms.toFixed(1),text:paText()});
    try{localStorage.setItem('voxcheck.pa.hist',JSON.stringify(h.slice(-40)))}catch(e){}
    $('#paMsg').textContent='Salvato nello storico.';renderPaHist();
  };
  $('#btnPaPrint').onclick=()=>{document.body.classList.add('print-pa');renderPa();setTimeout(()=>window.print(),50)};
  window.addEventListener('afterprint',()=>document.body.classList.remove('print-pa'));
  $('#btnPaCopy').onclick=async()=>{try{await navigator.clipboard.writeText(paText());$('#paMsg').textContent='Scheda copiata negli appunti.'}catch(e){$('#paMsg').textContent='Copia non riuscita: usa «Stampa scheda».'}};
  renderPa();
}
paBind();
MV.bind();MV.info();

/* ---------------- guida rapida ---------------- */
(function(){
  const dlg=$('#helpDlg');if(!dlg)return;
  $('#btnHelp').onclick=()=>{dlg.showModal();const b=$('#helpDlg .help-body');if(b)b.scrollTop=0};
  $('#helpClose').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  document.addEventListener('keydown',e=>{if(e.key==='?'&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'')){e.preventDefault();dlg.open?dlg.close():$('#btnHelp').click()}});
})();
/* ---------------- scelta modalità su telefono ---------------- */
(function(){
  const w=$('#welcome');if(!w)return;
  const force=/[?&]welcome=1/.test(location.search);
  const phone=!window.__native&&window.matchMedia&&matchMedia('(pointer:coarse)').matches&&innerWidth<900;
  if(phone||force){window.IS_PHONE=true;document.body.classList.add('is-phone')}
  if(!phone&&!force)return;
  const open=()=>{w.hidden=false;document.body.style.overflow='hidden';const b=$('#wAlone');if(b)b.focus()};
  const close=()=>{w.hidden=true;document.body.style.overflow=''};
  $('#wAlone').onclick=()=>{S.mode='alone';close()};
  $('#wMac').onclick=()=>{close();LINK.openPhone()};
  const bm=$('#btnMode');if(bm){bm.hidden=false;bm.onclick=open}
  open();
})();

/* ---------------- layout telefono: una cosa per schermata ---------------- */
(function(){
  if(!window.IS_PHONE)return;
  const B=document.body;
  const ic=p=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const ITEMS=[
    ['misura','Misura',ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')],
    ['risultato','Risultato',ic('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>')],
    ['monitor','Innesco',ic('<path d="M3 12h3l3-8 4 16 3-8h5"/>')],
    ['pa','Impianto',ic('<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.5" r="1"/>')],
    ['guida','Altro',ic('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')]
  ];
  const bar=document.createElement('div');bar.id='pbar';
  bar.innerHTML='<div id="pdock"></div><nav id="pnav" aria-label="Schermate">'+ITEMS.map(i=>'<button type="button" data-s="'+i[0]+'">'+i[2]+'<span>'+i[1]+'</span></button>').join('')+'</nav>';
  document.body.appendChild(bar);
  $('#pdock').appendChild($('#btnInput'));
  /* misuratore: una riga, il resto si apre con la freccia */
  const mt=document.createElement('button');mt.type='button';mt.id='mvMore';mt.className='btn small';mt.textContent='Opzioni';mt.setAttribute('aria-expanded','false');
  $('#meter').querySelector('.m-main').appendChild(mt);
  mt.onclick=()=>{const o=$('#meter').classList.toggle('open');mt.setAttribute('aria-expanded',o);mt.textContent=o?'Chiudi':'Opzioni'};
  const TAB={misura:'analisi',risultato:'analisi',monitor:'monitor',pa:'pa',guida:'guida'};
  function show(s){
    B.dataset.screen=s;
    $$('#pnav button').forEach(b=>b.setAttribute('aria-current',b.dataset.s===s?'page':'false'));
    const t=$('.tabs button[data-tab="'+TAB[s]+'"]');if(t)t.click();
    window.scrollTo(0,0);
  }
  $$('#pnav button').forEach(b=>b.onclick=()=>{show(b.dataset.s);b.scrollIntoView({inline:'center',block:'nearest'})});
  window.PH={show};
  /* a fine misura vai dritto al risultato */
  const fm=finishMeasure;
  finishMeasure=function(){const before=S.result;fm.apply(this,arguments);if(S.result&&S.result!==before)show('risultato')};
  /* tocco su "Nessuna misura" porta alla misura */
  const re=$('#resEmpty');if(re){re.innerHTML='Nessuna misura ancora. <a href="#" id="goMisura">Vai a Misura</a>';$('#goMisura').onclick=e=>{e.preventDefault();show('misura')}}
  /* durata e carattere: dietro "Altre opzioni" */
  const f=$('#profile').closest('.form');
  if(f){const ls=[...f.children].slice(2);const d=document.createElement('details');d.className='moreopt';d.innerHTML='<summary>Altre opzioni <small>durata, carattere voluto</small></summary>';ls.forEach(l=>d.appendChild(l));f.appendChild(d)}
  show('misura');
})();
if('serviceWorker' in navigator&&!window.__native&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
/* ganci di test */
window.__vox={paAnalyze,S,A,startInput,startMeasure,runAnalysis,applyFeel,tick,parseFeel,fitInfo:()=>S.result};
