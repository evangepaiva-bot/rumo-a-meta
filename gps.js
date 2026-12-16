// GPS da corrida: distância, ritmo médio e atual, parciais por km e trajetória no mapa.
// Tudo fica só neste aparelho (localStorage). Nada é enviado; o mapa de ruas só baixa as imagens das ruas.
const chaveGps='rumo-gps-v1'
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
function gpsIniciar(){
 if(!gpsPossivel())return false
 gps={pontos:[],m:0,ultimo:null,pausado:false,seg:0,inicio:Date.now(),tempoParado:0,pausaDesde:null,parciais:[],status:'Procurando sinal de GPS…'}
 gps.id=navigator.geolocation.watchPosition(gpsPonto,e=>{if(gps){gps.status=e.code===1?'GPS bloqueado: permita a localização para este site.':'Sem sinal de GPS. Fique em local aberto.';gpsTela()}},{enableHighAccuracy:true,maximumAge:0,timeout:30000})
 gpsTela();return true
}
function gpsPonto(p){
 if(!gps||gps.pausado)return
 const {latitude:lat,longitude:lon,accuracy:acc}=p.coords,pt={lat:+lat.toFixed(6),lon:+lon.toFixed(6),t:p.timestamp,s:gps.seg}
 gps.status='GPS ok · precisão '+Math.round(acc)+' m'
 if(acc>35){gps.status='GPS fraco (±'+Math.round(acc)+' m), aguardando…';return gpsTela()}
 const u=gps.ultimo
 if(u&&u.s===pt.s){
  const d=distancia(u,pt),dt=(pt.t-u.t)/1000
  if(d<4)return gpsTela()
  if(dt>0&&d/dt>9)return gpsTela() // salto irreal (mais de 32 km/h)
  gps.m+=d
  const ativo=gpsTempoAtivo()
  while(gps.m>=(gps.parciais.length+1)*1000){
   const antes=gps.parciais.reduce((a,b)=>a+b,0)
   gps.parciais.push(Math.round(ativo-antes))
   falarSeLivre('Quilômetro '+gps.parciais.length+'. Ritmo '+relogioFala(ativo/(gps.m/1000)))
  }
 }
 gps.pontos.push(pt);gps.ultimo=pt;gpsTela()
}
function relogioFala(s){s=Math.round(s);return Math.floor(s/60)+' minutos e '+(s%60)+' segundos por quilômetro'}
function falarSeLivre(t){try{if(!speechSynthesis.speaking){const u=new SpeechSynthesisUtterance(t);u.lang='pt-BR';speechSynthesis.speak(u)}}catch{}}
function gpsTempoAtivo(){return gps?((gps.pausaDesde??Date.now())-gps.inicio-gps.tempoParado)/1000:0}
function gpsRitmoAtual(){
 const p=gps.pontos,u=p.at(-1);if(!u)return'--:--'
 let k=p.length-1,m=0
 while(k>0&&u.t-p[k-1].t<=60000&&p[k-1].s===u.s){m+=distancia(p[k-1],p[k]);k--}
 return ritmoTxt((u.t-p[k].t)/1000,m)
}
function gpsPausar(sim){
 if(!gps)return
 gps.pausado=sim
 if(sim)gps.pausaDesde=Date.now()
 else{gps.tempoParado+=Date.now()-gps.pausaDesde;gps.pausaDesde=null;gps.seg++;gps.ultimo=null}
}
function gpsTela(){
 const e=document.getElementById('mGps');if(!e)return
 if(!gps){e.hidden=true;return}
 e.hidden=false
 const t=gpsTempoAtivo()
 e.querySelector('#gKm').textContent=kmTxt(gps.m)
 e.querySelector('#gRitmo').textContent=ritmoTxt(t,gps.m)
 e.querySelector('#gAtual').textContent=gpsRitmoAtual()
 e.querySelector('#gStatus').textContent=gps.status
}
setInterval(()=>{if(gps)gpsTela()},1000)
function gpsParar(diaTreino){
 if(!gps)return null
 navigator.geolocation.clearWatch(gps.id)
 const g=gps;gps=null;gpsTela()
 if(g.pontos.length<2||g.m<20)return null
 const reg={id:Date.now(),quando:new Date(g.inicio).toISOString(),dia:diaTreino,m:Math.round(g.m),seg:Math.round(((g.pausaDesde??Date.now())-g.inicio-g.tempoParado)/1000),parciais:g.parciais,pontos:g.pontos.map(p=>[p.lat,p.lon,Math.round((p.t-g.inicio)/1000),p.s])}
 corridasGps.unshift(reg)
 try{localStorage.setItem(chaveGps,JSON.stringify(corridasGps))}catch{reg.semSalvar=true}
 listarGps();mostrarGps(reg.id)
 return reg
}

// Lista e mapa das corridas com GPS
let mapaL=null,camada=null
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
 document.getElementById('resumoGps').textContent=d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+' · '+kmTxt(r.m)+' km em '+relogio(r.seg)+' · ritmo médio '+ritmoTxt(r.seg,r.m)+'/km'
 document.getElementById('parciaisGps').innerHTML=r.parciais.map((s,k)=>'<span><b>km '+(k+1)+'</b> '+relogio(s)+'</span>').join('')||'<span>Menos de 1 km: sem parciais.</span>'
 desenharGps(r)
}
function desenharGps(r){
 const pts=r.pontos.map(p=>[p[0],p[1]]),div=document.getElementById('mapaGps')
 if(window.L){
  if(!mapaL){mapaL=L.map(div,{zoomControl:true,attributionControl:true});L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(mapaL)}
  camada?.remove();camada=L.layerGroup().addTo(mapaL)
  const segs={};r.pontos.forEach(p=>(segs[p[3]]??=[]).push([p[0],p[1]]))
  Object.values(segs).forEach(s=>L.polyline(s,{color:'#0a2a5e',weight:5,opacity:.9}).addTo(camada))
  L.circleMarker(pts[0],{radius:8,color:'#fff',weight:3,fillColor:'#16a34a',fillOpacity:1}).bindTooltip('Largada').addTo(camada)
  L.circleMarker(pts.at(-1),{radius:8,color:'#fff',weight:3,fillColor:'#eb622b',fillOpacity:1}).bindTooltip('Chegada').addTo(camada)
  setTimeout(()=>{mapaL.invalidateSize();mapaL.fitBounds(L.latLngBounds(pts),{padding:[24,24]})},50)
 }else{
  // Sem internet para o mapa de ruas: desenho simples da trajetória
  const la=pts.map(p=>p[0]),lo=pts.map(p=>p[1]),mi=[Math.min(...la),Math.min(...lo)],ma=[Math.max(...la),Math.max(...lo)]
  const k=Math.cos(rad((mi[0]+ma[0])/2)),w=(ma[1]-mi[1])*k||1e-6,h=(ma[0]-mi[0])||1e-6,esc=300/Math.max(w,h)
  const xy=pts.map(([a,b])=>((b-mi[1])*k*esc+10).toFixed(1)+','+((ma[0]-a)*esc+10).toFixed(1))
  div.innerHTML='<svg viewBox="0 0 '+(w*esc+20)+' '+(h*esc+20)+'" style="width:100%;height:100%;background:#e8eef8"><polyline points="'+xy.join(' ')+'" fill="none" stroke="#0a2a5e" stroke-width="4" stroke-linejoin="round"/></svg>'
 }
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
listarGps()
