// GPS da corrida: distância, ritmo médio e atual, parciais por km e trajetória no mapa.
// A distância é calculada aqui, com três fontes que se conferem: posição (filtrada), velocidade
// medida pelo sinal (Doppler) e passos do acelerômetro para cobrir trechos sem sinal.
// Tudo fica só neste aparelho (localStorage). Nada é enviado; o mapa de ruas só baixa as imagens das ruas.
const chaveGps='rumo-gps-v1',chaveRascunho='rumo-gps-rascunho'
let corridasGps=[]
try{corridasGps=JSON.parse(localStorage.getItem(chaveGps))||[]}catch{}
let gps=null
const rad=x=>x*Math.PI/180
function distancia(a,b){
 const dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon)
 const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2
 return 2*6371000*Math.asin(Math.sqrt(h))
}
const ritmoTxt=(seg,m)=>m<10?'--:--':relogio(seg/(m/1000))
const kmTxt=m=>(m/1000).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
const gpsPossivel=()=>'geolocation' in navigator&&window.isSecureContext!==false&&window.top===window
const PRECISAO=35,VEL_MAX=9,LACUNA=8000 // metros, m/s (32 km/h) e ms sem sinal
function gpsIniciar(){
 if(!gpsPossivel())return false
 gps={pontos:[],m:0,est:0,ultimo:null,fixo:null,kal:null,pausado:false,seg:0,inicio:Date.now(),tempoParado:0,pausaDesde:null,retomada:0,parciais:[],marcaKm:0,cada:cfgVoz.cada,blocos:[],marcaBloco:0,dop:0,confere:{pos:0,dop:0},passos:null,status:'Procurando sinal de GPS…'}
 gpsLigar()
 passosIniciar();gpsTela();return true
}
function gpsErro(e){if(gps){gps.status=e.code===1?'GPS bloqueado: permita a localização para este site.':'Sem sinal de GPS. Fique em local aberto.';gpsTela()}}
function gpsLigar(){
 if(gps.id!==undefined)navigator.geolocation.clearWatch(gps.id)
 gps.ligado=Date.now()
 gps.id=navigator.geolocation.watchPosition(gpsPonto,gpsErro,{enableHighAccuracy:true,maximumAge:0,timeout:30000})
}
// O navegador às vezes para de mandar posições sem avisar: depois de 12 s em silêncio, religa e pede uma leitura avulsa
function gpsVigia(){
 if(gps.pausado||document.hidden||Date.now()-Math.max(gps.ouvido||0,gps.ligado)<12000)return
 gps.religou=(gps.religou||0)+1;gpsLigar()
 navigator.geolocation.getCurrentPosition(gpsPonto,()=>{},{enableHighAccuracy:true,maximumAge:0,timeout:10000})
}
// Suaviza a posição dando mais peso às leituras precisas (filtro de Kalman simples)
function suavizar(k,lat,lon,acc,t){
 acc=Math.max(acc,3)
 if(!k)return{lat,lon,v:acc*acc,t}
 const v=k.v+Math.max(0,t-k.t)/1000*9,g=v/(v+acc*acc)
 return{lat:k.lat+g*(lat-k.lat),lon:k.lon+g*(lon-k.lon),v:(1-g)*v,t}
}
function gpsPonto(p){
 if(!gps||gps.pausado)return
 gps.ouvido=Date.now()
 const {latitude:lat,longitude:lon,accuracy:acc,speed}=p.coords
 gps.desvio??=Math.abs(Date.now()-p.timestamp)>5000?Date.now()-p.timestamp:0 // relógio do GPS diferente do celular
 const t=p.timestamp+gps.desvio
 if(t<gps.retomada||(gps.fixo&&t<=gps.fixo.t))return // leitura velha ou repetida
 // a primeira leitura precisa ser boa; depois de 20 s aceita a precisão comum
 const limite=!gps.pontos.length&&Date.now()-gps.inicio<20000?20:PRECISAO
 if(!(acc<=limite)){gps.status='GPS fraco (±'+Math.round(acc)+' m), aguardando…';return gpsTela()}
 const cru={lat,lon,t},f=gps.fixo,dtF=f?(t-f.t)/1000:0
 if(f&&distancia(f,cru)/dtF>VEL_MAX+acc/dtF/2)return gpsTela() // salto irreal
 gps.status='GPS ok · precisão '+Math.round(acc)+' m'
 const lacuna=f&&t-f.t>LACUNA
 const vel=Number.isFinite(speed)&&speed>=0&&speed<=VEL_MAX?speed:null
 if(f&&!lacuna)gps.dop=vel===null||gps.dop===null?null:gps.dop+vel*dtF
 gps.kal=suavizar(lacuna?null:gps.kal,lat,lon,acc,t);gps.fixo=cru
 const pt={lat:+gps.kal.lat.toFixed(6),lon:+gps.kal.lon.toFixed(6),t,s:gps.seg,m:gps.m},u=gps.ultimo
 if(!u){gpsAncorar(pt);if(gps.pontos.length===1)gpsPronto();return gpsTela()}
 const d=distancia(u,pt),dt=(t-u.t)/1000
 if(lacuna){
  // sem sinal (túnel, app em segundo plano): linha reta ou passos, o que for maior
  const passos=passosDesde(),inc=Math.max(d,Math.min(passos,7*dt))
  gps.est+=inc;gpsSomar(inc,pt);return gpsTela()
 }
 if(d<4)return gpsTela()
 const c=gps.confere,dop=gps.dop
 if(dop!==null&&dop/dt>1.2){c.pos=c.pos*.98+d;c.dop=c.dop*.98+dop}
 const razao=c.dop/(c.pos||1),dopBom=dop!==null&&c.pos>60&&razao>.8&&razao<1.25
 let inc=dopBom?dop:d
 if(passosParado())inc=0 // de pé no sinal: só ruído do GPS
 gpsSomar(inc,pt);passosCalibrar(inc);gpsTela()
}
function gpsAncorar(pt){gps.pontos.push(pt);gps.ultimo=pt;gps.dop=0;if(gps.passos)gps.passos.marca=gps.passos.n}
const ativoEm=t=>(t-gps.inicio-gps.tempoParado)/1000
function gpsSomar(inc,pt){
 const m0=gps.m,a0=ativoEm(gps.ultimo.s===pt.s?gps.ultimo.t:gps.retomada),a1=ativoEm(pt.t)
 gps.m+=inc;pt.m=gps.m
 const quando=alvo=>a0+(a1-a0)*(alvo-m0)/(inc||1) // instante exato em que cruzou a marca
 while(gps.m>=(gps.parciais.length+1)*1000){const q=quando((gps.parciais.length+1)*1000);gps.parciais.push(Math.round(q-gps.marcaKm));gps.marcaKm=q}
 let novo=false
 while(gps.cada&&gps.m>=(gps.blocos.length+1)*gps.cada){const q=quando((gps.blocos.length+1)*gps.cada);gps.blocos.push(q-gps.marcaBloco);gps.marcaBloco=q;novo=true}
 gpsAncorar(pt)
 if(novo)coachBloco(gps.blocos,gps.cada,gps.marcaBloco)
}
function gpsPronto(){
 // na corrida livre o relógio só vale a partir do sinal
 if(corrida?.livre&&corrida.pausado===null&&Date.now()-gps.inicio<90000){corrida.inicio=Date.now();gps.inicio=Math.min(gps.pontos[0].t,Date.now());falar('GPS pronto. Pode correr.')}
 else falar('GPS pronto.')
}

