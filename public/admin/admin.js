const API = '/api/admin';

/* ---------------- helpers ---------------- */
async function apiGet(url){ const r = await fetch(url); if(!r.ok) throw new Error('error'); return r.json(); }
async function apiSend(url, method, body){
  const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: body?JSON.stringify(body):undefined });
  const data = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error || 'Error');
  return data;
}
async function apiDelete(url){ return apiSend(url, 'DELETE'); }
async function uploadFile(file){
  const fd = new FormData();
  fd.append('archivo', file);
  const r = await fetch(`${API}/upload`, { method:'POST', body: fd });
  const data = await r.json();
  if(!r.ok) throw new Error(data.error || 'Error al subir imagen');
  return data.url;
}
function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window._t);
  window._t = setTimeout(()=>t.classList.remove('show'), 2500);
}
function esc(s){ return (s||'').toString().replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

let DATA = null; // cache de /api/data completo

async function loadAllData(){
  DATA = await apiGet('/api/data');
  return DATA;
}

/* ---------------- LOGIN ---------------- */
const loginScreen = document.getElementById('loginScreen');
const panel = document.getElementById('panel');

async function checkSession(){
  const s = await apiGet(`${API}/session`);
  if(s.isAdmin){
    loginScreen.classList.add('hidden');
    panel.classList.remove('hidden');
    await loadAllData();
    renderView('congreso');
  } else {
    loginScreen.classList.remove('hidden');
    panel.classList.add('hidden');
  }
}

document.getElementById('loginForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const usuario = document.getElementById('loginUser').value.trim();
  const clave = document.getElementById('loginPass').value;
  const err = document.getElementById('loginError');
  err.textContent = '';
  try{
    await apiSend(`${API}/login`, 'POST', { usuario, clave });
    await checkSession();
  }catch(ex){
    err.textContent = 'Usuario o contraseña incorrectos';
  }
});

document.getElementById('logoutBtn').addEventListener('click', async ()=>{
  await apiSend(`${API}/logout`, 'POST');
  location.reload();
});

document.querySelectorAll('.navlink').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.navlink').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    renderView(btn.dataset.view);
  });
});

/* ---------------- ROUTER ---------------- */
function renderView(view){
  const main = document.getElementById('main');
  if(view==='congreso') return renderCongreso(main);
  if(view==='programa') return renderPrograma(main);
  if(view==='disertantes') return renderFotos(main);
  if(view==='avalan') return renderColeccion(main, 'avalan', 'Avalan', 'Instituciones que avalan el congreso');
  if(view==='sponsors') return renderColeccion(main, 'sponsors', 'Sponsors', 'Auspiciantes comerciales');
  if(view==='contactos') return renderContactos(main);
  if(view==='preguntas') return renderPreguntas(main);
}

