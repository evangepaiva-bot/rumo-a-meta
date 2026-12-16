// Modo corrida: cronômetro guiado em tela cheia (aquecimento, ciclos 2+1, desaquecimento).
// Avisa a troca de etapa com vibração, bipe e voz do próprio celular. Nada sai do aparelho.
function etapasDe(i){
 const [,,n]=plano[i],prova=n===null,e=[{nome:'Aquecimento',dica:'Caminhe e aumente o passo aos poucos',s:300,tipo:'anda'}]
 if(n===0)e.push({nome:'Passeio leve',dica:'Caminhe no plano, braços soltos',s:300,tipo:'anda'})
 const ciclos=prova?40:n
 for(let k=1;k<=ciclos;k++)e.push({nome:'Trote leve',dica:'Passos curtos, dá para conversar',s:120,tipo:'trota',ciclo:k,de:prova?null:n},
  {nome:'Caminhe',dica:'Respire e solte os ombros',s:60,tipo:'anda',ciclo:k,de:prova?null:n})
 e.push({nome:'Desaquecimento',dica:'Cada vez mais devagar',s:300,tipo:'anda'})
 return e
}
const relogio=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
let corrida=null
function falar(t){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';speechSynthesis.speak(u)}catch{}}
function bipe(){try{const c=corrida.audio||(corrida.audio=new AudioContext()),o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.value=.2;o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+.25)}catch{}}
function avisar(et){navigator.vibrate?.([300,120,300]);bipe();falar(et.nome+(et.ciclo&&et.de?', ciclo '+et.ciclo+' de '+et.de:''))}
async function iniciarCorrida(livre){
 const i=[...document.querySelectorAll('nav button')].findIndex(b=>b.getAttribute('aria-pressed')==='true')
 corrida={i,etapas:livre===true?[{nome:'Corrida livre',dica:'No seu ritmo, sem plano',s:6*3600,tipo:'trota',livre:true}]:etapasDe(i),atual:0,fim:0,pausado:null,inicio:Date.now(),livre:livre===true}
 corrida.gps=document.getElementById('usarGps')?.checked&&typeof gpsIniciar==='function'&&gpsIniciar()
 corrida.fim=Date.now()+corrida.etapas[0].s*1000
 document.getElementById('modo').hidden=false;document.body.style.overflow='hidden'
 avisar(corrida.etapas[0]);corrida.timer=setInterval(tique,250);tique()
 const c=corrida;try{const t=await navigator.wakeLock?.request('screen');if(corrida===c)c.trava=t;else t?.release()}catch{}
}
function irPara(k){
 const c=corrida
 if(k>=c.etapas.length)return terminar(true)
 c.atual=k;c.fim=(c.pausado??Date.now())+c.etapas[k].s*1000;avisar(c.etapas[k]);tique()
}
function tique(){
 const c=corrida;if(!c)return
 const agora=c.pausado??Date.now(),et=c.etapas[c.atual],resta=(c.fim-agora)/1000
 if(resta<=0&&c.pausado===null)return irPara(c.atual+1)
 const m=document.getElementById('modo'),prox=c.etapas[c.atual+1]
 m.dataset.tipo=et.tipo
 m.querySelector('#mEtapa').textContent=et.nome
 m.querySelector('#mDica').textContent=et.dica
 m.querySelector('#mTempo').textContent=et.livre?relogio((agora-c.inicio)/1000):relogio(resta)
 m.querySelector('#mCiclo').textContent=et.ciclo?('Ciclo '+et.ciclo+(et.de?' de '+et.de:'')):''
 m.querySelector('#mProx').textContent=et.livre?'Toque em Encerrar ao terminar':prox?'Depois: '+prox.nome+' · '+relogio(prox.s):'Última etapa'
 m.querySelector('#mBarra').style.width=et.livre?'0':(100*(1-resta/et.s))+'%'
 m.querySelector('#mTotal').textContent='Treino '+relogio((agora-c.inicio)/1000)
}
function pausar(){
 const c=corrida,b=document.getElementById('mPausa')
 if(c.pausado===null){c.pausado=Date.now();b.textContent='Continuar';if(c.gps)gpsPausar(true)}
 else{c.fim+=Date.now()-c.pausado;c.inicio+=Date.now()-c.pausado;c.pausado=null;b.textContent='Pausar';if(c.gps)gpsPausar(false)}
 tique()
}
function terminar(completo){
 const c=corrida;if(!c)return
 clearInterval(c.timer);c.trava?.release?.();speechSynthesis?.cancel?.()
 let min=Math.round(((c.pausado??Date.now())-c.inicio)/600)/100
 const reg=c.gps?gpsParar(plano[c.i][0]):null
 corrida=null;document.getElementById('modo').hidden=true;document.body.style.overflow=''
 if(reg){min=Math.round(reg.seg/0.6)/100;document.getElementById('km').value=String(Math.round(reg.m/10)/100).replace('.',',')}
 if(completo)falar(reg?'Treino concluído. '+(Math.round(reg.m/10)/100).toString().replace('.',' vírgula ')+' quilômetros.':'Treino concluído. Registre a distância.')
 const campo=document.getElementById('minutos');if(campo&&min>=1){campo.value=String(min).replace('.',',')}
 document.getElementById('km')?.focus()
 document.getElementById('aviso').textContent=reg?'GPS: '+kmTxt(reg.m)+' km em '+relogio(reg.seg)+' · ritmo '+ritmoTxt(reg.seg,reg.m)+'/km. Confira e toque em Salvar treino. O mapa está em Minhas corridas com GPS.':'Treino de '+relogio(min*60)+' encerrado. Informe a distância e salve.'
}
document.getElementById('iniciar').onclick=()=>iniciarCorrida(false)
document.getElementById('livre').onclick=()=>iniciarCorrida(true)
document.getElementById('mPausa').onclick=pausar
document.getElementById('mPular').onclick=()=>irPara(corrida.atual+1)
document.getElementById('mSair').onclick=()=>terminar(false)
document.addEventListener('visibilitychange',async()=>{if(corrida&&!document.hidden){try{corrida.trava=await navigator.wakeLock?.request('screen')}catch{}}})