// Passos pelo acelerômetro: a passada é medida com o próprio GPS quando o sinal está bom
function passosIniciar(){
 const s={n:0,marca:0,media:9.8,alto:false,tPasso:0,tSensor:0,calM:0,calN:0};gps.passos=s
 s.ouvir=e=>{
  const a=e.accelerationIncludingGravity;if(!a||a.x===null)return
  const agora=Date.now(),v=Math.hypot(a.x,a.y,a.z);s.tSensor=agora;s.media+=.05*(v-s.media)
  const x=v-s.media
  if(!s.alto&&x>2&&agora-s.tPasso>250){s.alto=true;s.n++;s.tPasso=agora}else if(x<.5)s.alto=false
 }
 try{
  const pede=window.DeviceMotionEvent?.requestPermission
  if(pede)pede.call(DeviceMotionEvent).then(r=>{if(r==='granted')addEventListener('devicemotion',s.ouvir)}).catch(()=>{})
  else addEventListener('devicemotion',s.ouvir)
 }catch{}
}
function passada(){const s=gps.passos,p=s&&s.calM>=100&&s.calN>=60?s.calM/s.calN:0;return p>.4&&p<2.2?p:0}
const passosDesde=()=>gps.passos?(gps.passos.n-gps.passos.marca)*passada():0
function passosCalibrar(inc){
 const s=gps.passos;if(!s||!inc)return
 const n=s.n-(s.calMarca??s.n);s.calMarca=s.n
 if(n>0){s.calM+=inc;s.calN+=n;if(s.calM>1000){s.calM/=2;s.calN/=2}}
}
function passosParado(){const s=gps.passos,a=Date.now();return !!(s&&passada()&&a-s.tSensor<2000&&a-s.tPasso>5000)}
// Distância na tela: durante a falta de sinal, soma os passos por enquanto
function gpsMetros(){return gps.m+(gps.ultimo&&!gps.pausado&&gps.fixo&&Date.now()-gps.fixo.t>LACUNA?Math.min(passosDesde(),7*(Date.now()-gps.ultimo.t)/1000):0)}

