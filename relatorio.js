// Relatório das atividades (GPS e registros manuais) com sugestões automáticas e conservadoras.
// Lê só dados deste aparelho. Nada é enviado.
const META_RITMO=360 // 6:00/km, meta atual (Corrida Vera Cruz)
const dataLocal=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
function atividades(){
 const lista=corridasGps.map(r=>{const d=new Date(r.quando);return{d,dia:dataLocal(d),hora:d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),m:r.m,seg:r.seg,parciais:r.parciais,origem:'GPS'}})
 const comGps=new Set(lista.map(a=>a.dia))
 plano.forEach(([id],i)=>{
  const item=diario[id];if(!item)return
  const d=new Date(2026,11,dataDe(i),12),dia=dataLocal(d)
  if(comGps.has(dia))return // o GPS já conta este dia
  lista.push({d,dia,hora:'—',m:item.km*1000,seg:item.min?item.min*60:0,parciais:[],origem:'Manual'})
 })
 return lista.sort((a,b)=>a.d-b.d)
}
const pace=a=>a.seg&&a.m>=200?a.seg/(a.m/1000):null
const somaKm=l=>l.reduce((s,a)=>s+a.m,0)
function sugestoes(l){
 const s=[]
 if(!l.length)return['Grave uma corrida com GPS ou registre um treino para receber sugestões.']
 const u=l.at(-1),pu=pace(u)
 if(u.parciais.length>=2){
  const dif=u.parciais.at(-1)-u.parciais[0],faixa=Math.max(...u.parciais)-Math.min(...u.parciais)
  if(dif>20)s.push('Na última corrida o último km foi '+dif+' s mais lento que o primeiro. Comece 10 a 15 s/km mais devagar para chegar inteiro ao fim.')
  else if(dif<-10)s.push('Na última corrida você terminou mais rápido do que começou. Ótimo controle de ritmo; mantenha essa largada tranquila.')
  if(faixa>45)s.push('Os km variaram '+faixa+' s entre si. Use o treino guiado e o teste da fala para deixar o esforço mais constante.')
 }
 if(pu){
  const gap=Math.round(pu-META_RITMO)
  if(gap>60)s.push('Seu ritmo recente ('+relogio(pu)+'/km) está '+relogio(gap)+' acima da meta de 6:00/km. Até 31/12 não tente fechar essa diferença: priorize terminar bem e use as pausas de caminhada.')
  else if(gap>15)s.push('Você está a '+gap+' s/km da meta de 6:00/km. Não force: mantenha o esforço de conversa e deixe o ritmo vir.')
  else s.push('Ritmo perto ou dentro da meta de 6:00/km. Cuidado para não acelerar demais no início da prova.')
 }
 const maior=Math.max(...l.map(a=>a.m))
 if(maior<10000)s.push('Seu maior percurso registrado é '+(maior/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' km, bem abaixo dos 15 km. Na prova, planeje caminhadas desde o início ou prefira a distância menor.')
 const hoje=new Date(),ms=864e5,ult7=l.filter(a=>hoje-a.d<7*ms),ant7=l.filter(a=>hoje-a.d>=7*ms&&hoje-a.d<14*ms)
 if(l.length>=2){
  const a=l.at(-2),dias=Math.round((new Date(u.dia)-new Date(a.dia))/ms)
  if(dias===1)s.push('Você correu em dias seguidos. Descanse amanhã ou faça só uma caminhada leve.')
 }
 if(ult7.length>4)s.push('Foram '+ult7.length+' atividades em 7 dias. Na reta final, 3 por semana bastam; descanso também é treino.')
 if(somaKm(ant7)>0&&somaKm(ult7)>somaKm(ant7)*1.3)s.push('O volume dos últimos 7 dias subiu '+Math.round(100*(somaKm(ult7)/somaKm(ant7)-1))+'% em relação à semana anterior. Segure o aumento para evitar lesão.')
 if(hoje>=new Date(2026,11,24)&&hoje<=new Date(2026,11,31)&&somaKm(ult7)>somaKm(ant7)&&somaKm(ant7)>0)s.push('Semana da prova: o volume deve cair, não subir. Faça só ativações curtas.')
 if(!s.length)s.push('Tudo dentro do plano. Siga com treinos leves e chegue descansado em 31/12.')
 return s
}
function desenharRelatorio(){
 const box=document.getElementById('relatorio');if(!box)return
 const l=atividades(),km=somaKm(l)/1000,seg=l.reduce((t,a)=>t+a.seg,0),comT=l.filter(pace)
 const medio=comT.length?comT.reduce((t,a)=>t+a.seg,0)/(comT.reduce((t,a)=>t+a.m,0)/1000):null
 const melhor=comT.filter(a=>a.m>=1000).sort((a,b)=>pace(a)-pace(b))[0]
 const f=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
 box.querySelector('#rNums').innerHTML=[
  ['Atividades',l.length],['Distância total',f(km)+' km'],['Tempo total',seg?relogio(seg):'—'],['Ritmo médio',medio?relogio(medio)+'/km':'—'],
  ['Maior distância',l.length?f(Math.max(...l.map(a=>a.m))/1000)+' km':'—'],['Melhor ritmo (1 km+)',melhor?relogio(pace(melhor))+'/km':'—']
 ].map(([t,v])=>'<div><span>'+t+'</span><b>'+v+'</b></div>').join('')
 const corpo=box.querySelector('tbody');corpo.replaceChildren()
 for(const a of [...l].reverse()){
  const tr=document.createElement('tr')
  for(const v of [a.d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'}),a.hora,f(a.m/1000)+' km',a.seg?relogio(a.seg):'—',pace(a)?relogio(pace(a))+'/km':'—',a.origem]){const td=document.createElement('td');td.textContent=v;tr.append(td)}
  corpo.append(tr)
 }
 box.querySelector('#rVazio').hidden=l.length>0
 const ul=box.querySelector('#rSug');ul.replaceChildren()
 for(const t of sugestoes(l)){const li=document.createElement('li');li.textContent=t;ul.append(li)}
}
document.getElementById('copiarRel').onclick=async()=>{
 const l=atividades(),linhas=['Rumo à Meta · relatório '+new Date().toLocaleDateString('pt-BR'),'']
 for(const a of l)linhas.push(a.d.toLocaleDateString('pt-BR')+' '+a.hora+' · '+(a.m/1000).toFixed(2).replace('.',',')+' km · '+(a.seg?relogio(a.seg):'—')+' · '+(pace(a)?relogio(pace(a))+'/km':'—')+' · '+a.origem)
 linhas.push('','Sugestões:',...sugestoes(l).map(t=>'- '+t))
 const b=document.getElementById('copiarRel')
 try{await navigator.clipboard.writeText(linhas.join('\n'));b.textContent='Copiado!'}catch{b.textContent='Não foi possível copiar'}
 setTimeout(()=>b.textContent='Copiar relatório',2500)
}
desenharRelatorio()
