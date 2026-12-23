/* Vox Check · collegamento iPhone ⇄ Mac.
   L'iPhone invia il suo microfono al Mac con WebRTC, direttamente sulla rete locale.
   Nessun server: i due dispositivi si scambiano due codici QR (offerta e risposta). */
(function(){
'use strict';
const PUB='https://ostunimattia96-ship-it.github.io/voxcheck/';
const $=s=>document.querySelector(s);
const LINK=window.LINK={pc:null,stream:null,live:false,mic:null,role:null,test:{}};
let scanStop=null,lock=null,phAudio=null,phTimer=null;

/* ---------- codice compatto ----------
   Di tutto lo scambio servono solo: utente e password ICE, impronta del certificato e gli indirizzi di rete.
   Il resto lo ricostruiamo da un modello generato dal browser stesso: il codice resta di ~150 caratteri. */
const b64u=u8=>{let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const enc=new TextEncoder(),dec=new TextDecoder();
function parseSdp(sdp){
  const g=r=>{const m=r.exec(sdp);if(!m)throw new Error('sdp');return m[1]};
  const u=g(/a=ice-ufrag:(\S+)/),p=g(/a=ice-pwd:(\S+)/);
  const f=g(/a=fingerprint:sha-256 ([0-9A-Fa-f:]+)/).split(':').map(x=>parseInt(x,16));
  const seen=new Set(),v4=[],names=[];
  for(const l of sdp.split(/\r?\n/)){
    if(!l.startsWith('a=candidate:'))continue;
    const q=l.split(' ');if(q[2].toLowerCase()!=='udp')continue;
    const host=q[4],port=+q[5],k=host+':'+port;if(seen.has(k))continue;seen.add(k);
    if(/^\d+\.\d+\.\d+\.\d+$/.test(host))v4.push({host,port});else if(/\.local$/i.test(host))names.push({host,port});
  }
  const c=(v4.length?v4:names).slice(0,6);
  if(!c.length)throw new Error('Nessun indirizzo di rete: controlla di essere collegato a una rete Wi‑Fi.');
  return {u,p,f,c};
}
function pack(i){
  const o=[],str=t=>{const b=enc.encode(t);o.push(b.length,...b)};
  str(i.u);str(i.p);o.push(...i.f);o.push(i.c.length);
  for(const c of i.c){
    if(/^\d+\./.test(c.host)){o.push(4,...c.host.split('.').map(Number))}else{o.push(0);str(c.host)}
    o.push(c.port>>8,c.port&255);
  }
  return 'v'+b64u(Uint8Array.from(o));
}
function unpack(code){
  const b=unb64u(code.slice(1));let k=0;
  const str=()=>{const n=b[k++],t=dec.decode(b.slice(k,k+n));k+=n;return t};
  const u=str(),p=str(),f=Array.from(b.slice(k,k+32));k+=32;
  const n=b[k++],c=[];
  for(let j=0;j<n;j++){const t=b[k++];const host=t===4?Array.from(b.slice(k,k+4)).join('.'):str();if(t===4)k+=4;c.push({host,port:(b[k]<<8)|b[k+1]});k+=2}
  return {u,p,f,c};
}
const hexfp=f=>f.map(x=>x.toString(16).toUpperCase().padStart(2,'0')).join(':');
/* prende un SDP generato dal browser e ci mette i dati dell'altro dispositivo */
function build(template,i,opt){
  const L=template.split(/\r?\n/).filter(l=>l&&!l.startsWith('a=candidate:')&&!l.startsWith('a=end-of-candidates')&&!l.startsWith('a=ssrc'));
  const out=[];
  for(let l of L){
    if(l.startsWith('a=ice-ufrag:'))l='a=ice-ufrag:'+i.u;
    else if(l.startsWith('a=ice-pwd:')){out.push('a=ice-pwd:'+i.p);i.c.forEach((c,n)=>out.push(`a=candidate:${1000+n} 1 udp ${2113937151-n} ${c.host} ${c.port} typ host generation 0`));continue}
    else if(l.startsWith('a=fingerprint:'))l='a=fingerprint:sha-256 '+hexfp(i.f);
    else if(opt.setup&&l.startsWith('a=setup:'))l='a=setup:'+opt.setup;
    else if(opt.dir&&/^a=(recvonly|sendonly|sendrecv|inactive)$/.test(l))l='a='+opt.dir;
    out.push(l);
  }
  return out.join('\r\n')+'\r\n';
}
async function template(){ /* offerta di prova del browser, identica a quella del Mac */
  const t=new RTCPeerConnection({iceServers:[]});
  t.addTransceiver('audio',{direction:'recvonly'});
  const o=await t.createOffer();t.close();return o.sdp;
}
/* opus mono ad alto bitrate, senza elaborazioni: serve a misurare, non a far ascoltare */
function munge(sdp){
  return sdp.replace(/^(a=fmtp:\d+ ).*(useinbandfec|minptime).*$/mg,'$1minptime=10;useinbandfec=0;stereo=0;sprop-stereo=0;maxaveragebitrate=256000;maxplaybackrate=48000');
}
const gathered=pc=>new Promise(res=>{
  if(pc.iceGatheringState==='complete')return res();
  const t=setTimeout(res,3000);
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}});
});
const codeFrom=t=>{
  t=String(t||'').trim().replace(/^VX\s+/,'');
  const m=/[#?&][ja]=([A-Za-z0-9_\-]+)/.exec(t);
  if(m)return m[1];
  return /^v[A-Za-z0-9_\-]{30,}$/.test(t)?t:null;
};

/* ---------- QR ---------- */
function drawQr(canvas,text){
  const qr=qrcode(0,'L');qr.addData(text,'Byte');qr.make();
  const n=qr.getModuleCount(),q=4,cell=Math.max(3,Math.floor(900/(n+2*q))),px=(n+2*q)*cell;
  canvas.width=canvas.height=px;
  const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,px,px);c.fillStyle='#000';
  for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))c.fillRect((k+q)*cell,(r+q)*cell,cell,cell);
  return n;
}
async function scan(video,onCode){
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}},audio:false});
  video.srcObject=stream;video.setAttribute('playsinline','');video.muted=true;await video.play();
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let on=true;
  const stop=()=>{on=false;stream.getTracks().forEach(t=>t.stop());video.srcObject=null;if(scanStop===stop)scanStop=null};
  const loop=()=>{
    if(!on)return;
    if(video.videoWidth){
      cv.width=video.videoWidth;cv.height=video.videoHeight;cx.drawImage(video,0,0);
      const im=cx.getImageData(0,0,cv.width,cv.height);
      const r=jsQR(im.data,im.width,im.height,{inversionAttempts:'dontInvert'});
      const code=r&&codeFrom(r.data);
      if(code){stop();onCode(code);return}
    }
    setTimeout(loop,110);
  };
  scanStop=stop;loop();return stop;
}