function gpsTempoAtivo(){return gps?((gps.pausaDesde??Date.now())-gps.inicio-gps.tempoParado)/1000:0}
// Ritmo dos últimos segundos (s/km); null se parado, pausado ou sem dados
function gpsRitmoSeg(janela=30){
 const p=gps.pontos,u=p.at(-1);if(!u||gps.pausado||Date.now()-u.t>12000)return null
 let k=p.length-1
 while(k>0&&p[k-1].s===u.s&&u.t-p[k].t<janela*1000)k--
 const m=u.m-p[k].m,s=(u.t-p[k].t)/1000
 return m>=20&&s>=janela*.6?s/(m/1000):null
}
function gpsRitmoAtual(){const r=gpsRitmoSeg();return r&&r<1800?relogio(r):'--:--'}
function gpsPausar(sim){
 if(!gps||gps.pausado===sim)return
 if(sim){const extra=gpsMetros()-gps.m;gps.m+=extra;gps.est+=extra;gps.pausado=true;gps.pausaDesde=Date.now()}
 else{gps.pausado=false;gps.tempoParado+=Date.now()-gps.pausaDesde;gps.pausaDesde=null;gps.retomada=Date.now();gps.seg++;gps.ultimo=gps.fixo=gps.kal=null;gps.dop=0;if(gps.passos)gps.passos.calMarca=undefined}
}
function gpsTela(){
 const e=document.getElementById('mGps');if(!e)return
 if(!gps){e.hidden=true;return}
 e.hidden=false
 const t=gpsTempoAtivo(),m=gpsMetros()
 if(gps.fixo&&!gps.pausado&&Date.now()-gps.fixo.t>LACUNA)gps.status='Sem sinal agora'+(passada()?' · contando pelos passos':' · volto a medir quando o sinal voltar')
 e.querySelector('#gKm').textContent=kmTxt(m)
 e.querySelector('#gRitmo').textContent=ritmoTxt(t,m)
 e.querySelector('#gAtual').textContent=gpsRitmoAtual()
 e.querySelector('#gStatus').textContent=gps.status
}
setInterval(()=>{if(gps){gpsVigia();gpsTela();coachTique()}},1000)
function gpsRegistro(g,diaTreino){
 return{id:g.inicio,quando:new Date(g.inicio).toISOString(),dia:diaTreino,m:Math.round(g.m),est:Math.round(g.est),seg:Math.round(((g.pausaDesde??Date.now())-g.inicio-g.tempoParado)/1000),parciais:g.parciais,pontos:g.pontos.map(p=>[p.lat,p.lon,Math.round((p.t-g.inicio)/1000),p.s])}
}
// Cópia de segurança a cada 15 s: se o navegador fechar, a corrida não se perde
function gpsRascunho(){
 if(!gps||gps.pontos.length<2||gps.m<20)return
 try{localStorage.setItem(chaveRascunho,JSON.stringify(gpsRegistro(gps,plano[corrida?.i??0][0])))}catch{}
}
setInterval(gpsRascunho,15000)
document.addEventListener('visibilitychange',()=>{if(document.hidden)gpsRascunho()})
addEventListener('pagehide',gpsRascunho)
function gpsParar(diaTreino){
 if(!gps)return null
 navigator.geolocation.clearWatch(gps.id);removeEventListener('devicemotion',gps.passos?.ouvir)
 if(!gps.pausado){const extra=gpsMetros()-gps.m;gps.m+=extra;gps.est+=extra}
 const g=gps;gps=null;gpsTela()
 try{localStorage.removeItem(chaveRascunho)}catch{}
 if(g.pontos.length<2||g.m<20)return null
 const reg=gpsRegistro(g,diaTreino)
 corridasGps.unshift(reg)
 try{localStorage.setItem(chaveGps,JSON.stringify(corridasGps))}catch{reg.semSalvar=true}
 listarGps();mostrarGps(reg.id)
 return reg
}

