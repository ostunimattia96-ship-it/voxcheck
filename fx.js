/* Effetti e gain staging per strumento.
   Sono punti di partenza tipici da live, da regolare a orecchio: la soglia dipende dal tuo mixer
   e dal livello del canale, quindi qui è espressa rispetto ai picchi, non in dB assoluti. */
'use strict';

const FX_PEAK={dig:[-12,-6]};
/* gate: u = sì | opz | no. comp: r rapporto, a attacco ms, rl rilascio ms, gr riduzione sui picchi (dB min,max).
   rev: tipo, durata s, predelay ms, taglio bassi Hz, taglio alti Hz, mandata. dly: uso, divisione, feedback %, taglio alti Hz */
const FX={
  'vm-p':{g:{pk:[-12,-6],n:'Voce parlata: lascia margine per le esclamazioni. Gelato vicino alla bocca: alza il gain con la voce più forte.'},
    gate:{u:'opz',a:2,h:100,r:250,rg:-8,n:'Solo se ci sono molti microfoni aperti. Range basso e rilascio lungo, così le pause non suonano a scatti.'},
    comp:{r:3,a:15,rl:100,gr:[3,6],k:'morbido',n:'Livella la voce parlata: la frase resta sempre intelligibile.'},
    rev:{t:'Plate corto',d:'0,6-0,9 s',p:15,lc:250,hc:7000,s:'Pochissimo: se si nota, è troppo.'},
    dly:{u:'no',n:'Nel parlato il delay confonde le parole.'}},
  'vf-p':{g:{pk:[-12,-6],n:'Voce parlata: lascia margine per le esclamazioni.'},
    gate:{u:'opz',a:2,h:100,r:250,rg:-8,n:'Solo se ci sono molti microfoni aperti.'},
    comp:{r:3,a:15,rl:100,gr:[3,6],k:'morbido',n:'Livella la voce parlata.'},
    rev:{t:'Plate corto',d:'0,6-0,9 s',p:15,lc:250,hc:8000,s:'Pochissimo.'},
    dly:{u:'no',n:'Nel parlato il delay confonde le parole.'}},
  'vm-c':{g:{pk:[-12,-6],n:'Voce cantata: regola il gain sul ritornello o sul punto più forte, non sulla strofa.'},
    gate:{u:'no',a:2,h:100,r:250,rg:-6,n:'Di solito non serve: toglie i respiri e le code delle note.'},
    comp:{r:3.5,a:10,rl:120,gr:[4,8],k:'morbido',n:'Tiene la voce sopra la band. Se si sente «pompare», alza la soglia o allunga il rilascio.'},
    rev:{t:'Plate',d:'1,2-1,6 s',p:30,lc:200,hc:8000,s:'Bassa, quanto basta a far sembrare la voce nella stanza.'},
    dly:{u:'sì',d:'1/4 o 1/8 puntato',f:20,hc:3000,n:'Mandata bassa, taglio alti per non rendere le parole sporche.'}},
  'vf-c':{g:{pk:[-12,-6],n:'Voce cantata: regola il gain sul punto più forte.'},
    gate:{u:'no',a:2,h:100,r:250,rg:-6,n:'Di solito non serve.'},
    comp:{r:3.5,a:10,rl:120,gr:[4,8],k:'morbido',n:'Tiene la voce sopra la band.'},
    rev:{t:'Plate',d:'1,4-1,8 s',p:30,lc:220,hc:9000,s:'Bassa.'},
    dly:{u:'sì',d:'1/4 o 1/8 puntato',f:20,hc:3500,n:'Mandata bassa.'}},
  'ac':{g:{pk:[-12,-6],n:'Con il piezo o il DI il segnale è più forte e secco: controlla il pad. Con il microfono tieni il gain più prudente.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Non serve, taglierebbe le code delle note.'},
    comp:{r:3,a:20,rl:100,gr:[2,4],k:'morbido',n:'Leggera: tiene il picchio dei colpi di plettro.'},
    rev:{t:'Room o hall corto',d:'1,0-1,4 s',p:20,lc:200,hc:8000,s:'Bassa o media, dipende dal brano.'},
    dly:{u:'opz',d:'1/4',f:15,hc:3000,n:'Solo per i soli o i brani lenti.'}},
  'cl':{g:{pk:[-12,-6],n:'Suono dolce con poca spinta: spesso serve più gain della chitarra acustica. Attenzione alle unghie e ai colpi sulla cassa.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Non serve.'},
    comp:{r:2.5,a:25,rl:120,gr:[2,3],k:'morbido',n:'Pochissima: la chitarra classica vive di dinamica.'},
    rev:{t:'Hall',d:'1,4-1,8 s',p:25,lc:200,hc:8000,s:'Media, per dare spazio.'},
    dly:{u:'no',n:'Di solito non serve.'}},
  'el':{g:{pk:[-12,-6],n:'Microfono davanti all\'ampli: l\'ampli è forte, controlla che il pad non serva. Regola il volume dell\'ampli prima del gain.'},
    gate:{u:'opz',a:1,h:80,r:200,rg:-15,n:'Utile se l\'ampli ha fruscio quando non si suona. Soglia appena sopra il fruscio.'},
    comp:{r:3,a:25,rl:100,gr:[2,3],k:'morbido',n:'Spesso non serve: l\'ampli comprime già.'},
    rev:{t:'Plate o spring',d:'0,8-1,2 s',p:15,lc:250,hc:6500,s:'Bassa: la chitarra elettrica resta asciutta.'},
    dly:{u:'sì',d:'1/4 o 1/8 puntato',f:25,hc:3000,n:'Per i soli: attivalo solo quando serve.'}},
  'ba':{g:{pk:[-12,-6],n:'Il basso consuma tanta energia: lascia più margine di quanto sembra, i picchi bassi si sentono dopo. DI sempre senza fruscio.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Non serve: taglierebbe le note morte.'},
    comp:{r:4,a:30,rl:150,gr:[4,6],k:'morbido',n:'Rilascio più lento, attacco lento per lasciare passare la spinta della nota.'},
    rev:{t:'Nessuno',d:'-',p:0,lc:0,hc:0,s:'Nessuno: il riverbero sul basso impasta.'},
    dly:{u:'no',n:'Nessuno.'}},
  'ke':{g:{pk:[-12,-6],n:'Piano: grande dinamica, imposta il gain sulle note più forti. Stereo: tieni i due canali uguali.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Non serve.'},
    comp:{r:2,a:30,rl:150,gr:[1,3],k:'morbido',n:'Leggera, solo se il pianista varia molto.'},
    rev:{t:'Hall',d:'1,4-1,8 s',p:25,lc:200,hc:8000,s:'Media.'},
    dly:{u:'opz',d:'1/4',f:15,hc:3000,n:'Solo per i brani lenti.'}},
  'sx':{g:{pk:[-12,-6],n:'Sax: il microfono vicino alla campana è molto forte. Controlla il pad e il picchio sulle note alte.'},
    gate:{u:'opz',a:2,h:80,r:200,rg:-10,n:'Solo se c\'è molto spill dalla band.'},
    comp:{r:3,a:20,rl:120,gr:[3,5],k:'morbido',n:'Livella il passaggio fra note basse e alte.'},
    rev:{t:'Plate o hall',d:'1,4-1,8 s',p:25,lc:200,hc:8000,s:'Media, specie nei soli.'},
    dly:{u:'opz',d:'1/4 o 1/8 puntato',f:20,hc:3000,n:'Solo per i soli.'}},
  'vl':{g:{pk:[-12,-6],n:'Violino: poca energia in basso e gran parte nelle medie e alte. Se è un clip-on o un pickup, il gain parte basso.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Non serve.'},
    comp:{r:2.5,a:25,rl:150,gr:[2,4],k:'morbido',n:'Leggera, per i picchi aspri nelle note alte.'},
    rev:{t:'Hall',d:'1,6-2,0 s',p:30,lc:250,hc:9000,s:'Media.'},
    dly:{u:'no',n:'Di solito non serve.'}},
  'pc':{g:{pk:[-12,-6],n:'Percussioni: i colpi hanno picchi molto più alti della media. Imposta il gain sul colpo più forte, non su quello medio.'},
    gate:{u:'opz',a:1,h:80,r:150,rg:-15,n:'Per conga e simili con spill.'},
    comp:{r:4,a:10,rl:60,gr:[4,6],k:'duro',n:'Attacco non troppo corto, o perdi lo schiocco.'},
    rev:{t:'Room',d:'0,6-1,0 s',p:10,lc:250,hc:8000,s:'Bassa.'},
    dly:{u:'no',n:'Nessuno.'}},
  'dk':{g:{pk:[-10,-4],n:'Cassa: tanta energia bassa, i picchi arrivano all\'improvviso. Pad se il microfono è dentro la cassa.'},
    gate:{u:'sì',a:0.5,h:60,r:120,rg:-20,n:'Soglia appena sopra lo spill del rullante.'},
    comp:{r:4,a:20,rl:80,gr:[4,6],k:'duro',n:'Attacco abbastanza lento da lasciare passare il click del battente.'},
    rev:{t:'Nessuno',d:'-',p:0,lc:0,hc:0,s:'Nessuno: tiene la cassa pulita.'},
    dly:{u:'no',n:'Nessuno.'}},
  'dr':{g:{pk:[-10,-4],n:'Rullante: i picchi sono altissimi e brevi. Imposta il gain con il colpo più forte.'},
    gate:{u:'sì',a:0.5,h:80,r:150,rg:-15,n:'Soglia sopra lo spill dei piatti e del charleston.'},
    comp:{r:4,a:10,rl:80,gr:[4,6],k:'duro',n:'Aggiunge corpo. Se vuoi lo schiocco, attacco più lento.'},
    rev:{t:'Plate',d:'1,0-1,4 s',p:10,lc:300,hc:9000,s:'Bassa o media: è il punto in cui il riverbero si sente di più.'},
    dly:{u:'no',n:'Nessuno.'}},
  'dt':{g:{pk:[-10,-4],n:'Tom: colpi forti e radi. Gain sul colpo più forte.'},
    gate:{u:'sì',a:1,h:150,r:250,rg:-20,n:'Serve a tagliare il ronzio dopo il colpo.'},
    comp:{r:3,a:15,rl:100,gr:[3,5],k:'morbido',n:'Leggera.'},
    rev:{t:'Room o plate',d:'0,8-1,2 s',p:10,lc:250,hc:8000,s:'Bassa.'},
    dly:{u:'no',n:'Nessuno.'}},
  'df':{g:{pk:[-10,-4],n:'Timpano: molta energia bassa. Gain sul colpo più forte.'},
    gate:{u:'sì',a:1,h:200,r:300,rg:-20,n:'Hold lungo: il timpano suona a lungo.'},
    comp:{r:3,a:20,rl:120,gr:[3,5],k:'morbido',n:'Leggera.'},
    rev:{t:'Room',d:'0,8-1,2 s',p:10,lc:200,hc:7000,s:'Bassa.'},
    dly:{u:'no',n:'Nessuno.'}},
  'dh':{g:{pk:[-14,-8],n:'Charleston: poco basso, molta energia sulle alte. Lascia margine perché i colpi sono secchi.'},
    gate:{u:'no',a:1,h:30,r:60,rg:-6,n:'Non serve.'},
    comp:{r:2,a:10,rl:80,gr:[0,2],k:'morbido',n:'Di solito nessuna.'},
    rev:{t:'Nessuno',d:'-',p:0,lc:0,hc:0,s:'Nessuno.'},
    dly:{u:'no',n:'Nessuno.'}},
  'do':{g:{pk:[-14,-8],n:'Overhead: due microfoni a condensatore. Il livello è basso rispetto alla cassa; non alzare per sentire meglio i piatti.'},
    gate:{u:'no',a:5,h:100,r:200,rg:-6,n:'Mai: si sente il respiro.'},
    comp:{r:2,a:30,rl:150,gr:[0,3],k:'morbido',n:'Solo per tenere insieme i piatti, leggera.'},
    rev:{t:'Nessuno',d:'-',p:0,lc:0,hc:0,s:'Nessuno.'},
    dly:{u:'no',n:'Nessuno.'}}
};