/* ---------------- CONGRESO ---------------- */
function renderCongreso(main){
  const c = DATA.congreso;
  main.innerHTML = `
    <div class="view-title">Datos del Congreso</div>
    <div class="view-sub">Esta información aparece en el encabezado de la app.</div>
    <div class="card">
      <h3>Logo del congreso</h3>
      <div class="upload-box">
        <img id="logoPreview" class="upload-preview" src="${c.logo||''}">
        <input type="file" id="logoFile" accept="image/*">
      </div>
    </div>
    <div class="card">
      <h3>Información general</h3>
      <div class="field-row">
        <div class="field"><label>Título</label><input id="f_titulo" value="${esc(c.titulo)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Fechas (texto corto)</label><input id="f_fechas" value="${esc(c.fechas)}"></div>
        <div class="field"><label>Sede (texto corto)</label><input id="f_sede" value="${esc(c.sede)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Dirección completa</label><input id="f_direccion" value="${esc(c.direccion)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Sitio web</label><input id="f_web" value="${esc(c.web)}"></div>
        <div class="field"><label>Email de contacto</label><input id="f_contacto" value="${esc(c.contacto)}"></div>
      </div>
      <div class="btn-row"><button class="btn btn-primary" id="saveCongreso">Guardar cambios</button></div>
    </div>
    <div class="card">
      <h3>Cómo llegar</h3>
      <div class="field-row">
        <div class="field">
          <label>Mapa embebido (opcional) — en Google Maps: "Compartir" → "Insertar un mapa" → pegá acá el link que está dentro de src="..."</label>
          <input id="f_mapaEmbed" value="${esc(c.mapaEmbed)}" placeholder="https://www.google.com/maps/embed?pb=...">
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label>Indicaciones (colectivos, subte, estacionamiento, etc. — una por línea)</label>
          <textarea id="f_comoLlegar" style="min-height:100px;">${esc(c.comoLlegarTexto)}</textarea>
        </div>
      </div>
      <div class="btn-row"><button class="btn btn-primary" id="saveLlegar">Guardar cómo llegar</button></div>
    </div>
  `;

  document.getElementById('logoFile').addEventListener('change', async (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    try{
      const url = await uploadFile(file);
      await apiSend(`${API}/congreso`, 'PUT', { logo: url });
      document.getElementById('logoPreview').src = url;
      await loadAllData();
      toast('Logo actualizado');
    }catch(ex){ toast('Error al subir el logo'); }
  });

  document.getElementById('saveCongreso').addEventListener('click', async ()=>{
    const body = {
      titulo: document.getElementById('f_titulo').value,
      fechas: document.getElementById('f_fechas').value,
      sede: document.getElementById('f_sede').value,
      direccion: document.getElementById('f_direccion').value,
      web: document.getElementById('f_web').value,
      contacto: document.getElementById('f_contacto').value,
    };
    try{
      await apiSend(`${API}/congreso`, 'PUT', body);
      await loadAllData();
      toast('Datos guardados');
    }catch(ex){ toast('Error al guardar'); }
  });

  document.getElementById('saveLlegar').addEventListener('click', async ()=>{
    const body = {
      mapaEmbed: document.getElementById('f_mapaEmbed').value,
      comoLlegarTexto: document.getElementById('f_comoLlegar').value,
    };
    try{
      await apiSend(`${API}/congreso`, 'PUT', body);
      await loadAllData();
      toast('Cómo llegar guardado');
    }catch(ex){ toast('Error al guardar'); }
  });
}

/* ---------------- PROGRAMA ---------------- */
const TIPOS = [
  {v:'magistral', l:'Conferencia Magistral'}, {v:'comercial', l:'Conferencia Comercial'}, {v:'cientifico', l:'Trabajo Científico'},
  {v:'break', l:'Coffee Break / Comida'}, {v:'other', l:'Otro / Institucional'}
];

function programaForm(item){
  const it = item || { id:'', dia:DATA.dias[0].id, bloque:'', hora:'', tipo:'magistral', titulo:'', disertantes:[], extra:'', sala:'' };
  const diasOpts = DATA.dias.map(d=>`<option value="${d.id}" ${it.dia===d.id?'selected':''}>${d.label} (${d.fecha})</option>`).join('');
  const tipoOpts = TIPOS.map(t=>`<option value="${t.v}" ${it.tipo===t.v?'selected':''}>${t.l}</option>`).join('');
  return `
    <div class="card" id="programaForm">
      <h3>${it.id ? 'Editar actividad' : 'Nueva actividad'}</h3>
      <div class="field-row">
        <div class="field"><label>Día</label><select id="p_dia">${diasOpts}</select></div>
        <div class="field"><label>Hora</label><input id="p_hora" placeholder="14:30" value="${esc(it.hora)}"></div>
        <div class="field"><label>Tipo</label><select id="p_tipo">${tipoOpts}</select></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Bloque (agrupa actividades, ej: "Mañana", "Pre-Forum")</label><input id="p_bloque" value="${esc(it.bloque)}"></div>
        <div class="field"><label>Salón</label><input id="p_sala" value="${esc(it.sala)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Título de la actividad</label><input id="p_titulo" value="${esc(it.titulo)}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Disertantes (uno por línea)</label><textarea id="p_disertantes">${esc((it.disertantes||[]).join('\n'))}</textarea></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Coordina / info adicional</label><input id="p_extra" value="${esc(it.extra)}"></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="saveActividad">${it.id ? 'Guardar cambios' : 'Agregar actividad'}</button>
        ${it.id ? '<button class="btn btn-secondary" id="cancelEdit">Cancelar</button>' : ''}
      </div>
    </div>
  `;
}

