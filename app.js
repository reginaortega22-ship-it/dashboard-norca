document.addEventListener('DOMContentLoaded', () => {
  
  const searchForm = document.getElementById('searchForm');
  const btnGuardar = document.getElementById('btnGuardar');
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');

  const PROSPECTS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vShC__rzUI3BKm_lxAhFC_JdIP512UMDP4goYEpXLW3CxWS1vb1eRS95nkqIP4PUTBLoNH_TSrDOXeH/pub?gid=0&single=true&output=csv';
  const INSTAGRAM_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vShC__rzUI3BKm_lxAhFC_JdlP512UMDP4goYEpXLW3CxWS1vb1eRS95nkqIP4PUTBLoNH_TSrDOXeH/pub?gid=1021013801&single=true&output=csv';
  const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzNnVk397HZPW8-d-w1-UEyCubny2bze3Ka5EFqGUQ8XpjT-IsNowq_HXxYtwcYuV804w/exec';

  // --- UI Utils ---
  function showToast(msg) {
    toastMessage.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  function getStatusBadge(status) {
    const s = (status || '').toLowerCase().trim();
    if (s === 'enviado' || s === 'completado') {
      return `<span class="badge badge-green">${status}</span>`;
    } else if (s === 'pendiente') {
      return `<span class="badge badge-yellow">${status}</span>`;
    } else {
      return `<span class="badge badge-orange">${status || 'Desconocido'}</span>`;
    }
  }

  // --- 1. Buscador ---
  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nicho = document.getElementById('nicho').value;
    const ciudad = document.getElementById('ciudad').value;
    
    btnGuardar.disabled = true;
    const originalText = btnGuardar.innerHTML;
    btnGuardar.innerHTML = 'Guardando...';

    try {
      // Usamos no-cors porque Google Apps Script suele bloquear preflight requests si no está bien configurado
      await fetch(WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ nicho, ciudad })
      });
      // Aunque con no-cors no podemos leer la respuesta, asumimos éxito si no lanza error de red
      showToast('Guardado — se usará en la próxima búsqueda');
    } catch (error) {
      console.error('Error al guardar selección:', error);
      showToast('Error al guardar selección. Intenta de nuevo.');
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.innerHTML = originalText;
    }
  });

  // --- 2. Cargar Prospectos ---
  async function loadProspects() {
    try {
      const response = await fetch(PROSPECTS_CSV_URL);
      const csvText = await response.text();
      
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: function(h) {
          // Normaliza cabeceras: elimina espacios extra, minúsculas, quita acentos, cambia espacios por guión bajo
          let norm = h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_');
          // Limpiar caracteres extraños al inicio (como BOM)
          norm = norm.replace(/^[^a-z]+/, '');
          return norm;
        },
        complete: function(results) {
          const data = results.data;
          console.log("Primeras 2 filas parseadas (Prospectos):", data.slice(0, 2));
          renderProspects(data);
        }
      });
    } catch (error) {
      console.error('Error fetching prospects:', error);
      document.getElementById('prospectTableBody').innerHTML = 
        `<tr><td colspan="5" class="text-center" style="color: red;">Error al cargar datos</td></tr>`;
    }
  }

  function renderProspects(data) {
    let total = data.length;
    let enviados = 0;
    let pendientes = 0;
    
    const tbody = document.getElementById('prospectTableBody');
    tbody.innerHTML = '';

    if (total === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="color: var(--norca-text-subtle);">No hay prospectos para hoy</td></tr>`;
      document.getElementById('kpiTotal').textContent = '0';
      document.getElementById('kpiEnviados').textContent = '0';
      document.getElementById('kpiPendientes').textContent = '0';
      return;
    }

    data.forEach(row => {
      // Calcular KPIs
      const st = (row.status || '').toLowerCase().trim();
      if (st === 'enviado' || st === 'completado') enviados++;
      else if (st === 'pendiente') pendientes++;

      // Crear fila
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 500;">${row.nombre_negocio || '-'}</td>
        <td>
          <div style="font-size: 0.875rem;">${row.contacto || '-'}</div>
          <div style="color: var(--norca-text-subtle); font-size: 0.75rem;">${row.email || ''}</div>
        </td>
        <td style="color: var(--norca-text-muted);">${row.senal_detectada || '-'}</td>
        <td style="color: var(--norca-text-subtle); font-size: 0.875rem;">${row.fecha_contactado || '-'}</td>
        <td>${getStatusBadge(row.status)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('kpiTotal').textContent = total;
    document.getElementById('kpiEnviados').textContent = enviados;
    document.getElementById('kpiPendientes').textContent = pendientes;
  }

  // --- 3. Cargar Instagram ---
  async function loadInstagramMessages() {
    try {
      const response = await fetch(INSTAGRAM_CSV_URL);
      const csvText = await response.text();
      
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: function(h) {
          let norm = h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '_');
          norm = norm.replace(/^[^a-z]+/, '');
          return norm;
        },
        complete: function(results) {
          const data = results.data;
          console.log("Primeras 2 filas parseadas (Instagram):", data.slice(0, 2));
          renderInstagramCards(data);
        }
      });
    } catch (error) {
      console.error('Error fetching instagram data:', error);
      document.getElementById('igContainer').innerHTML = 
        `<div style="color: red;">Error al cargar mensajes de Instagram</div>`;
    }
  }

  function renderInstagramCards(data) {
    const container = document.getElementById('igContainer');
    container.innerHTML = '';

    if (data.length === 0) {
      container.innerHTML = `<div style="color: var(--norca-text-subtle);">No hay mensajes pendientes para hoy</div>`;
      return;
    }

    data.forEach((row, index) => {
      const isCompleted = (row.status || '').toLowerCase().trim() === 'enviado';
      
      const card = document.createElement('div');
      card.className = `ig-card ${isCompleted ? 'completed' : ''}`;
      
      // Sanitizar texto para evitar inyecciones al insertarlo
      const pitchText = (row.pitch_a_enviar || 'Sin mensaje generado').replace(/</g, "&lt;").replace(/>/g, "&gt;");

      card.innerHTML = `
        <div class="ig-card-header">
          <div>
            <div class="ig-business">${row.nombre_negocio || 'Negocio sin nombre'}</div>
            <a href="https://instagram.com/${(row.instagram_username || '').replace('@','')}" target="_blank" class="ig-handle" style="text-decoration:none;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
              ${row.instagram_username || '@usuario'}
            </a>
          </div>
          ${getStatusBadge(row.status)}
        </div>
        <div style="font-size: 0.75rem; color: var(--norca-text-subtle);">Señal: ${row.senal_detectada || '-'}</div>
        <div class="ig-pitch" id="pitch-${index}">${pitchText}</div>
        <button class="norca-button-primary" style="width: 100%;" onclick="copyPitch('pitch-${index}')" ${isCompleted ? 'disabled' : ''}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle; margin-right:4px;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          ${isCompleted ? 'Ya enviado' : 'Copiar mensaje'}
        </button>
      `;
      container.appendChild(card);
    });
  }

  // Hacer la función copyPitch global para los botones
  window.copyPitch = function(elementId) {
    const textToCopy = document.getElementById(elementId).innerText;
    navigator.clipboard.writeText(textToCopy).then(() => {
      showToast('Mensaje copiado al portapapeles');
    }).catch(err => {
      console.error('Error copiando al portapapeles: ', err);
      showToast('Error al copiar');
    });
  };

  // --- Init ---
  loadProspects();
  loadInstagramMessages();
});