const fxIsDrum=id=>['dk','dr','dt','df','dh','do'].includes(id);

const fxFmt=n=>String(n).replace('.',',');
function fxDyn(){
  const d=S.dyn;if(!d||!isFinite(d.pk)||!isFinite(d.rms))return null;
  return {pk:d.pk,rms:d.rms,crest:d.pk-d.rms,floor:d.floor};
}

function fxBpm(){
  const v=parseFloat($('#fxBpm')&&$('#fxBpm').value);
  return isFinite(v)&&v>=40&&v<=240?v:null;
}
function fxDelayTimes(bpm){
  const q=60000/bpm;
  return {q:Math.round(q),e:Math.round(q/2),de:Math.round(q*0.75)};
}

function fxRow(k,v){return `<tr><th scope="row">${k}</th><td>${v}</td></tr>`}

function renderFx(){
  const box=$('#fxBody');if(!box)return;
  const id=S.profile,f=FX[id];
  if(!f){box.innerHTML='';return}
  const name=PROFILES[id].name,dyn=fxDyn();
  const chan=$('#fxChan')&&$('#fxChan').checked;
  $('#fxTitle').textContent=name;

  /* GAIN STAGING */
  const pk=f.g.pk;
  let gain=`<ol class="fxsteps">
    <li>Azzera il canale: EQ piatto, dinamica spenta, fader a 0 dB, filtro passa-alto acceso.</li>
    <li>Fai suonare o cantare la parte <b>più forte</b>, non quella media.</li>
    <li>Alza il gain finché i picchi stanno tra <b>${pk[0]}</b> e <b>${pk[1]} dBFS</b> sul mixer digitale. Su un analogico, il meter medio a 0 e i picchi senza accendere il clip.</li>
    <li>Se il led di clip si accende prima, inserisci il <b>pad</b> e rialza il gain.</li>
    <li>Il volume dopo si fa con il <b>fader</b>, non con il gain.</li></ol>
    <p class="fxnote">${f.g.n}</p>`;
  if(dyn){
    gain+=`<p class="fxmeas">Dalla tua misura: dinamica (picchi sopra la media) di circa <b>${fxFmt(Math.round(dyn.crest))} dB</b>${dyn.crest>=18?', alta: il compressore lavorerà parecchio':dyn.crest<=10?', bassa: il suono è già compresso':''}.</p>`;
    if(chan){
      const mid=(pk[0]+pk[1])/2,delta=mid-dyn.pk;
      gain+=`<p class="fxmeas">Picchi misurati a <b>${fxFmt(dyn.pk.toFixed(0))} dBFS</b>: ${Math.abs(delta)<3?'sei già nella zona giusta':delta>0?'alza il gain di circa <b>'+Math.round(delta)+' dB</b>':'abbassa il gain di circa <b>'+Math.round(-delta)+' dB</b>'}.</p>`;
    }else{
      gain+=`<p class="fxhint">Per avere anche il consiglio sul gain, l'app deve ascoltare il segnale del canale (interfaccia dal mixer) e non il microfono della sala: spunta la casella qui sopra.</p>`;
    }
  }

  /* DINAMICA */
  let dynh='';
  const G=f.gate,C=f.comp;
  const uTxt={sì:'Consigliato','opz':'Facoltativo',no:'Di solito no'}[G.u];
  let gthr='A orecchio: alza la soglia finché sparisce il rumore o lo spill, ma il suono pieno passa intero.';
  if(dyn&&isFinite(dyn.floor)&&G.u!=='no'){
    const mid=(dyn.floor+dyn.rms)/2,below=Math.max(0,Math.round(dyn.pk-mid));
    gthr=`Punto di partenza: circa <b>${below} dB sotto i picchi</b>, poi affina a orecchio.`;
  }
  dynh+=`<h4>Gate <span class="fxtag ${G.u}">${uTxt}</span></h4>`;
  if(G.u==='no')dynh+=`<p class="fxnote">${G.n}</p>`;
  else dynh+=`<table class="fxt">${fxRow('Attacco',fxFmt(G.a)+' ms')}${fxRow('Hold',G.h+' ms')}${fxRow('Rilascio',G.r+' ms')}${fxRow('Range',G.rg+' dB')}${fxRow('Soglia',gthr)}</table><p class="fxnote">${G.n}</p>`;

  let gr=(C.gr[0]+C.gr[1])/2;
  if(dyn){if(dyn.crest>=18)gr=Math.min(C.gr[1]+2,gr+2);else if(dyn.crest<=10)gr=Math.max(C.gr[0]-1,gr-1.5)}
  gr=Math.max(0,gr);
  const thrBelow=gr>0&&C.r>1?Math.round(gr*C.r/(C.r-1)):0;
  dynh+=`<h4>Compressore</h4>`;
  if(C.gr[1]===0)dynh+=`<p class="fxnote">${C.n}</p>`;
  else dynh+=`<table class="fxt">${fxRow('Rapporto',fxFmt(C.r)+' : 1')}${fxRow('Attacco',C.a+' ms')}${fxRow('Rilascio',C.rl+' ms')}${fxRow('Ginocchio',C.k)}${fxRow('Soglia',gr>0?`Abbassala finché sui picchi forti la riduzione sul meter è di <b>${fxFmt(Math.round(gr))} dB</b>. In pratica circa <b>${thrBelow} dB sotto i picchi</b>.`:'Parti alta, il compressore deve toccare solo i picchi.')}${fxRow('Guadagno','Recupera la riduzione media (di solito la metà di quella sui picchi).')}</table><p class="fxnote">${C.n}</p>`;

  /* SPAZIO */
  const R=f.rev,D=f.dly;
  let sp=`<h4>Riverbero</h4>`;
  if(R.t==='Nessuno')sp+=`<p class="fxnote">${R.s}</p>`;
  else sp+=`<table class="fxt">${fxRow('Tipo',R.t)}${fxRow('Durata',R.d)}${fxRow('Pre-delay',R.p+' ms')}${fxRow('Taglio bassi',R.lc+' Hz')}${fxRow('Taglio alti',fxFmt(R.hc/1000)+' kHz')}${fxRow('Mandata',R.s)}</table>`;
  sp+=`<h4>Delay <span class="fxtag ${D.u==='sì'?'sì':D.u==='opz'?'opz':'no'}">${D.u==='sì'?'Consigliato':D.u==='opz'?'Facoltativo':'Di solito no'}</span></h4>`;
  if(D.u==='no')sp+=`<p class="fxnote">${D.n}</p>`;
  else{
    const b=fxBpm(),t=b?fxDelayTimes(b):null;
    sp+=`<table class="fxt">${fxRow('Tempo',D.d+(t?`: <b>${t.q} ms</b> (1/4), <b>${t.de} ms</b> (1/8 puntato), <b>${t.e} ms</b> (1/8)`:'. Scrivi i BPM del brano per avere i millisecondi.'))}${fxRow('Ripetizioni',D.f+' %')}${fxRow('Taglio alti',fxFmt(D.hc/1000)+' kHz')}${fxRow('Mandata','Bassa: se lo senti chiaramente è troppo.')}</table><p class="fxnote">${D.n}</p>`;
  }
  box.innerHTML=`
    <section class="fxblock"><h3>Gain staging</h3>${gain}</section>
    <section class="fxblock"><h3>Dinamica</h3>${dynh}</section>
    <section class="fxblock"><h3>Spazio</h3>${sp}<p class="fxhint">Gli effetti vanno su <b>mandate</b> (aux), non sul canale, così il volume del riverbero si regola a parte.</p></section>`;
}

if(typeof document!=='undefined'){
  ['#fxBpm','#fxChan'].forEach(s=>{const e=$(s);if(e)e.addEventListener('input',renderFx)});
  renderFx();
}
