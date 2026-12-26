// Treinador por voz: avisos por distância e tempo, comparação com o trecho anterior, pace-alvo e música.
// Usa a voz do próprio celular. As escolhas ficam só neste aparelho.
const chaveVoz='rumo-voz-v1'
const cfgVoz={modo:'ambos',cada:1000,minutos:0,volume:1,comparar:true,media:true,total:true,motivar:true,alvo:0,folga:15}
try{Object.assign(cfgVoz,JSON.parse(localStorage.getItem(chaveVoz))||{})}catch{}
const plural=(n,um,muitos)=>n+' '+(n===1?um:muitos)
function tempoFala(s){
 s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60,p=[]
 if(h)p.push(plural(h,'hora','horas'));if(m)p.push(plural(m,'minuto','minutos'));if(r||!p.length)p.push(plural(r,'segundo','segundos'))
 return p.length>1?p.slice(0,-1).join(', ')+' e '+p.at(-1):p[0]
}
function distFala(m){
 const k=Math.floor(m/1000),r=Math.round(m%1000)
 return[k?plural(k,'quilômetro','quilômetros'):'',r?r+' metros':''].filter(Boolean).join(' e ')
}

// Voz e bipe. Os avisos entram em fila: nenhum quilômetro é pulado porque outra frase estava tocando.
let falas=[]
const faladas=[] // últimas frases, para a tela e para os testes
function falar(t){
 faladas.push(t);if(faladas.length>30)faladas.shift()
 const l=document.getElementById('mFala');if(l)l.textContent=t
 if(cfgVoz.modo==='bipe'||cfgVoz.modo==='mudo')return
 try{
  if(falas.length>3){speechSynthesis.cancel();falas=[]} // fila presa
  const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';u.volume=cfgVoz.volume
  const v=speechSynthesis.getVoices().find(v=>/^pt[-_]BR/i.test(v.lang));if(v)u.voice=v
  const fim=()=>{falas=falas.filter(x=>x!==u);if(!falas.length)musica.volume=1}
  u.onend=u.onerror=fim;setTimeout(fim,25000)
  falas.push(u);musica.volume=.25;speechSynthesis.speak(u)
 }catch{musica.volume=1}
}
function calar(){try{speechSynthesis.cancel()}catch{}falas=[];musica.volume=1}
let som=null
// Permite que o som do app toque junto com o app de música (iPhone); no Android já é assim.
function misturarSom(){try{if(navigator.audioSession)navigator.audioSession.type=musica.src&&!musica.paused?'playback':'ambient'}catch{}}
async function bipe(){
 if(cfgVoz.modo==='voz'||cfgVoz.modo==='mudo')return
 try{
  misturarSom();som??=new AudioContext();await som.resume()
  const o=som.createOscillator(),g=som.createGain();o.frequency.value=880;g.gain.value=.2*cfgVoz.volume
  o.connect(g).connect(som.destination);o.start();o.stop(som.currentTime+.25)
  o.onended=()=>som.suspend() // libera o áudio para a música
 }catch{}
}
function sinal(padrao){if(cfgVoz.modo!=='mudo')navigator.vibrate?.(padrao);bipe()}

