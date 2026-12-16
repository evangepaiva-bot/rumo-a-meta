const raiz='./'
const nav=document.querySelector('nav'),video=document.querySelector('video')
function montarNav(){
 nav.replaceChildren()
 plano.forEach(([,nome],i)=>{
  const b=document.createElement('button'),dia=dataDe(i)
  b.innerHTML='<small>'+semana(dia)+'</small><b>'+dia+'</b>'
  b.title=nome
  b.onclick=()=>abrir(i)
  nav.append(b)
 })
}
montarNav();montarDias()
function abrir(i){
 const [dia,titulo,n,msg]=plano[i], prova=n===null, minutos=n===0?5:n*3
 exibirMapa(dia);el("aviso").textContent="";const url=raiz+(i+1)+'/out/video'
 video.poster=url+'.cover.jpg'
 video.src=document.querySelector('#mp4').href=url+'.mp4'
 document.querySelector('#leg').href=url+'.srt'
 const anterior=video.querySelector('track')
 if(anterior){URL.revokeObjectURL(anterior.src);anterior.remove()}
 if(typeof legendas!=='undefined'){
  const track=document.createElement('track')
  track.kind='captions'
  track.label='Português'
  track.srclang='pt-BR'
  track.src=URL.createObjectURL(new Blob([legendas[i]],{type:'text/vtt'}))
  video.append(track)
 }
 Array.from(nav.children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 document.querySelector('section').innerHTML='<small>Aula 0'+(i+1)+' / 09　·　'+dataDe(i)+'/12　·　'+(prova?'Tempo livre':(10+minutos)+' min')+'</small><h1>'+titulo+'</h1><p>Esforço leve · Fale frases inteiras sem perder o fôlego.</p>'+
 '<div><b>5 min</b><span><b>Aqueça</b><br>Caminhe devagar e aumente o passo aos poucos.</span></div>'+
 '<div><b>'+(prova?'Variável':minutos+' min')+'</b><span><b>'+(n===0?'Passeio leve':(prova?'Somente se largar':n+' ciclos')+' · 2 min de trote + 1 min andando')+'</b><br>'+(n===0?'Caminhe no plano, com os braços soltos.':prova?'Use somente pausas já ensaiadas. Caminhe nas subidas e encerre antes de se esgotar.':'Passos curtos, ombros soltos. Caminhe mais se precisar.')+'</span></div>'+
 '<div><b>5 min</b><span><b>Desaqueça</b><br>Caminhe cada vez mais devagar e relaxe as mãos.</span></div><aside>'+(prova?'A meta de 1h30 exige média de 6 min/km incluindo as pausas. Se o seu maior treino recente estiver longe de 15 km, prefira a prova menor ou adie. A prova oferece 15 e 7,5 km.':msg)+'</aside>'
}
function indiceInicial(){
 const q=Number(new URLSearchParams(location.search).get('dia')),h=new Date()
 const hoje=q||(h.getFullYear()===2026&&h.getMonth()===11?h.getDate():0)
 const k=plano.findIndex((_,i)=>dataDe(i)>=hoje)
 return k<0?plano.length-1:k
}
abrir(indiceInicial())