// Lista e mapa das corridas com GPS
function listarGps(){
 const lista=document.getElementById('listaGps');if(!lista)return
 lista.replaceChildren()
 document.getElementById('semGps').hidden=corridasGps.length>0
 for(const r of corridasGps){
  const b=document.createElement('button'),d=new Date(r.quando)
  b.type='button';b.dataset.id=r.id
  b.textContent=d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · '+kmTxt(r.m)+' km · '+relogio(r.seg)+' · '+ritmoTxt(r.seg,r.m)+'/km'
  b.onclick=()=>mostrarGps(r.id)
  lista.append(b)
 }
 window.desenharRelatorio?.()
}
function mostrarGps(id){
 const r=corridasGps.find(x=>x.id===id);if(!r)return
 document.querySelectorAll('#listaGps button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id==String(id)))
 const box=document.getElementById('detalheGps');box.hidden=false;box.dataset.id=id
 const d=new Date(r.quando)
 document.getElementById('resumoGps').textContent=d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+' · '+kmTxt(r.m)+' km em '+relogio(r.seg)+' · ritmo médio '+ritmoTxt(r.seg,r.m)+'/km'+(typeof kcal==='function'&&kcal(r.m)?' · cerca de '+kcal(r.m)+' kcal':'')+(r.est>=20?' · inclui cerca de '+kmTxt(r.est)+' km estimados sem sinal':'')
 document.getElementById('parciaisGps').innerHTML=r.parciais.map((s,k)=>'<span><b>km '+(k+1)+'</b> '+relogio(s)+'</span>').join('')||'<span>Menos de 1 km: sem parciais.</span>'
 desenharGps(r);telaRuas(r)
}
function desenharGps(r){
 const falhas=desenharMapa('mapaGps',r.pontos,r.m,false)
 document.getElementById('notaMapa').hidden=!falhas
}
// Mapas do mundo todo: ruas, satélite e relevo. A escolha fica guardada.
const MAPAS={
 'Ruas':['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}],
 'Satélite':['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Imagens © Esri'}],
 'Relevo':['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© OpenStreetMap, SRTM · OpenTopoMap (CC-BY-SA)'}]
}
const mapas={}
// Separa o que foi medido do que ficou sem medição (mais de 25 s e 60 m entre dois pontos)
function trechos(pontos){
 const medidos=[],falhas=[]
 pontos.forEach((p,k)=>{
  const a=pontos[k-1],q=[p[0],p[1]]
  if(!a||a[3]!==p[3]){medidos.push([q]);return}
  if(p[2]-a[2]>25&&distancia({lat:a[0],lon:a[1]},{lat:p[0],lon:p[1]})>60){falhas.push([[a[0],a[1]],q]);medidos.push([q]);return}
  medidos.at(-1).push(q)
 })
 return{medidos,falhas}
}
const rumo=(a,b)=>Math.atan2((b[1]-a[1])*Math.cos(rad(a[0])),b[0]-a[0])*180/Math.PI
// Setas de direção: cerca de oito por corrida, longe das marcas de km
function setas(pontos,m){
 const passo=Math.max(150,m/8),l=[];let ac=0,prox=passo/2
 for(let k=1;k<pontos.length-1;k++){
  const a=pontos[k-1],b=pontos[k];if(a[3]!==b[3])continue
  ac+=distancia({lat:a[0],lon:a[1]},{lat:b[0],lon:b[1]})
  if(ac>=prox){l.push([b,Math.round(rumo(a,pontos[k+1]))]);prox=ac+passo}
 }
 return l
}
function marcasKm(pontos,m){
 const ac=[0];for(let k=1;k<pontos.length;k++){const a=pontos[k-1],b=pontos[k];ac.push(ac[k-1]+(a[3]===b[3]?distancia({lat:a[0],lon:a[1]},{lat:b[0],lon:b[1]}):0))}
 const esc=m/(ac.at(-1)||1),l=[]
 ac.forEach((x,k)=>{while(x*esc>=(l.length+1)*1000)l.push(pontos[k])})
 return l
}
function desenharMapa(id,pontos,m,vivo){
 const pts=pontos.map(p=>[p[0],p[1]]),div=document.getElementById(id),{medidos,falhas}=trechos(pontos)
 if(window.L){
  let e=mapas[id]
  if(!e){
   div.replaceChildren();e=mapas[id]={mapa:L.map(div,{zoomControl:!vivo})}
   const camadas=Object.fromEntries(Object.entries(MAPAS).map(([n,[u,o]])=>[n,L.tileLayer(u,o)]))
   let nome='Ruas';try{nome=localStorage.getItem('rumo-mapa')||nome}catch{}
   ;(camadas[nome]||camadas.Ruas).addTo(e.mapa);L.control.layers(camadas).addTo(e.mapa)
   e.mapa.on('baselayerchange',x=>{try{localStorage.setItem('rumo-mapa',x.name)}catch{}})
  }
  e.camada?.remove();e.camada=L.layerGroup().addTo(e.mapa)
  for(const s of medidos)if(s.length>1){L.polyline(s,{color:'#fff',weight:9,opacity:.8}).addTo(e.camada);L.polyline(s,{color:'#1749b3',weight:5}).addTo(e.camada)}
  for(const s of falhas)L.polyline(s,{color:'#eb622b',weight:4,dashArray:'4 9'}).addTo(e.camada)
  setas(pontos,m).forEach(([p,g])=>L.marker([p[0],p[1]],{icon:L.divIcon({className:'seta',html:'<i style="transform:rotate('+g+'deg)">▲</i>',iconSize:[18,18]}),interactive:false}).addTo(e.camada))
  marcasKm(pontos,m).forEach((p,k)=>L.marker([p[0],p[1]],{icon:L.divIcon({className:'kmPin',html:String(k+1),iconSize:[24,24]}),interactive:false}).addTo(e.camada))
  L.circleMarker(pts[0],{radius:8,color:'#fff',weight:3,fillColor:'#16a34a',fillOpacity:1}).bindTooltip('Largada').addTo(e.camada)
  L.circleMarker(pts.at(-1),{radius:8,color:'#fff',weight:3,fillColor:'#eb622b',fillOpacity:1}).bindTooltip(vivo?'Você':'Chegada').addTo(e.camada)
  setTimeout(()=>{e.mapa.invalidateSize();e.mapa.fitBounds(L.latLngBounds(pts),{padding:[24,24],maxZoom:17})},50)
 }else{
  // Sem internet para o mapa: desenho simples da trajetória
  const la=pts.map(p=>p[0]),lo=pts.map(p=>p[1]),mi=[Math.min(...la),Math.min(...lo)],ma=[Math.max(...la),Math.max(...lo)]
  const k=Math.cos(rad((mi[0]+ma[0])/2)),w=(ma[1]-mi[1])*k||1e-6,h=(ma[0]-mi[0])||1e-6,esc=300/Math.max(w,h)
  const linha=(s,cor)=>'<polyline points="'+s.map(([a,b])=>((b-mi[1])*k*esc+10).toFixed(1)+','+((ma[0]-a)*esc+10).toFixed(1)).join(' ')+'" fill="none" stroke-linejoin="round" '+cor+'/>'
  div.innerHTML='<svg viewBox="0 0 '+(w*esc+20)+' '+(h*esc+20)+'" style="width:100%;height:100%;background:#e8eef8">'+medidos.map(s=>linha(s,'stroke="#1749b3" stroke-width="4"')).join('')+falhas.map(s=>linha(s,'stroke="#eb622b" stroke-width="3" stroke-dasharray="4 7"')).join('')+'</svg>'
 }
 return falhas.length
}
// Ruas percorridas: baixa os nomes das ruas da região (OpenStreetMap) e compara aqui no aparelho.
// Sai do celular só um retângulo aproximado da região, nunca o percurso, e só quando o botão é tocado.
function ruasDe(pontos,vias){
 const k=Math.cos(rad(pontos[0][0]))*111195,xy=(a,o)=>[(o-pontos[0][1])*k,(a-pontos[0][0])*111195],segs=[]
 for(const v of vias){const g=v.geometry.map(q=>xy(q.lat,q.lon));for(let i=1;i<g.length;i++)segs.push([g[i-1],g[i],v.tags.name])}
 const l=[]
 for(let i=1;i<pontos.length;i++){
  const a=pontos[i-1],b=pontos[i];if(a[3]!==b[3]||b[2]-a[2]>25)continue
  const p=xy(a[0],a[1]),q=xy(b[0],b[1]),dx=q[0]-p[0],dy=q[1]-p[1],m=Math.hypot(dx,dy);if(!m)continue
  const c=[(p[0]+q[0])/2,(p[1]+q[1])/2];let nome=null,melhor=22
  for(const [s,t,n] of segs){
   const ex=t[0]-s[0],ey=t[1]-s[1],e=Math.hypot(ex,ey);if(!e)continue
   const f=Math.max(0,Math.min(1,((c[0]-s[0])*ex+(c[1]-s[1])*ey)/(e*e))),d=Math.hypot(c[0]-s[0]-f*ex,c[1]-s[1]-f*ey)
   if(d<melhor&&Math.abs(dx*ex+dy*ey)/(m*e)>.8){melhor=d;nome=n} // perto e na mesma direção
  }
  if(!nome)continue
  const u=l.at(-1);if(u&&u[0]===nome)u[1]+=m;else l.push([nome,m])
 }
 // tira cruzamentos rápidos e junta a mesma rua de novo
 return l.filter(x=>x[1]>=35).reduce((r,x)=>{const u=r.at(-1);if(u&&u[0]===x[0])u[1]+=x[1];else r.push([...x]);return r},[]).map(([n,m])=>[n,Math.round(m)])
}
function telaRuas(r){
 const ul=document.getElementById('listaRuas'),b=document.getElementById('verRuas');ul.replaceChildren()
 b.hidden=!!r.ruas?.length;b.textContent='Ver ruas por onde passei'
 for(const [n,m] of r.ruas||[]){const li=document.createElement('li');li.textContent=n+' · '+(m<1000?Math.round(m/10)*10+' m':kmTxt(m)+' km');ul.append(li)}
}
document.getElementById('verRuas').onclick=async()=>{
 const r=corridasGps.find(x=>x.id==document.getElementById('detalheGps').dataset.id),b=document.getElementById('verRuas');if(!r)return
 b.textContent='Buscando ruas…';b.disabled=true
 const la=r.pontos.map(p=>p[0]),lo=r.pontos.map(p=>p[1]),f=x=>(Math.floor(x*500)/500).toFixed(3),c=x=>(Math.ceil(x*500)/500).toFixed(3)
 const q='[out:json][timeout:20];way["highway"]["name"]('+[f(Math.min(...la)),f(Math.min(...lo)),c(Math.max(...la)),c(Math.max(...lo))]+');out tags geom;'
 let vias=null
 for(const u of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter']){
  try{const x=await fetch(u,{method:'POST',body:new URLSearchParams({data:q}),signal:AbortSignal.timeout(20000)});if(x.ok){vias=(await x.json()).elements.filter(v=>v.geometry);break}}catch{}
 }
 b.disabled=false
 if(!vias){b.textContent='Sem resposta. Tentar de novo';return}
 r.ruas=ruasDe(r.pontos,vias)
 if(r.ruas.length)try{localStorage.setItem(chaveGps,JSON.stringify(corridasGps))}catch{}
 if(document.getElementById('detalheGps').dataset.id!=r.id)return
 telaRuas(r);if(!r.ruas.length)b.textContent='Nenhuma rua com nome encontrada'
}
document.getElementById('telaCheia').onclick=()=>{
 const d=document.getElementById('caixaMapa'),b=document.getElementById('telaCheia'),x=d.classList.toggle('cheia')
 b.textContent=x?'Fechar':'Tela cheia';document.body.style.overflow=x?'hidden':''
 const r=corridasGps.find(x=>x.id==document.getElementById('detalheGps').dataset.id);if(r)desenharGps(r)
}
function gpxDe(r){
 const ini=new Date(r.quando).getTime()
 return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rumo à Meta" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Corrida '+new Date(r.quando).toLocaleDateString('pt-BR')+'</name><type>running</type><trkseg>'+
  r.pontos.map(p=>'<trkpt lat="'+p[0]+'" lon="'+p[1]+'"><time>'+new Date(ini+p[2]*1000).toISOString()+'</time></trkpt>').join('')+'</trkseg></trk></gpx>'
}
document.getElementById('gpxGps').onclick=()=>{
 const r=corridasGps.find(x=>x.id==document.getElementById('detalheGps').dataset.id);if(!r)return
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([gpxDe(r)],{type:'application/gpx+xml'}))
 a.download='corrida-'+r.quando.slice(0,10)+'.gpx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