function renderPrograma(main, editId){
  const editItem = editId ? DATA.programa.find(x=>x.id===editId) : null;

  const grouped = {};
  DATA.dias.forEach(d=> grouped[d.id] = {});
  DATA.programa.forEach(it=>{
    if(!grouped[it.dia]) grouped[it.dia] = {};
    const b = it.bloque || 'Sin bloque';
    grouped[it.dia][b] = grouped[it.dia][b] || [];
    grouped[it.dia][b].push(it);
  });

  let listHtml = '';
  DATA.dias.forEach(d=>{
    listHtml += `<div class="day-heading">${d.label} · ${d.fechaCompleta}</div>`;
    const bloques = grouped[d.id] || {};
    Object.keys(bloques).forEach(bname=>{
      bloques[bname].sort((a,b)=> a.hora.localeCompare(b.hora)).forEach(it=>{
        listHtml += `
          <div class="list-item">
            <div class="info">
              <span class="tag-pill">${it.hora}</span><span class="tag-pill">${bname}</span>
              <div class="title">${esc(it.titulo)}</div>
              <div class="sub">${esc((it.disertantes||[]).join(' · '))||'—'} ${it.sala?(' · &#128205; '+esc(it.sala)):''}</div>
              <div class="sub">&#128274; Código moderador: <b>${it.codigoModerador||'—'}</b>
                <button class="btn btn-small btn-secondary" data-copylink="${it.id}" data-code="${it.codigoModerador}" style="margin-left:6px;">Copiar link para el orador</button>
                <button class="btn btn-small btn-secondary" data-regen="${it.id}">Regenerar código</button>
              </div>
            </div>
            <div class="actions">
              <button class="btn btn-small btn-secondary" data-edit="${it.id}">Editar</button>
              <button class="btn btn-small btn-danger" data-del="${it.id}">Borrar</button>
            </div>
          </div>
        `;
      });
    });
  });

  main.innerHTML = `
    <div class="view-title">Programa</div>
    <div class="view-sub">${DATA.programa.length} actividades cargadas.</div>
    ${programaForm(editItem)}
    ${listHtml}
  `;

  document.getElementById('saveActividad').addEventListener('click', async ()=>{
    const body = {
      dia: document.getElementById('p_dia').value,
      hora: document.getElementById('p_hora').value,
      tipo: document.getElementById('p_tipo').value,
      bloque: document.getElementById('p_bloque').value,
      sala: document.getElementById('p_sala').value,
      titulo: document.getElementById('p_titulo').value,
      extra: document.getElementById('p_extra').value,
      disertantes: document.getElementById('p_disertantes').value.split('\n').map(s=>s.trim()).filter(Boolean),
    };
    try{
      if(editItem){
        await apiSend(`${API}/programa/${editItem.id}`, 'PUT', body);
        toast('Actividad actualizada');
      } else {
        await apiSend(`${API}/programa`, 'POST', body);
        toast('Actividad agregada');
      }
      await loadAllData();
      renderPrograma(main);
    }catch(ex){ toast('Error al guardar la actividad'); }
  });

  const cancelBtn = document.getElementById('cancelEdit');
  if(cancelBtn) cancelBtn.addEventListener('click', ()=> renderPrograma(main));

  main.querySelectorAll('[data-edit]').forEach(b=>{
    b.addEventListener('click', ()=> renderPrograma(main, b.dataset.edit));
  });
  main.querySelectorAll('[data-del]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('¿Borrar esta actividad del programa?')) return;
      await apiDelete(`${API}/programa/${b.dataset.del}`);
      await loadAllData();
      toast('Actividad borrada');
      renderPrograma(main);
    });
  });
  main.querySelectorAll('[data-copylink]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const url = `${location.origin}/moderador.html?actividad=${b.dataset.copylink}&codigo=${b.dataset.code}`;
      try{
        await navigator.clipboard.writeText(url);
        toast('Link copiado — mandaselo al orador o coordinador de mesa');
      }catch(ex){
        prompt('Copiá este link y mandaselo al orador o coordinador de mesa:', url);
      }
    });
  });
  main.querySelectorAll('[data-regen]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('Esto invalida el link anterior. ¿Generar un código nuevo para esta actividad?')) return;
      await apiSend(`${API}/programa/${b.dataset.regen}/regenerar-codigo`, 'POST');
      await loadAllData();
      toast('Código regenerado');
      renderPrograma(main);
    });
  });
}