/* ---------- connessione ---------- */
function closePc(){
  if(LINK.pc){try{LINK.pc.onconnectionstatechange=null;LINK.pc.close()}catch(e){}}
  LINK.pc=null;
}
function newPc(role){
  closePc();
  const pc=new RTCPeerConnection({iceServers:[]});
  LINK.pc=pc;LINK.role=role;
  pc.onconnectionstatechange=()=>{
    const s=pc.connectionState;
    if(s==='connected'){LINK.live=true;role==='mac'?macConnected():phConnected()}
    else if((s==='failed'||s==='closed'||s==='disconnected')&&LINK.live){
      LINK.live=false;role==='mac'?macDropped():phDropped();
    }else if(s==='failed'){role==='mac'?macFail():phFail()}
  };
  return pc;
}
LINK.close=()=>{
  if(scanStop)scanStop();
  const was=LINK.live;LINK.live=false;LINK.stream=null;
  closePc();
  if(LINK.mic){LINK.mic.getTracks().forEach(t=>t.stop());LINK.mic=null}
  if(lock){try{lock.release()}catch(e){}lock=null}
  clearInterval(phTimer);phTimer=null;
  if(phAudio){try{phAudio.close()}catch(e){}phAudio=null}
  document.querySelector('.seg button[data-kind=phone]')?.classList.remove('live');
  return was;
};

