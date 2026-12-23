/* Formulario de flotas: tres pasos, fotos y envío.
   Con CONFIG.registro envía todo al registro de Tire Depot; sin él, abre WhatsApp con el resumen. */
function cotizacion({cfg,bandas}){
  const $=i=>document.getElementById(i),form=$('qform'),pasos=[...form.querySelectorAll('.qp')],MAX=8;
  const wa=m=>'https://wa.me/'+cfg.whatsappCotiza+'?text='+encodeURIComponent(m);
  const num=v=>parseInt(String(v).replace(/\D/g,''),10)||0;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let paso=0,fotos=[],geo='',enviando=false,cargando=0;
  const nuevoId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
  let id=nuevoId();

  /* líneas de vehículos */
  const TIPOS=['Camión liviano','Camión pesado','Cabezal','Carreta','Furgón','Plataforma','Cisterna','Volqueta','Autobús','Buseta o microbús','Maquinaria de construcción','Tractor o equipo agrícola','Montacargas','Equipo industrial o portuario','Otro'];
  const DEL_CATALOGO={'Camión':'Camión pesado','Construcción':'Maquinaria de construcción','Bus':'Autobús','Agrícola':'Tractor o equipo agrícola','Montacarga':'Montacargas','Industrial':'Equipo industrial o portuario'};
  let n=0;
  function fila(){
    const k=++n,d=document.createElement('div');d.className='vr';
    d.innerHTML=`<div><label class="l" for="vE${k}">Tipo de transporte</label><select class="fld" id="vE${k}" data-f="equipo"><option value="">Elija uno</option>${TIPOS.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div>
    <div><label class="l" for="vC${k}">¿Cuántos vehículos?</label><input class="fld" id="vC${k}" data-f="cantidad" inputmode="numeric" maxlength="5" placeholder="Ej.: 12"></div>
    <div><label class="l" for="vM${k}">Medida de llanta</label><input class="fld" id="vM${k}" data-f="medida" maxlength="40" placeholder="Ej.: 295/80 R22.5" autocomplete="off"></div>
    <div><label class="l" for="vL${k}">Llantas a reencauchar por vehículo</label><input class="fld" id="vL${k}" data-f="llantas" inputmode="numeric" maxlength="3" placeholder="Ej.: 8" aria-describedby="vH${k}"><p class="hint" id="vH${k}">Cuántas llantas de cada vehículo quiere reencauchar.</p></div>
    <button type="button" class="vx" aria-label="Quitar esta línea">×</button>`;
    $('cRows').append(d);filas();return d;
  }
  const lineas=()=>[...$('cRows').children].map(r=>{const o={};r.querySelectorAll('[data-f]').forEach(i=>o[i.dataset.f]=i.value.trim());o.cantidad=num(o.cantidad);o.llantas=num(o.llantas);return o});
  const totales=()=>lineas().reduce((t,l)=>({v:t.v+l.cantidad,ll:t.ll+l.cantidad*l.llantas}),{v:0,ll:0});
  function filas(){
    const r=[...$('cRows').children];r.forEach(x=>x.querySelector('.vx').hidden=r.length<2);
    $('cAdd').hidden=r.length>=15;
    const t=totales();$('cTot').textContent=t.v?`Total: ${t.v} ${t.v===1?'vehículo':'vehículos'}${t.ll?` y ${t.ll} ${t.ll===1?'llanta':'llantas'} a reencauchar`:''}`:'';
  }
  fila();
  $('cAdd').addEventListener('click',()=>fila().querySelector('select').focus());
  $('cRows').addEventListener('click',e=>{const b=e.target.closest('.vx');if(b){b.parentNode.remove();filas();$('cAdd').focus()}});
  $('cRows').addEventListener('input',filas);
  document.addEventListener('td-equipo',e=>{const r=$('cRows').children;if(r.length===1&&!lineas()[0].cantidad&&!lineas()[0].medida)r[0].querySelector('select').value=DEL_CATALOGO[e.detail]||''});

  /* ubicación */
  const BUSCAR='https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=es'; /* convierte el punto en dirección; vacío = solo guarda el punto */
  const PROV={SJ:'San José',A:'Alajuela',C:'Cartago',H:'Heredia',G:'Guanacaste',P:'Puntarenas',L:'Limón'};
  const puesto={};let pidiendo=false;
  /* llena un campo solo si está vacío o si lo que tiene lo puso este mismo botón */
  function poner(i,v){const el=$(i);if(!v)return true;if(el.value.trim()&&el.value!==puesto[i])return false;el.value=puesto[i]=v;return true}
  async function direccion(lat,lon){
    if(!BUSCAR)return null;
    const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
    try{
      const r=await fetch(`${BUSCAR}&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`,{signal:c.signal});if(!r.ok)return null;
      const a=(await r.json()).address;if(!a)return null;
      const prov=a.country_code==='cr'?PROV[(a['ISO3166-2-lvl4']||'').slice(3)]:a.country_code?'Fuera de Costa Rica':'';
      const canton=a.county||(a.city_district||'').replace(/^Ciudad de /,'');
      const partes=[[a.road,a.house_number].filter(Boolean).join(' '),a.neighbourhood||a.hamlet||a.suburb,a.village||a.town||a.city,canton,prov||a.state].filter((x,i,l)=>x&&l.indexOf(x)===i);
      return partes.length?{prov,canton,texto:partes.join(', ')}:null;
    }catch(e){return null}finally{clearTimeout(t)}
  }
  $('cGeo').addEventListener('click',()=>{
    const di=t=>{$('cGeoS').textContent=t};
    if(pidiendo)return;
    if(!navigator.geolocation)return di('Este navegador no comparte la ubicación. Escriba la dirección.');
    pidiendo=true;di('Buscando su ubicación…');
    navigator.geolocation.getCurrentPosition(async p=>{
      const{latitude:la,longitude:lo}=p.coords;geo=la.toFixed(6)+','+lo.toFixed(6);
      const d=await direccion(la,lo);
      if(d){poner('cProv',d.prov);poner('cCant',d.canton)}
      const ok=poner('cDir',d?d.texto:'Punto en el mapa: '+geo);limpiar();
      di(!ok?'Guardamos el punto en el mapa y dejamos la dirección que usted escribió.':d?'Listo. Revise la dirección y agregue señas si hace falta.':'Guardamos el punto en el mapa. Agregue las señas del lugar.');
      if(d&&ok)$('cGeoS').insertAdjacentHTML('beforeend',' Datos de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>.');
      $('cGeo').textContent='Actualizar ubicación';pidiendo=false;
    },e=>{pidiendo=false;di(e.code===1?'El navegador no tiene permiso para ver su ubicación. Actívelo o escriba la dirección.':'No pudimos obtener la ubicación. Escriba la dirección.')},{enableHighAccuracy:true,timeout:15000});
  });

  /* fotos: se reducen en el teléfono antes de enviarlas */
  async function reducir(f){
    let img,url;
    try{img=await createImageBitmap(f,{imageOrientation:'from-image'})}
    catch(e){url=URL.createObjectURL(f);img=new Image();img.src=url;await img.decode()}
    const pinta=(m,q)=>{const w=img.width,h=img.height,z=Math.min(1,m/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*z));c.height=Math.max(1,Math.round(h*z));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
    const r={foto:pinta(1600,.8),mini:pinta(200,.7)};
    if(url)URL.revokeObjectURL(url);if(img.close)img.close();return r;
  }
  function verFotos(){$('cFts').innerHTML=fotos.map((f,i)=>`<div><img src="${f.mini}" alt="Foto ${i+1}"><button type="button" data-i="${i}" aria-label="Quitar foto ${i+1}">×</button></div>`).join('')}
  $('cFoto').addEventListener('change',async e=>{
    const fs=[...e.target.files];e.target.value='';let mal=0,extra=0;cargando++;
    $('cFotoS').textContent='Preparando las fotos…';
    for(const f of fs){if(fotos.length>=MAX){extra++;continue}try{const r=await reducir(f);if(fotos.length<MAX)fotos.push(r);else extra++;verFotos()}catch(x){mal++}}
    cargando--;
    $('cFotoS').textContent=[fotos.length?`${fotos.length} de ${MAX} fotos.`:'',mal?`${mal} no se ${mal===1?'pudo':'pudieron'} abrir; pruebe con JPG o PNG.`:'',extra?`El máximo es ${MAX}.`:''].filter(Boolean).join(' ');
  });
  $('cFts').addEventListener('click',e=>{const b=e.target.closest('button');if(b){fotos.splice(+b.dataset.i,1);verFotos();$('cFotoS').textContent=fotos.length?`${fotos.length} de ${MAX} fotos.`:''}});

  /* revisión de cada paso */
  function falla(el,msg){$('err').textContent=msg;$('err').hidden=false;el.setAttribute('aria-invalid','true');el.focus();return false}
  function revisar(p){
    limpiar();
    for(const el of pasos[p].querySelectorAll('[required]:not([type=checkbox])'))
      if(!el.value.trim())return falla(el,'Falta: '+form.querySelector(`label[for="${el.id}"]`).textContent.replace(/[¿?]/g,'')+'.');
    if(p===0){
      const d=$('cId').value.replace(/\D/g,''),t=$('cIdT').value,ok={'Jurídica':/^\d{10}$/,'Física':/^\d{9}$/,'DIMEX':/^\d{11,12}$/}[t];
      if(!ok.test(d))return falla($('cId'),{'Jurídica':'La cédula jurídica tiene 10 dígitos.','Física':'La cédula física tiene 9 dígitos, con los ceros.','DIMEX':'El DIMEX tiene 11 o 12 dígitos.'}[t]);
      if($('cTel').value.replace(/\D/g,'').length<8)return falla($('cTel'),'Revise el teléfono: faltan dígitos.');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('cMail').value.trim()))return falla($('cMail'),'Revise el correo.');
    }
    if(p===2)for(const r of $('cRows').children){
      const e=r.querySelector('[data-f=equipo]'),c=r.querySelector('[data-f=cantidad]'),m=r.querySelector('[data-f=medida]');
      if(!e.value)return falla(e,'Elija el tipo de transporte.');
      if(!num(c.value))return falla(c,'Indique cuántos vehículos son.');
      if(!m.value.trim())return falla(m,'Indique la medida de la llanta. Está en el costado; si no la sabe, escriba "no sé".');
    }
    if(p===2&&!$('cOk').checked)return falla($('cOk'),'Marque la autorización para poder enviar sus datos.');
    return true;
  }
  function limpiar(){$('err').hidden=true;form.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'))}
  form.addEventListener('input',limpiar);
  const textoEnviar=()=>cfg.registro?'Enviar mis datos':'Enviar por WhatsApp';
  function ir(p,mover=true){
    paso=p;limpiar();pasos.forEach((x,i)=>x.hidden=i!==p);
    [...$('qs').children].forEach((x,i)=>{x.className=i<p?'ya':'';if(i===p)x.setAttribute('aria-current','step');else x.removeAttribute('aria-current')});
    $('qBack').hidden=!p;$('send').textContent=p===pasos.length-1?textoEnviar():'Continuar';
    if(mover){form.scrollIntoView();pasos[p].querySelector('legend').focus({preventScroll:true})}
  }
  $('qBack').addEventListener('click',()=>ir(paso-1));

  /* datos y envío */
  function datos(){
    const d={};for(const el of form.elements)if(el.name&&el.type!=='checkbox')d[el.name]=el.value.trim();
    const t=totales(),v=lineas();
    return{...d,id,tipoTransporte:[...new Set(v.map(x=>x.equipo))].join(', '),cedula:d.cedula.replace(/\D/g,''),ubicacion:geo,vehiculos:v,totalVehiculos:t.v,totalLlantas:t.ll,bandas:bandas(),acepta:$('cOk').checked};
  }
  function resumen(d){
    return[`Hola, soy ${d.contacto}${d.puesto?' ('+d.puesto+')':''} de ${d.empresa}. Quisiera una propuesta para mi flota.`,
      d.bandas.length&&`${d.bandas.length>1?'Bandas que me interesan':'Banda que me interesa'}: ${d.bandas.join(', ')}`,
      `Cédula ${d.tipoCedula.toLowerCase()}: ${d.cedula}`,`Teléfono: ${d.telefono}`,`Correo: ${d.correo}`,
      `Ubicación: ${d.canton}, ${d.provincia}. ${d.direccion}`,d.ubicacion&&`Mapa: https://maps.google.com/?q=${d.ubicacion}`,d.rutas&&`Rutas: ${d.rutas}`,
      `Tipo de flota: ${d.tipoFlota}`,
      `Vehículos: ${d.totalVehiculos}${d.totalLlantas?`, llantas a reencauchar: ${d.totalLlantas}`:''}`,
      ...d.vehiculos.map(v=>`- ${v.cantidad} ${v.equipo}, ${v.medida}${v.llantas?`, ${v.llantas} a reencauchar por vehículo`:''}`),
      d.comentarios].filter(Boolean).join('\n');
  }
  function listo(d,porWa){
    form.hidden=true;$('qdone').hidden=false;
    $('qdT').textContent=porWa?'Falta un paso: envíe el mensaje':'Recibimos los datos de su flota';
    $('qdP').textContent=porWa?'Abrimos WhatsApp con el resumen de su flota. Presione enviar y adjunte ahí las fotos de sus vehículos y llantas.':`Gracias, ${d.contacto}. Un asesor de Tire Depot revisará la información de ${d.empresa} y le contactará. Si gusta, envíe también el resumen por WhatsApp.`;
    $('qdW').textContent=porWa?'Abrir WhatsApp de nuevo':'Enviar también por WhatsApp';
    $('qdW').href=wa(resumen(d));
    $('qdone').scrollIntoView({block:'center'});$('qdT').focus({preventScroll:true});
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(enviando||!revisar(paso))return;
    if(paso<pasos.length-1)return ir(paso+1);
    for(let p=0;p<paso;p++)if(!revisar(p)){const m=$('err').textContent;ir(p);$('err').textContent=m;$('err').hidden=false;return}
    if(cargando)return falla($('cFoto'),'Espere un momento, las fotos se están preparando.');
    const d=datos();
    if(!cfg.registro){window.open(wa(resumen(d)),'_blank','noopener');return listo(d,true)}
    enviando=true;$('send').disabled=$('qBack').disabled=true;$('send').textContent=fotos.length?'Enviando datos y fotos…':'Enviando…';
    try{
      const r=await fetch(cfg.registro,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...d,fotos})});
      const j=await r.json();if(!j.ok)throw new Error(j.error||'');
      listo(d,false);
    }catch(x){
      $('err').innerHTML=`No pudimos enviar los datos. Sus respuestas siguen aquí: intente de nuevo o <a target="_blank" rel="noopener" href="${esc(wa(resumen(d)))}">envíelas por WhatsApp</a>.`;$('err').hidden=false;
    }finally{enviando=false;$('send').disabled=$('qBack').disabled=false;$('send').textContent=textoEnviar()}
  });
  if(!cfg.registro)$('cFotoB').innerHTML='<p class="l2">Fotos de los vehículos y las llantas</p><p class="hint">Adjúntelas en el chat de WhatsApp después de enviar el resumen. Ayudan mucho la medida en el costado, la banda gastada y el vehículo completo.</p>';
  ir(0,false);
}