// Avisos por distância
const sorteia=l=>l[Math.floor(Math.random()*l.length)]
const FRASES={
 rapido:['Boa! Você acelerou.','Muito bem, trecho mais forte.','Excelente, você está crescendo na corrida.'],
 igual:['Ritmo constante, muito bom.','Isso, continue assim.','Controle perfeito.'],
 lento:['Tudo bem. Solte os ombros e respire.','Encurte a passada e siga no seu ritmo.','Calma, um passo de cada vez.']
}
let coach={tBloco:0,minutos:0,fora:0,espera:0}
function coachIniciar(){coach={tBloco:0,minutos:0,fora:0,espera:Date.now()+60000};fecharEscolha()}
const alvoAtivo=()=>corrida?.livre?cfgVoz.alvo:0 // treino guiado segue por esforço, sem ritmo-alvo
function coachBloco(blocos,tam,totalSeg){
 const pace=b=>b/(tam/1000),n=blocos.length,atual=pace(blocos[n-1]),f=[distFala(n*tam)+'.']
 const umKm=tam===1000,curto=tam<500 // trecho curto, frase curta
 f.push(umKm?'Este quilômetro em '+tempoFala(atual)+'.':'Pace deste trecho: '+tempoFala(atual)+' por quilômetro.')
 if(n>1){
  const ant=pace(blocos[n-2]),dif=Math.round(atual)-Math.round(ant)
  if(cfgVoz.comparar)f.push('No anterior, '+tempoFala(ant)+'. '+(dif===0?'Mesmo ritmo.':'Você foi '+tempoFala(Math.abs(dif))+(dif<0?' mais rápido.':' mais lento.')))
  if(cfgVoz.motivar&&!curto)f.push(sorteia(FRASES[dif<-5?'rapido':dif>5?'lento':'igual']))
 }
 if(cfgVoz.total&&!curto)f.push('Tempo total: '+tempoFala(totalSeg)+'.')
 if(cfgVoz.media&&n>1&&!curto)f.push('Pace médio: '+tempoFala(totalSeg/(n*tam/1000))+'.')
 const alvo=alvoAtivo(),dif=alvo?Math.round(atual)-alvo:0
 coach.tBloco=Date.now()
 if(alvo&&Math.abs(dif)<=cfgVoz.folga)f.push('Dentro do alvo de '+tempoFala(alvo)+'.')
 sinal([200,100,200]);falar(f.join(' '))
 if(alvo&&Math.abs(dif)>cfgVoz.folga)alertaPace(atual)
}
// Vigia o pace e o aviso por tempo, a cada segundo
function coachTique(){
 if(!corrida||!gps||gps.pausado||!gps.pontos.length)return
 const t=gpsTempoAtivo()
 if(cfgVoz.minutos&&Math.floor(t/60/cfgVoz.minutos)>coach.minutos){
  coach.minutos=Math.floor(t/60/cfgVoz.minutos)
  const m=gpsMetros(),agora=gpsRitmoSeg();sinal([200])
  falar(tempoFala(coach.minutos*cfgVoz.minutos*60)+' de corrida. '+(m>=100?kmTxt(m).replace(',',' vírgula ')+' quilômetros. Pace médio: '+tempoFala(t/(m/1000))+'.':'')+(agora&&agora<900?' Pace agora: '+tempoFala(agora)+'.':''))
 }
 const alvo=alvoAtivo(),r=gpsRitmoSeg()
 if(!alvo||r===null||r>900||gps.m<200||Math.abs(r-alvo)<=cfgVoz.folga){coach.fora=0;return}
 if(++coach.fora<15||Date.now()<coach.espera||Date.now()-coach.tBloco<20000)return
 alertaPace(r)
}
function alertaPace(r){
 const alvo=cfgVoz.alvo,lento=r>alvo;r=Math.round(r/5)*5
 coach.fora=0;coach.espera=Date.now()+120000
 sinal(lento?[500,150,500]:[150,80,150,80,150])
 falar(lento?'Atenção: seu pace caiu para '+tempoFala(r)+'. O alvo é '+tempoFala(alvo)+'. Quer manter o alvo ou escolher outro? Toque na tela.'
  :'Você está em '+tempoFala(r)+', mais rápido que o alvo de '+tempoFala(alvo)+'. Quer aumentar o pace ou manter o alvo? Toque na tela.')
 const cx=document.getElementById('mEscolha')
 cx.querySelector('p').textContent=(lento?'Pace caiu para ':'Mais rápido: ')+relogio(r)+'/km · alvo '+relogio(alvo)
 const b=cx.querySelectorAll('button')
 b[0].textContent='Manter '+relogio(alvo);b[0].onclick=()=>{falar('Mantido: '+tempoFala(alvo)+'.');fecharEscolha()}
 b[1].textContent='Mudar para '+relogio(r);b[1].onclick=()=>{mudarAlvo(r);falar('Novo alvo: '+tempoFala(r)+' por quilômetro.');fecharEscolha()}
 b[2].onclick=()=>{mudarAlvo(0);falar('Alvo desligado.');fecharEscolha()}
 cx.hidden=false;clearTimeout(coach.some);coach.some=setTimeout(fecharEscolha,30000) // sem resposta, mantém
}
function fecharEscolha(){clearTimeout(coach.some);document.getElementById('mEscolha').hidden=true}
function mudarAlvo(s){if(s)s=Math.min(900,Math.max(150,Math.round(s/5)*5));cfgVoz.alvo=s;salvarVoz();document.getElementById('vAlvo').value=String(s);previsao()}

