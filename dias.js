// Dias escolhidos pelo corredor para cada treino. A prova (31/12) é fixa.
// Os registros continuam ligados ao treino (plano[i][0]); só a data exibida muda.
const chaveDias='rumo-dias-v1'
let dias={}
try{dias=JSON.parse(localStorage.getItem(chaveDias))||{}}catch{}
const dataDe=i=>dias[i]||plano[i][0]
const semana=d=>['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][new Date(2026,11,d).getDay()]
function problemasDias(lista){
 const avisos=[]
 for(let i=1;i<lista.length;i++){
  if(lista[i]<=lista[i-1])return{erro:'Mantenha a ordem dos treinos: "'+plano[i][1]+'" precisa vir depois de "'+plano[i-1][1]+'".'}
  const corre=k=>plano[k][2]>0||plano[k][2]===null
  if(lista[i]-lista[i-1]===1&&corre(i)&&corre(i-1))avisos.push(plano[i-1][1]+' e '+plano[i][1]+' ficaram em dias seguidos')
 }
 return{avisos}
}
function montarDias(){
 const caixa=document.getElementById('listaDias')
 caixa.replaceChildren()
 plano.forEach((p,i)=>{
  const linha=document.createElement('label')
  linha.className='linhaDia'
  linha.append(p[1])
  const s=document.createElement('select')
  s.dataset.i=i
  const opcoes=p[2]===null?[31]:Array.from({length:16},(_,k)=>15+k)
  for(const d of opcoes){const o=document.createElement('option');o.value=d;o.textContent=semana(d)+' '+d+'/12';s.append(o)}
  s.value=dataDe(i);s.disabled=p[2]===null
  linha.append(s);caixa.append(linha)
 })
}
document.getElementById('salvarDias').onclick=()=>{
 const sel=[...document.querySelectorAll('#listaDias select')],lista=sel.map(s=>Number(s.value))
 const r=problemasDias(lista),aviso=document.getElementById('avisoDias')
 if(r.erro){aviso.textContent=r.erro;return}
 dias={};lista.forEach((d,i)=>{if(d!==plano[i][0])dias[i]=d})
 try{localStorage.setItem(chaveDias,JSON.stringify(dias))}catch{}
 aviso.textContent='Dias salvos neste aparelho.'+(r.avisos.length?' Atenção: '+r.avisos.join('; ')+'. Deixe um dia de descanso entre corridas quando puder.':'')
 const atual=[...document.querySelectorAll('nav button')].findIndex(b=>b.getAttribute('aria-pressed')==='true')
 montarNav();abrir(Math.max(0,atual))
}
document.getElementById('padraoDias').onclick=()=>{
 dias={};try{localStorage.removeItem(chaveDias)}catch{}
 montarDias();document.getElementById('avisoDias').textContent='Voltou ao plano original.'
 const atual=[...document.querySelectorAll('nav button')].findIndex(b=>b.getAttribute('aria-pressed')==='true')
 montarNav();abrir(Math.max(0,atual))
}
