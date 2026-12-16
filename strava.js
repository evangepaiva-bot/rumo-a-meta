// Importa uma atividade exportada do Strava (arquivo GPX) para o registro do treino.
// O arquivo é lido só no aparelho; nada é enviado.
function lerGpx(texto){
 const xml=new DOMParser().parseFromString(texto,'application/xml')
 const pts=[...xml.getElementsByTagName('trkpt')].map(p=>({lat:+p.getAttribute('lat'),lon:+p.getAttribute('lon'),t:p.getElementsByTagName('time')[0]?.textContent}))
 if(pts.length<2)throw new Error('Arquivo sem trajeto')
 const rad=x=>x*Math.PI/180
 let m=0
 for(let k=1;k<pts.length;k++){
  const a=pts[k-1],b=pts[k],dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon)
  const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2
  m+=2*6371000*Math.asin(Math.sqrt(h))
 }
 const ini=pts[0].t&&new Date(pts[0].t),fim=pts.at(-1).t&&new Date(pts.at(-1).t)
 const nome=xml.getElementsByTagName('name')[0]?.textContent||'Atividade'
 return {nome,km:Math.round(m/10)/100,min:ini&&fim?Math.round((fim-ini)/600)/100:null,data:ini||null}
}
document.getElementById('gpx').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 const aviso=document.getElementById('aviso')
 try{
  const a=lerGpx(await f.text())
  let msg=''
  if(a.data&&a.data.getFullYear()===2026&&a.data.getMonth()===11){
   const k=plano.findIndex((_,i)=>dataDe(i)===a.data.getDate())
   if(k>=0)abrir(k);else msg=' Dia '+a.data.getDate()+'/12 não é dia de treino do plano: ficou na data '+dataDe(plano.findIndex(x=>x[0]===diaAtivo))+'/12.'
  }else if(a.data)msg=' A atividade é de '+a.data.toLocaleDateString('pt-BR')+', fora do plano: ficou na data '+dataDe(plano.findIndex(x=>x[0]===diaAtivo))+'/12.'
  document.getElementById('km').value=String(a.km).replace('.',',')
  if(a.min)document.getElementById('minutos').value=String(a.min).replace('.',',')
  aviso.textContent='Strava: '+a.nome+' · '+String(a.km).replace('.',',')+' km'+(a.min?' em '+relogio(a.min*60)+' (tempo total, com paradas)':'')+'. Confira e toque em Salvar treino.'+msg
 }catch(err){aviso.textContent='Não consegui ler este arquivo. Use “Exportar GPX” no Strava.'}
 e.target.value=''
}