// Configurações
function salvarVoz(){try{localStorage.setItem(chaveVoz,JSON.stringify(cfgVoz))}catch{}resumoVoz()}
function resumoVoz(){
 const c=cfgVoz,p=[]
 if(c.modo==='mudo')p.push('Sem avisos')
 else p.push(c.cada?'A cada '+(c.cada<1000?c.cada+' m':c.cada/1000+' km'):'Sem aviso por distância')
 if(c.minutos)p.push('a cada '+c.minutos+' min')
 p.push(c.alvo?'alvo '+relogio(c.alvo)+'/km':'sem pace-alvo')
 document.getElementById('vResumo').textContent=p.join(' · ')
}
for(const [id,chave] of [['vModo','modo'],['vFolga','folga'],['vVolume','volume']]){
 const e=document.getElementById(id);e.value=cfgVoz[chave]
 e.onchange=()=>{cfgVoz[chave]=chave==='modo'?e.value:Number(e.value);salvarVoz()}
}
// Lista com valores prontos e "Outro valor…" para digitar
for(const [id,chave,min,max] of [['vCada','cada',100,20000],['vMin','minutos',1,120]]){
 const e=document.getElementById(id),o=document.getElementById(id+'Outro'),pronto=[...e.options].some(x=>x.value===String(cfgVoz[chave]))
 e.value=pronto?String(cfgVoz[chave]):'outro';o.parentElement.hidden=pronto;o.value=cfgVoz[chave]||''
 e.onchange=()=>{const x=e.value==='outro';o.parentElement.hidden=!x;if(x){o.value=cfgVoz[chave]||min;o.focus()}else{cfgVoz[chave]=Number(e.value);salvarVoz()}}
 o.onchange=()=>{const v=Math.min(max,Math.max(min,Math.round(Number(o.value)||min)));o.value=v;cfgVoz[chave]=v;salvarVoz()}
}
for(const chave of ['comparar','media','total','motivar']){
 const e=document.getElementById('v_'+chave);e.checked=cfgVoz[chave];e.onchange=()=>{cfgVoz[chave]=e.checked;salvarVoz()}
}
// Pace de 2:30 a 15:00 por km, agrupado por nível (referência aproximada)
const NIVEIS=[['Elite',150,205],['Competitivo',210,250],['Avançado',255,325],['Intermediário',330,415],['Iniciante',420,535],['Caminhada e trote',540,900]]
const longo=s=>{s=Math.round(s);const h=Math.floor(s/3600);return h?h+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):relogio(s)}
function previsao(){
 const s=cfgVoz.alvo
 document.getElementById('vPrevisao').textContent=s?'Nesse pace: 5 km em '+longo(s*5)+' · 10 km em '+longo(s*10)+' · 15 km em '+longo(s*15)+' · meia em '+longo(s*21.0975)+' · maratona em '+longo(s*42.195)+'.':''
}
{
 const e=document.getElementById('vAlvo')
 for(const [nome,de,ate] of NIVEIS){
  const g=document.createElement('optgroup');g.label=nome+' · '+relogio(de)+' a '+relogio(ate)
  for(let s=de;s<=ate;s+=5){const o=document.createElement('option');o.value=s;o.textContent=relogio(s)+' /km';g.append(o)}
  e.append(g)
 }
 e.value=String(cfgVoz.alvo);e.onchange=()=>mudarAlvo(Number(e.value));previsao()
 document.getElementById('vTeste').onclick=()=>{
  calar();sinal([200,100,200])
  falar('2 quilômetros. Este quilômetro em 6 minutos e 20 segundos. No anterior, 6 minutos e 30 segundos. Você foi 10 segundos mais rápido.')
 }
}