/* ---------------- DISERTANTES / FOTOS ---------------- */
function renderFotos(main, editId){
  const editItem = editId ? DATA.fotos.find(x=>x.id===editId) : null;
  const it = editItem || { id:'', clave:'', nombre:'', foto:'' };

  let listHtml = DATA.fotos.map(f=>`
    <div class="list-item">
      <img src="${f.foto||''}">
      <div class="info">
        <div class="title">${esc(f.nombre||f.clave)}</div>
        <div class="sub">Se reconoce si el apellido "${esc(f.clave)}" aparece en el nombre del disertante en el programa</div>
      </div>
      <div class="actions">
        <button class="btn btn-small btn-secondary" data-edit="${f.id}">Editar</button>
        <button class="btn btn-small btn-danger" data-del="${f.id}">Borrar</button>
      </div>
    </div>
  `).join('');

  main.innerHTML = `
    <div class="view-title">Disertantes / Fotos</div>
    <div class="view-sub">Subí la foto y una palabra clave (normalmente el apellido) para que la app la reconozca automáticamente dentro de los nombres del programa.</div>
    <div class="card">
      <h3>${it.id ? 'Editar foto' : 'Agregar foto de disertante'}</h3>
      <div class="upload-box" style="margin-bottom:14px;">
        <img id="fotoPreview" class="upload-preview" src="${it.foto||''}">
        <input type="file" id="fotoFile" accept="image/*">
      </div>
      <div class="field-row">
        <div class="field"><label>Nombre completo (referencia)</label><input id="d_nombre" value="${esc(it.nombre)}" placeholder="Dr. Juan Pérez"></div>
        <div class="field"><label>Palabra clave (apellido, en minúscula)</label><input id="d_clave" value="${esc(it.clave)}" placeholder="perez"></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="saveFoto">${it.id ? 'Guardar cambios' : 'Agregar'}</button>
        ${it.id ? '<button class="btn btn-secondary" id="cancelEdit">Cancelar</button>' : ''}
      </div>
    </div>
    ${listHtml}
  `;

  let pendingUrl = it.foto || '';
  document.getElementById('fotoFile').addEventListener('change', async (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    try{
      pendingUrl = await uploadFile(file);
      document.getElementById('fotoPreview').src = pendingUrl;
      toast('Foto subida — ahora completá los datos y guardá');
    }catch(ex){ toast('Error al subir la foto'); }
  });

  document.getElementById('saveFoto').addEventListener('click', async ()=>{
    const body = {
      nombre: document.getElementById('d_nombre').value,
      clave: document.getElementById('d_clave').value.toLowerCase().trim(),
      foto: pendingUrl,
    };
    if(!body.foto) return toast('Subí una foto primero');
    if(!body.clave) return toast('Falta la palabra clave');
    try{
      if(it.id){
        await apiSend(`${API}/fotos/${it.id}`, 'PUT', body);
      } else {
        await apiSend(`${API}/fotos`, 'POST', body);
      }
      await loadAllData();
      toast('Guardado');
      renderFotos(main);
    }catch(ex){ toast('Error al guardar'); }
  });

  const cancelBtn = document.getElementById('cancelEdit');
  if(cancelBtn) cancelBtn.addEventListener('click', ()=> renderFotos(main));

  main.querySelectorAll('[data-edit]').forEach(b=> b.addEventListener('click', ()=> renderFotos(main, b.dataset.edit)));
  main.querySelectorAll('[data-del]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('¿Borrar esta foto?')) return;
      await apiDelete(`${API}/fotos/${b.dataset.del}`);
      await loadAllData();
      toast('Borrado');
      renderFotos(main);
    });
  });
}

