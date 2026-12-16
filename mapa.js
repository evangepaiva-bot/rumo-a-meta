const el=id=>document.getElementById(id)
const chave='vera-cruz-2026-v1'
let diario={},diaAtivo
try{diario=JSON.parse(localStorage.getItem(chave))||{}}catch{}
el('rota').setAttribute('points',trilha.join(' '))
el('trecho').setAttribute('points',trilha.join(' '))
el('agua').innerHTML=agua.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#0ea5e9" stroke="white" stroke-width="2"><title>Água '+[2.8,5,7.5,10,12.5][i]+' km</title></circle>').join('')
function exibirMapa(d,ref=false){
 diaAtivo=d
 const km=diario[d]?.km||0,min=diario[d]?.min||''
 el('dataTreino').textContent=dataDe(plano.findIndex(a=>a[0]===d))+'/12'
 if(!ref)el('km').value=km||''
 if(!ref)el('minutos').value=min
 const evento=typeof ref==="object"?ref:null;const valor=evento?evento.km:ref?6:km;el("referencia").textContent=ref?"Voltar ao treino de "+dataDe(plano.findIndex(a=>a[0]===d))+"/12":"";el("referencia").onclick=()=>exibirMapa(d,!ref);const linha=el('rota'),len=linha.getTotalLength(),l=len*Math.min(1,valor/15)
 el('trecho').setAttribute('stroke-dasharray',l+' '+(len+1))
 const ponto=linha.getPointAtLength(l)
 el('voce').setAttribute('cx',ponto.x)
 el('voce').setAttribute('cy',ponto.y)
 el('voce').style.display=valor?'':'none'
 el('resultado').textContent=evento?evento.data+' · '+fmt(valor)+' km · '+fmt(valor/15*100)+'% da prova':ref?'Sem registro nesta data':km?fmt(km)+' km · '+fmt(km/15*100)+'% da prova':'Sem registro nesta data'
 el('historico').replaceChildren()
 for(const [dia] of plano){
 const item=diario[dia]
 if(!item)continue
 const b=document.createElement('button')
 b.style.background='linear-gradient(90deg,#9cc3ff '+Math.min(100,item.km/15*100)+'%,#fff 0)'
 const segundos=Math.round(item.min*60/item.km)
 b.textContent=dataDe(plano.findIndex(a=>a[0]===dia))+'/12 · '+fmt(item.km)+' km'+(item.min?' · '+fmt(item.min)+' min · '+Math.floor(segundos/60)+'′'+String(segundos%60).padStart(2,'0')+'″/km':'')
 b.onclick=()=>abrir(plano.findIndex(a=>a[0]===dia))
 el('historico').append(b)
 }
}
function fmt(v){return v.toLocaleString('pt-BR',{maximumFractionDigits:2})}
function salvar(){
 try{localStorage.setItem(chave,JSON.stringify(diario));el('aviso').textContent='Atualizado neste navegador.'}
 catch{el('aviso').textContent='Sem armazenamento local. Os dados serão perdidos ao fechar.'}
 exibirMapa(diaAtivo)
 desenharRitmos()
 window.desenharRelatorio?.()
}
el('registro').onsubmit=e=>{
 e.preventDefault()
 const km=Number(el('km').value.replace(',','.')),min=Number(el('minutos').value.replace(',','.'))
 if(!(km>0&&Number.isFinite(km)&&min>=0&&Number.isFinite(min))){el('aviso').textContent='Informe uma distância positiva e um tempo válido.';return}
 diario[diaAtivo]={km,min}
 salvar()
}
el('apagar').onclick=()=>{delete diario[diaAtivo];salvar()}


const corridas=[].map(([data,km,tempo,elev,titulo])=>{
 const seg=tempo.split(':').reduce((total,v)=>total*60+Number(v),0)
 return {data,km,tempo,elev,seg,titulo}
})
function ritmo(seg,km){
 const t=Math.round(seg/km)
 return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'/km'
}
const nov=corridas.filter(c=>c.data.endsWith('/11'))
const totalKm=nov.reduce((a,c)=>a+c.km,0)
if(el('resumoNov'))el('resumoNov').textContent=fmt(totalKm)+' km em quatro corridas · '+ritmo(nov.reduce((a,c)=>a+c.seg,0),totalKm)+' no conjunto'
for(const c of corridas){
 const b=document.createElement('button')
 b.textContent=c.data+' · '+fmt(c.km)+' km · '+c.tempo+' · '+ritmo(c.seg,c.km)+' · '+c.elev+' m'
 if(c.titulo)b.append(document.createElement('br'),c.titulo)
 b.style.cssText='width:100%;font-size:14px;margin:2px 0;text-align:left'
 b.onclick=()=>{
  exibirMapa(diaAtivo,c)
  el('rota').parentElement.scrollIntoView({block:'start'})
 }
 el('importadas').append(b)
}



function desenharRitmos(){
 const filtro=Number(el('faixa').value)
 const novos=plano.flatMap(([d],i)=>{
  const item=diario[d]
  return item?.min>0?[{data:dataDe(i)+'/12',km:item.km,seg:item.min*60,i}]:[]
 })
 const lista=[...corridas].reverse().concat(novos).filter(({km})=>
  filtro===5?km>=4.5&&km<=5.5:filtro===6?km>=6&&km<=7:filtro===15?km>=15:true)
 const tempos=lista.map(x=>x.seg/x.km)
 const inicio=Math.min(345,...tempos)-5,fim=Math.max(375,...tempos)+5
 const pos=t=>100*(t-inicio)/(fim-inicio)
 el('grafico').replaceChildren()
 el('balanco').textContent=lista.length+' registros · Do mais antigo ao mais recente'
 lista.forEach((c,j)=>{
  const b=document.createElement('button')
  b.style.cssText='display:grid;grid-template-columns:106px 1fr 76px;align-items:center;width:100%;padding:8px 4px;margin:4px 0;font-size:14px'
  const faixa=document.createElement('span')
  faixa.style.cssText='position:relative;height:4px;background:#c3cfe2'
  for(const [t,meta] of [[360,true],[tempos[j],false]]){
   const marca=document.createElement('span')
   marca.style.cssText='position:absolute;left:'+pos(t)+'%;top:50%;transform:translate(-50%,-50%);'+(meta?'height:24px;width:3px;background:#cf501b':'background:#0b1f3a;border-radius:50%;height:12px;width:12px')
   faixa.append(marca)
  }
  b.append(c.data+' · '+fmt(c.km)+' km',faixa,ritmo(c.seg,c.km))
  b.onclick=()=>{
   if(c.i===undefined)exibirMapa(diaAtivo,c)
   else abrir(c.i)
   el('rota').parentElement.scrollIntoView({block:'start'})
  }
  el('grafico').append(b)
 })
}
el('faixa').onchange=desenharRitmos
desenharRitmos()
