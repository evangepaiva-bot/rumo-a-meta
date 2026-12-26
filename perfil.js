// Perfil do corredor e contato de emergência. Tudo fica só neste aparelho; nada é enviado sozinho.
const chavePerfil='rumo-perfil-v1'
const perfil={nome:'',peso:0,contato:'',emNome:'',emTel:'',foto:''}
try{Object.assign(perfil,JSON.parse(localStorage.getItem(chavePerfil))||{})}catch{}
const so=t=>String(t).replace(/\D/g,'')
// Número brasileiro com DDD ganha o 55; número que já começa com + fica como está
const telDe=t=>{const d=so(t);return/^\s*\+/.test(t)?d:d.length===10||d.length===11?'55'+d:d}
const telOk=t=>/^\d{10,15}$/.test(telDe(t))
// Gasto aproximado da corrida: cerca de 1 kcal por kg a cada km
const kcal=m=>perfil.peso?Math.round(perfil.peso*m/1000):0
function salvarPerfil(){try{localStorage.setItem(chavePerfil,JSON.stringify(perfil));telaPerfil();return true}catch{telaPerfil();return false}}
function telaPerfil(){
 document.getElementById('ola').textContent=perfil.nome?'Olá, '+perfil.nome.split(' ')[0]+'!':'Bora correr!'
 for(const id of ['avatar','fotoGrande']){
  const e=document.getElementById(id);e.style.backgroundImage=perfil.foto?'url('+perfil.foto+')':''
  e.textContent=perfil.foto?'':(perfil.nome.trim()[0]||'+').toUpperCase()
 }
 document.getElementById('tirarFoto').hidden=!perfil.foto
 document.getElementById('mSos').hidden=!telOk(perfil.emTel)
}
const avisoPerfil=t=>document.getElementById('avisoPerfil').textContent=t
for(const [id,chave] of [['pNome','nome'],['pPeso','peso'],['pContato','contato'],['pEmNome','emNome'],['pEmTel','emTel']]){
 const e=document.getElementById(id);e.value=perfil[chave]||''
 e.onchange=()=>{
  const v=e.value.trim()
  if(chave==='peso'){
   const n=Number(v.replace(',','.'))
   if(v&&!(n>=25&&n<=300))return avisoPerfil('Peso em kg, entre 25 e 300. Não salvei esse valor.')
   perfil.peso=v?n:0
  }else if((chave==='contato'||chave==='emTel')&&v&&!telOk(v))return avisoPerfil('Telefone com DDD, por exemplo 21 99999-0000. Não salvei esse número.')
  else perfil[chave]=v
  avisoPerfil(salvarPerfil()?'Salvo neste celular.':'Não foi possível salvar neste celular.')
 }
}
document.getElementById('pFoto').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{
  // corta no centro e reduz, para caber no aparelho
  const im=await createImageBitmap(f),l=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=320
  c.getContext('2d').drawImage(im,(im.width-l)/2,(im.height-l)/2,l,l,0,0,320,320)
  const antes=perfil.foto;perfil.foto=c.toDataURL('image/jpeg',.82)
  if(salvarPerfil())avisoPerfil('Foto salva neste celular.');else{perfil.foto=antes;telaPerfil();avisoPerfil('Sem espaço para salvar a foto.')}
 }catch{avisoPerfil('Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.')}
}
document.getElementById('tirarFoto').onclick=()=>{perfil.foto='';salvarPerfil();avisoPerfil('Foto removida.')}
document.getElementById('avatar').onclick=()=>{const d=document.getElementById('perfil');d.open=true;d.scrollIntoView({block:'start',behavior:'smooth'})}

// Emergência: prepara a ligação ou a mensagem com a localização; quem envia é a pessoa, com um toque
function sosLinks(pos){
 const n=telDe(perfil.emTel),onde=pos?' Minha localização: https://maps.google.com/?q='+pos.lat.toFixed(5)+','+pos.lon.toFixed(5):''
 const t=encodeURIComponent('Preciso de ajuda. Estou correndo'+(perfil.nome?' ('+perfil.nome+')':'')+'.'+onde)
 document.getElementById('sosLigar').href='tel:+'+n
 document.getElementById('sosZap').href='https://wa.me/'+n+'?text='+t
 document.getElementById('sosSms').href='sms:+'+n+'?&body='+t
 document.getElementById('sosOnde').textContent=pos?'A mensagem já leva sua localização. Você confirma o envio.':'Buscando sua localização…'
}
document.getElementById('mSos').onclick=()=>{
 document.getElementById('sosLigar').textContent='Ligar para '+(perfil.emNome||'o contato')
 document.getElementById('sos').hidden=false
 sosLinks(gps?.fixo)
 navigator.geolocation?.getCurrentPosition(p=>sosLinks({lat:p.coords.latitude,lon:p.coords.longitude}),()=>{if(!gps?.fixo)document.getElementById('sosOnde').textContent='Sem localização agora. A mensagem vai sem ela.'},{enableHighAccuracy:true,maximumAge:15000,timeout:10000})
}
document.getElementById('sosFechar').onclick=()=>{document.getElementById('sos').hidden=true}
telaPerfil()
if(document.getElementById('detalheGps').dataset.id)mostrarGps(Number(document.getElementById('detalheGps').dataset.id))