/* ---------------- AVALAN / SPONSORS (genérico logo+nombre) ---------------- */
function renderColeccion(main, key, titulo, subtitulo, editId){
  const list = DATA[key] || [];
  const editItem = editId ? list.find(x=>x.id===editId) : null;
  const it = editItem || { id:'', nombre:'', logo:'' };

  let listHtml = list.map(x=>`
    <div class="list-item">
      <img src="${x.logo||''}">
      <div class="info"><div class="title">${esc(x.nombre)}</div></div>
      <div class="actions">
        <button class="btn btn-small btn-secondary" data-edit="${x.id}">Editar</button>
        <button class="btn btn-small btn-danger" data-del="${x.id}">Borrar</button>
      </div>
    </div>
  `).join('');

  main.innerHTML = `
    <div class="view-title">${titulo}</div>
    <div class="view-sub">${subtitulo}</div>
    <div class="card">
      <h3>${it.id ? 'Editar' : 'Agregar nuevo'}</h3>
      <div class="upload-box" style="margin-bottom:14px;">
        <img id="logoPrev2" class="upload-preview" src="${it.logo||''}">
        <input type="file" id="logoFile2" accept="image/*">
      </div>
      <div class="field-row">
        <div class="field"><label>Nombre</label><input id="c_nombre" value="${esc(it.nombre)}"></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="saveItem">${it.id ? 'Guardar cambios' : 'Agregar'}</button>
        ${it.id ? '<button class="btn btn-secondary" id="cancelEdit">Cancelar</button>' : ''}
      </div>
    </div>
    ${listHtml}
  `;

  let pendingUrl = it.logo || '';
  document.getElementById('logoFile2').addEventListener('change', async (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    try{
      pendingUrl = await uploadFile(file);
      document.getElementById('logoPrev2').src = pendingUrl;
      toast('Logo subido — ahora guardá');
    }catch(ex){ toast('Error al subir el logo'); }
  });

  document.getElementById('saveItem').addEventListener('click', async ()=>{
    const body = { nombre: document.getElementById('c_nombre').value, logo: pendingUrl };
    if(!body.nombre) return toast('Falta el nombre');
    if(!body.logo) return toast('Subí un logo primero');
    try{
      if(it.id){
        await apiSend(`${API}/${key}/${it.id}`, 'PUT', body);
      } else {
        await apiSend(`${API}/${key}`, 'POST', body);
      }
      await loadAllData();
      toast('Guardado');
      renderColeccion(main, key, titulo, subtitulo);
    }catch(ex){ toast('Error al guardar'); }
  });

  const cancelBtn = document.getElementById('cancelEdit');
  if(cancelBtn) cancelBtn.addEventListener('click', ()=> renderColeccion(main, key, titulo, subtitulo));

  main.querySelectorAll('[data-edit]').forEach(b=> b.addEventListener('click', ()=> renderColeccion(main, key, titulo, subtitulo, b.dataset.edit)));
  main.querySelectorAll('[data-del]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('¿Borrar este elemento?')) return;
      await apiDelete(`${API}/${key}/${b.dataset.del}`);
      await loadAllData();
      toast('Borrado');
      renderColeccion(main, key, titulo, subtitulo);
    });
  });
}