document.getElementById('apagarGps').onclick=()=>{
 const id=Number(document.getElementById('detalheGps').dataset.id),b=document.getElementById('apagarGps')
 if(b.dataset.confirma!=='1'){b.dataset.confirma='1';b.textContent='Toque de novo para apagar';setTimeout(()=>{b.dataset.confirma='';b.textContent='Apagar corrida'},4000);return}
 corridasGps=corridasGps.filter(x=>x.id!==id)
 try{localStorage.setItem(chaveGps,JSON.stringify(corridasGps))}catch{}
 b.dataset.confirma='';b.textContent='Apagar corrida'
 document.getElementById('detalheGps').hidden=true;listarGps()
}
if(!gpsPossivel()){const o=document.getElementById('opcaoGps');if(o)o.innerHTML='GPS indisponível aqui. Abra o site do Rumo à Meta no navegador do celular para marcar o percurso.'}
// Recupera a corrida se o navegador fechou no meio
try{
 const r=JSON.parse(localStorage.getItem(chaveRascunho))
 if(r&&r.m>=20&&!corridasGps.some(x=>x.id===r.id)){corridasGps.unshift(r);localStorage.setItem(chaveGps,JSON.stringify(corridasGps));setTimeout(()=>{document.getElementById('aviso').textContent='Recuperei a corrida interrompida: '+kmTxt(r.m)+' km. Veja em Minhas corridas com GPS.'})}
 localStorage.removeItem(chaveRascunho)
}catch{}
listarGps()