/* =============== lato Mac =============== */
function macStep(msg,err){const e=$('#ldWait');e.textContent=msg;e.classList.toggle('err',!!err)}
async function openMac(){
  const dlg=$('#linkDlg');
  if(!dlg.open)dlg.showModal();
  if(LINK.live){macStep('iPhone già collegato.');return}
  LINK.close();
  macStep('Preparo il codice…');$('#ldQr').classList.add('busy');$('#ldOut').value='';
  try{
    try{ /* un accesso breve al microfono sblocca gli indirizzi di rete reali */
      const s=await Promise.race([navigator.mediaDevices.getUserMedia({audio:true}),new Promise((_,no)=>setTimeout(no,4000))]);
      s.getTracks().forEach(t=>t.stop());
    }catch(e){}
    const pc=newPc('mac');
    pc.addTransceiver('audio',{direction:'recvonly'});
    pc.ontrack=e=>{LINK.stream=e.streams[0]||new MediaStream([e.track])};
    const o=await pc.createOffer();
    await pc.setLocalDescription({type:'offer',sdp:munge(o.sdp)});
    await gathered(pc);
    LINK.mac={sdp:pc.localDescription.sdp};
    const code=pack(parseSdp(pc.localDescription.sdp));
    LINK.test.offer=code;
    drawQr($('#ldQr'),PUB+'#j='+code);
    $('#ldOut').value=code;
    $('#ldQr').classList.remove('busy');
    macStep('Pronto. Quando l\'iPhone mostra il suo codice, la fotocamera del Mac lo legge da sola.');
    macScan();
  }catch(e){macStep('Non riesco a creare il codice: '+(e&&e.message||e),true)}
}
async function macApply(code){
  try{
    macStep('Collego l\'iPhone…');
    const sdp=build(LINK.mac.sdp,unpack(code),{setup:'active',dir:'sendonly'});
    await LINK.pc.setRemoteDescription({type:'answer',sdp});
  }catch(e){macStep('Codice non valido o scaduto. Riparti da «Collega l\'iPhone».',true)}
}
function macConnected(){
  if(scanStop)scanStop();
  macStep('Collegato.');
  document.querySelector('.seg button[data-kind=phone]')?.classList.add('live');
  const d=$('#linkDlg');if(d.open)d.close();
  setKind('phone');
  $('#measureTxt').textContent='iPhone collegato. Premi «Avvia ascolto».';
  showErr('');
}
function macDropped(){
  document.querySelector('.seg button[data-kind=phone]')?.classList.remove('live');
  LINK.stream=null;
  if(A.an&&A.kind==='phone'){stopInput();$('#btnInput').textContent='Avvia ascolto';syncButtons()}
  showErr('<b>Il collegamento con l\'iPhone si è interrotto.</b> Controlla che siano sulla stessa rete, poi premi «iPhone» per ricollegarlo.');
}
function macFail(){macStep('Il Mac non raggiunge l\'iPhone. Servono la stessa rete Wi‑Fi, oppure il Mac collegato all\'Hotspot personale dell\'iPhone.',true)}
LINK.openMac=openMac;
LINK.attach=()=>{ /* alcuni motori fanno scorrere un flusso remoto solo se è collegato a un elemento audio */
  let a=$('#linkAudio');
  if(!a){a=document.createElement('audio');a.id='linkAudio';a.autoplay=true;a.volume=0;document.body.appendChild(a)}
  a.srcObject=LINK.stream;a.play&&a.play().catch(()=>{});
};
$('#ldClose').onclick=()=>{if(scanStop)scanStop();$('#ldVideo').hidden=true;$('#linkDlg').close()};
$('#ldRetry').onclick=()=>openMac();
async function macScan(){
  if(scanStop)scanStop();
  const v=$('#ldVideo');v.hidden=false;
  try{await scan(v,code=>{v.hidden=true;macApply(code)})}
  catch(e){v.hidden=true;macStep('Fotocamera non disponibile: sull\'iPhone tocca «Copia il codice» e qui premi ⌘V.',true)}
}
$('#ldScan').onclick=macScan;
$('#linkDlg').addEventListener('close',()=>{if(scanStop)scanStop();$('#ldVideo').hidden=true});
/* ⌘V in qualsiasi punto della finestra: se negli appunti c'è il codice dell'iPhone, si collega da solo */
document.addEventListener('paste',e=>{
  if(!$('#linkDlg').open||LINK.live)return;
  const c=codeFrom((e.clipboardData&&e.clipboardData.getData('text'))||'');
  if(c){e.preventDefault();if(scanStop)scanStop();macApply(c)}
});
$('#ldCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#ldOut').value);$('#ldCopy').textContent='Copiato'}catch(e){$('#ldOut').select()}};
$('#ldApply').onclick=()=>{const c=codeFrom($('#ldIn').value);c?macApply(c):macStep('Quel testo non è un codice di Vox Check.',true)};