// Música: arquivos do celular tocam aqui; apps de música tocam por fora, junto com a voz
const musica=new Audio();let faixas=[],faixa=0
function tocarFaixa(k){
 if(!faixas.length)return
 faixa=(k+faixas.length)%faixas.length
 if(musica.src)URL.revokeObjectURL(musica.src)
 musica.src=URL.createObjectURL(faixas[faixa]);musica.play().then(misturarSom).catch(()=>{});telaMusica()
}
function telaMusica(){
 const tem=faixas.length>0
 document.getElementById('vMusica').textContent=tem?plural(faixas.length,'música escolhida','músicas escolhidas')+' · '+faixas[faixa].name.replace(/\.\w+$/,''):''
 for(const b of document.querySelectorAll('.tocar')){b.hidden=!tem;b.textContent=musica.paused?'▶ Música':'❚❚ Música'}
 for(const b of document.querySelectorAll('.proxima'))b.hidden=!tem
}
musica.onended=()=>tocarFaixa(faixa+1)
musica.onplay=musica.onpause=telaMusica
document.getElementById('vArquivos').onchange=e=>{if(!e.target.files.length)return;musica.pause();faixas=[...e.target.files];faixa=0;musica.removeAttribute('src');telaMusica()}
for(const b of document.querySelectorAll('.tocar'))b.onclick=()=>{if(!musica.src)tocarFaixa(faixa);else if(musica.paused)musica.play().catch(()=>{});else musica.pause()}
for(const b of document.querySelectorAll('.proxima'))b.onclick=()=>tocarFaixa(faixa+1)

// Modo bolso: tela preta que ignora toques; segure para liberar
{
 const t=document.getElementById('mBolso');let espera
 const solta=()=>{clearTimeout(espera);t.classList.remove('segura')}
 document.getElementById('mTravar').onclick=()=>{t.hidden=false}
 t.onpointerdown=()=>{solta();t.classList.add('segura');espera=setTimeout(()=>{t.hidden=true;solta();navigator.vibrate?.(80)},1500)}
 t.onpointerup=t.onpointercancel=t.onpointerleave=solta
 t.oncontextmenu=e=>e.preventDefault()
 setInterval(()=>{if(!t.hidden)document.getElementById('bInfo').textContent=gps?kmTxt(gpsMetros())+' km · '+gpsRitmoAtual()+'/km':document.getElementById('mTempo').textContent},1000)
}
// Mapa ao vivo na tela da corrida
{
 const d=document.getElementById('mMapa'),m=document.getElementById('modo')
 document.getElementById('mVerMapa').onclick=()=>{d.hidden=!d.hidden;m.classList.toggle('comMapa',!d.hidden);mapaVivo()}
 setInterval(mapaVivo,3000)
}
function mapaVivo(){
 const d=document.getElementById('mMapa');if(!gps||d.hidden||!gps.pontos.length||document.hidden)return
 desenharMapa('mMapa',gps.pontos.map(p=>[p.lat,p.lon,Math.round((p.t-gps.inicio)/1000),p.s]),gps.m,true)
}
function fecharMapaVivo(){document.getElementById('mMapa').hidden=true;document.getElementById('modo').classList.remove('comMapa')}
// Se o app ficou fechado durante a corrida, avisa que aquele pedaço foi estimado
let sumiu=0
document.addEventListener('visibilitychange',()=>{
 if(!corrida?.gps||!gps||gps.pausado){sumiu=0;return}
 if(document.hidden){sumiu=Date.now();return}
 if(sumiu&&Date.now()-sumiu>15000)falar('Voltei a medir. Fiquei '+tempoFala((Date.now()-sumiu)/1000)+' sem ver o percurso. Deixe este app aberto na tela.')
 sumiu=0
})
resumoVoz()