/* ---------------- CONTACTOS ---------------- */
const TIPOS_CONTACTO = [
  {v:'email', l:'Email'}, {v:'telefono', l:'Teléfono'}, {v:'whatsapp', l:'WhatsApp'},
  {v:'web', l:'Sitio web'}, {v:'instagram', l:'Instagram'}, {v:'otro', l:'Otro / link'}
];
function renderContactos(main, editId){
  const list = DATA.contactos || [];
  const editItem = editId ? list.find(x=>x.id===editId) : null;
  const it = editItem || { id:'', tipo:'email', label:'', valor:'' };
  const tipoOpts = TIPOS_CONTACTO.map(t=>`<option value="${t.v}" ${it.tipo===t.v?'selected':''}>${t.l}</option>`).join('');

  let listHtml = list.map(x=>`
    <div class="list-item">
      <div class="info">
        <span class="tag-pill">${TIPOS_CONTACTO.find(t=>t.v===x.tipo)?.l || x.tipo}</span>
        <div class="title">${esc(x.label)}</div>
        <div class="sub">${esc(x.valor)}</div>
      </div>
      <div class="actions">
        <button class="btn btn-small btn-secondary" data-edit="${x.id}">Editar</button>
        <button class="btn btn-small btn-danger" data-del="${x.id}">Borrar</button>
      </div>
    </div>
  `).join('');

  main.innerHTML = `
    <div class="view-title">Contacto</div>
    <div class="view-sub">Estos datos aparecen en la sección "Contacto" de la app (email, teléfono, WhatsApp, redes, etc.)</div>
    <div class="card">
      <h3>${it.id ? 'Editar' : 'Agregar nuevo'}</h3>
      <div class="field-row">
        <div class="field"><label>Tipo</label><select id="ct_tipo">${tipoOpts}</select></div>
        <div class="field"><label>Etiqueta (lo que se ve)</label><input id="ct_label" value="${esc(it.label)}" placeholder="Ej: Consultas generales"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Valor (email, número con código de país, URL, etc.)</label><input id="ct_valor" value="${esc(it.valor)}" placeholder="info@congreso.com / +5491122334455 / https://..."></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="saveContacto">${it.id ? 'Guardar cambios' : 'Agregar'}</button>
        ${it.id ? '<button class="btn btn-secondary" id="cancelEdit">Cancelar</button>' : ''}
      </div>
    </div>
    ${listHtml}
  `;

  document.getElementById('saveContacto').addEventListener('click', async ()=>{
    const body = {
      tipo: document.getElementById('ct_tipo').value,
      label: document.getElementById('ct_label').value,
      valor: document.getElementById('ct_valor').value,
    };
    if(!body.label || !body.valor) return toast('Completá etiqueta y valor');
    try{
      if(it.id){ await apiSend(`${API}/contactos/${it.id}`, 'PUT', body); }
      else { await apiSend(`${API}/contactos`, 'POST', body); }
      await loadAllData();
      toast('Guardado');
      renderContactos(main);
    }catch(ex){ toast('Error al guardar'); }
  });
  const cancelBtn = document.getElementById('cancelEdit');
  if(cancelBtn) cancelBtn.addEventListener('click', ()=> renderContactos(main));
  main.querySelectorAll('[data-edit]').forEach(b=> b.addEventListener('click', ()=> renderContactos(main, b.dataset.edit)));
  main.querySelectorAll('[data-del]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('¿Borrar este contacto?')) return;
      await apiDelete(`${API}/contactos/${b.dataset.del}`);
      await loadAllData();
      toast('Borrado');
      renderContactos(main);
    });
  });
}

/* ---------------- PREGUNTAS AL ORADOR (vista admin, solo lectura/borrado) ---------------- */
async function renderPreguntas(main){
  main.innerHTML = `<div class="view-title">Preguntas al orador</div><div class="view-sub">Cargando...</div>`;
  let preguntas = [];
  try{
    preguntas = await apiGet(`${API}/preguntas`);
  }catch(ex){}

  if(!preguntas.length){
    main.innerHTML = `
      <div class="view-title">Preguntas al orador</div>
      <div class="view-sub">Acá ves TODAS las preguntas de todas las actividades (solo vos, como organizador). Cada orador ve únicamente las suyas a través de su link privado (lo generás desde "Programa").</div>
      <div class="card">Todavía no hay preguntas enviadas.</div>
    `;
    return;
  }

  const rows = preguntas.map(p=>`
    <div class="list-item">
      <div class="info">
        <span class="tag-pill">${p.leida ? 'Leída' : 'Nueva'}</span>
        <div class="title">${esc(p.texto)}</div>
        <div class="sub">Para: ${esc(p.actividadTitulo)} ${p.nombre ? '· De: '+esc(p.nombre) : '· Anónima'} · ${new Date(p.fecha).toLocaleString('es-AR')}</div>
      </div>
      <div class="actions">
        <button class="btn btn-small btn-danger" data-delp="${p.id}">Borrar</button>
      </div>
    </div>
  `).join('');

  main.innerHTML = `
    <div class="view-title">Preguntas al orador</div>
    <div class="view-sub">${preguntas.length} pregunta${preguntas.length!==1?'s':''} en total, de todas las actividades.</div>
    ${rows}
  `;
  main.querySelectorAll('[data-delp]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      if(!confirm('¿Borrar esta pregunta?')) return;
      await apiDelete(`${API}/preguntas/${b.dataset.delp}`);
      toast('Borrada');
      renderPreguntas(main);
    });
  });
}

/* ---------------- init ---------------- */
checkSession();