/* =============== lato iPhone =============== */
const phStep=n=>{['phS0','phS1','phS2','phS3'].forEach((id,i)=>$('#'+id).hidden=i!==n);$('#linkPh').hidden=false;document.body.style.overflow='hidden'};
function phClose(){if(scanStop)scanStop();$('#linkPh').hidden=true;document.body.style.overflow=''}
function phMsg(t,err){const e=$('#phMsg');e.textContent=t;e.classList.toggle('err',!!err);e.hidden=!t}
function openPhone(){phMsg('');phStep(0)}
LINK.openPhone=openPhone;
async function phOffer(code){
  phStep(2);$('#phT2').textContent='Preparo il collegamento…';$('#phSub').textContent='Consenti il microfono se l\'iPhone lo chiede.';$('#phQr').hidden=true;
  try{
    const info=unpack(code);
    LINK.close();
    LINK.mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
    const pc=newPc('phone');
    await pc.setRemoteDescription({type:'offer',sdp:build(munge(await template()),info,{})});
    LINK.mic.getTracks().forEach(t=>pc.addTrack(t,LINK.mic));
    const a=await pc.createAnswer();
    await pc.setLocalDescription(a);
    await gathered(pc);
    const ans=pack(parseSdp(pc.localDescription.sdp));
    LINK.test.answer=ans;
    drawQr($('#phQr'),'VX '+ans);$('#phQr').hidden=false;
    $('#phCode').value=ans;
    try{navigator.clipboard.writeText(ans)}catch(e){}
    $('#phT2').textContent='Mostra questo codice al Mac';
    $('#phSub').textContent='Avvicinalo alla fotocamera del Mac (20–30 cm), con la luminosità al massimo. Si collega da solo.';
  }catch(e){
    phStep(0);
    phMsg(e&&e.name==='NotAllowedError'?'Il microfono è bloccato. Apri Impostazioni → Safari (o Vox Check) → Microfono e consentilo.':'Codice non valido o scaduto. Sul Mac premi «Collega l\'iPhone» per averne uno nuovo.',true);
  }
}
function phConnected(){
  phStep(3);
  try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>lock=l).catch(()=>{})}catch(e){}
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();phAudio=ctx;
    const an=ctx.createAnalyser();an.fftSize=2048;ctx.createMediaStreamSource(LINK.mic).connect(an);
    const buf=new Float32Array(2048);
    phTimer=setInterval(()=>{an.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;const db=10*Math.log10(s/buf.length+1e-12);
      $('#phLvl').style.width=Math.max(0,Math.min(100,(db+70)/70*100))+'%';$('#phDb').textContent=db<-80?'—':Math.round(db)+' dBFS'},100);
  }catch(e){}
}
function phDropped(){LINK.close();phStep(0);phMsg('Il collegamento con il Mac si è interrotto. Sul Mac premi di nuovo «Collega l\'iPhone».',true)}
function phFail(){phStep(0);phMsg('Il telefono non raggiunge il Mac. Servono la stessa rete Wi‑Fi, oppure il Mac collegato all\'Hotspot personale dell\'iPhone.',true)}
$('#phScan').onclick=async()=>{
  phMsg('');phStep(1);
  try{await scan($('#phVideo'),phOffer)}
  catch(e){phStep(0);phMsg('La fotocamera non è consentita. Apri Impostazioni e consentila, oppure incolla il codice qui sotto.',true);$('#phAlt').open=true}
};
$('#phCancel').onclick=()=>{if(scanStop)scanStop();phStep(0)};
$('#phApply').onclick=()=>{const c=codeFrom($('#phIn').value);c?phOffer(c):phMsg('Quel testo non è un codice di Vox Check.',true)};
$('#phCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#phCode').value);$('#phCopy').textContent='Copiato. Sul Mac premi ⌘V'}catch(e){$('#phAlt2').open=true}};
$('#phStop').onclick=()=>{LINK.close();phStep(0);phMsg('')};
$('#phBack').onclick=()=>{LINK.close();phClose();const w=$('#welcome');if(w){w.hidden=false}};

/* aperto dalla fotocamera dell'iPhone con il codice nell'indirizzo */
(function(){
  const code=/[#&]j=([A-Za-z0-9_\-]+)/.exec(location.hash);
  if(!code)return;
  window.IS_PHONE=true;document.body.classList.add('is-phone');
  const w=$('#welcome');if(w)w.hidden=true;
  history.replaceState(null,'',location.pathname+location.search);
  phOffer(code[1]);
})();
})();
