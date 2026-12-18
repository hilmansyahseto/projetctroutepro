/* ============================================================
   TOGGLE FIELDS
============================================================ */
document.getElementById('pakaiTol').addEventListener('change', function() { const f = document.getElementById('tolFields'); f.style.opacity = this.checked ? '1' : '.4'; f.style.pointerEvents = this.checked ? 'auto' : 'none'; if (this.checked) updateTolChunkInfo(); });
document.getElementById('pakaiFirst').addEventListener('change', function() { const f = document.getElementById('firstFields'); f.style.opacity = this.checked ? '1' : '.4'; f.style.pointerEvents = this.checked ? 'auto' : 'none'; });
document.getElementById('pakaiReqJam').addEventListener('change', function() { const f = document.getElementById('reqJamFields'); f.style.opacity = this.checked ? '1' : '.4'; f.style.pointerEvents = this.checked ? 'auto' : 'none'; if (this.checked) bangunTabelReqJam(); });

/* ============================================================
   AUTOCOMPLETE FIRST TOKO — DIPERBAIKI (mousedown + z-index tinggi)
============================================================ */
const firstTokoInput = document.getElementById('firstTokoInput');
const firstTokoList = document.getElementById('firstTokoList');
const firstTokoSelectedBadge = document.getElementById('firstTokoSelectedBadge');
let acActiveIndex = -1, acFiltered = [];

function closeAutocomplete() { firstTokoList.classList.remove('open'); acActiveIndex = -1; }
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }

function updateFirstTokoBadge() {
  if (firstTokoTerpilih) {
    firstTokoSelectedBadge.innerHTML = `<div class="ac-selected-badge">✅ Terpilih: ${escapeHtml(firstTokoTerpilih.nama)} (${firstTokoTerpilih.lat.toFixed(4)}, ${firstTokoTerpilih.lon.toFixed(4)})</div>`;
  } else {
    firstTokoSelectedBadge.innerHTML = '';
  }
}

function bukaAutocomplete(query='') {
  const namaK = document.getElementById('colNama').value;
  if (!dataToko.length || !namaK) {
    firstTokoList.innerHTML = '<div class="ac-empty">⚠️ Upload data toko dulu</div>';
    firstTokoList.classList.add('open');
    return;
  }
  const q = query.toLowerCase().trim();
  const latK = document.getElementById('colLat').value, lonK = document.getElementById('colLon').value;
  acFiltered = [];
  dataToko.forEach((row, i) => {
    const nama = String(row[namaK]||'').trim();
    if (!nama) return;
    const lat = parseFloat(row[latK]), lon = parseFloat(row[lonK]);
    if (isNaN(lat)||isNaN(lon)) return;
    if (!q || nama.toLowerCase().includes(q)) acFiltered.push({ idx:i+1, sourceRow:i, nama, lat, lon });
  });
  if (!acFiltered.length) {
    firstTokoList.innerHTML = `<div class="ac-empty">Tidak ada toko cocok dengan "${escapeHtml(query)}"</div>`;
  } else {
    const limited = acFiltered.slice(0, 100);
    firstTokoList.innerHTML = limited.map((t,i) => {
      const hl = q ? escapeHtml(t.nama).replace(new RegExp(`(${escapeRegex(q)})`,'ig'),'<mark style="background:#fde047;padding:0 2px;">$1</mark>') : escapeHtml(t.nama);
      return `<div class="ac-item" data-realidx="${i}">
        <span class="ac-name">${t.idx}. ${hl}</span>
        <span class="ac-coord">${t.lat.toFixed(4)}, ${t.lon.toFixed(4)}</span>
      </div>`;
    }).join('');
  }
  acActiveIndex = -1;
  firstTokoList.classList.add('open');
}

function updateActiveItem(items) {
  items.forEach((el,i) => el.classList.toggle('active', i===acActiveIndex));
  if (items[acActiveIndex]) items[acActiveIndex].scrollIntoView({block:'nearest'});
}

firstTokoInput.addEventListener('input', () => {
  if (firstTokoTerpilih && firstTokoTerpilih.nama !== firstTokoInput.value) {
    firstTokoTerpilih = null;
    updateFirstTokoBadge();
  }
  bukaAutocomplete(firstTokoInput.value);
});
firstTokoInput.addEventListener('focus', () => bukaAutocomplete(firstTokoInput.value));
firstTokoInput.addEventListener('click', () => bukaAutocomplete(firstTokoInput.value));
firstTokoInput.addEventListener('keydown', e => {
  const items = firstTokoList.querySelectorAll('.ac-item');
  if (!items.length) return;
  if (e.key==='ArrowDown') { e.preventDefault(); acActiveIndex = Math.min(acActiveIndex+1, items.length-1); updateActiveItem(items); }
  else if (e.key==='ArrowUp') { e.preventDefault(); acActiveIndex = Math.max(acActiveIndex-1, 0); updateActiveItem(items); }
  else if (e.key==='Enter') {
    e.preventDefault();
    if (acActiveIndex>=0 && items[acActiveIndex]) items[acActiveIndex].dispatchEvent(new Event('mousedown'));
    else if (items.length===1) items[0].dispatchEvent(new Event('mousedown'));
  }
  else if (e.key==='Escape') closeAutocomplete();
});
/* Gunakan mousedown agar tidak bentrok dengan blur input */
firstTokoList.addEventListener('mousedown', e => {
  const item = e.target.closest('.ac-item');
  if (!item) return;
  e.preventDefault();
  e.stopPropagation();
  const realIdx = parseInt(item.dataset.realidx, 10);
  const data = acFiltered[realIdx];
  if (data) {
    firstTokoTerpilih = { nama:data.nama, lat:data.lat, lon:data.lon, sourceRow:data.sourceRow };
    firstTokoInput.value = data.nama;
    firstTokoInput.value = data.nama;
    closeAutocomplete();
    updateFirstTokoBadge();
    showToast(`✅ Toko pertama: ${data.nama}`, 'success');
  }
});
document.addEventListener('click', e => {
  if (!e.target.closest('.ac-wrap')) closeAutocomplete();
});

/* ============================================================
   TABEL REQUEST JAM
============================================================ */
function bangunTabelReqJam() {
  const tbody = document.querySelector('#tabelReqJam tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  if (!dataToko.length) { tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--muted);font-style:italic;padding:12px;">Upload data toko dulu</td></tr>'; updateReqSummary(); return; }
  const namaK = document.getElementById('colNama').value;
  const latK = document.getElementById('colLat').value, lonK = document.getElementById('colLon').value;
  dataToko.forEach((row, i) => {
    const nama = String(row[namaK]||'(tanpa nama)').trim();
    const lat = parseFloat(row[latK]), lon = parseFloat(row[lonK]);
    if (isNaN(lat)||isNaN(lon)) return;
    const tr = document.createElement('tr');
    const jamVal = jamRequestData[i] || '';
    tr.innerHTML = `<td style="text-align:center;color:var(--muted);font-weight:600;">${i+1}</td><td>${escapeHtml(nama)}</td><td><input type="time" class="req-input" data-idx="${i}" value="${jamVal}" style="padding:5px 7px;font-size:12px;"></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('.req-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const idx = parseInt(e.target.dataset.idx, 10);
      if (e.target.value) jamRequestData[idx] = e.target.value; else delete jamRequestData[idx];
      updateReqSummary();
    });
  });
  updateReqSummary();
}
function updateReqSummary() { const jumlah = Object.values(jamRequestData).filter(v => v).length; const el = document.getElementById('reqSummary'); if (el) el.innerHTML = `<b>${jumlah}</b> toko memiliki request jam.`; }
document.getElementById('btnClearReq').addEventListener('click', () => { jamRequestData = {}; bangunTabelReqJam(); showToast('🗑️ Semua request jam dihapus','info'); });
function muatRequestTersimpan() {
  try {
    const raw = localStorage.getItem(REQ_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const namaK = document.getElementById('colNama').value;
      if (namaK && saved.byName) {
        jamRequestData = {};
        dataToko.forEach((row,i) => { const nama = String(row[namaK]||'').trim(); if (nama && saved.byName[nama]) jamRequestData[i] = saved.byName[nama]; });
      }
    }
  } catch(e) {}
}
function simpanRequest() {
  try {
    const namaK = document.getElementById('colNama').value;
    const byName = {};
    if (namaK) dataToko.forEach((row,i) => { if (jamRequestData[i]) { const nama = String(row[namaK]||'').trim(); if (nama) byName[nama] = jamRequestData[i]; } });
    localStorage.setItem(REQ_KEY, JSON.stringify({byName, savedAt:Date.now()}));
  } catch(e) {}
}

/* ============================================================
   OSRM & GH TEST
============================================================ */
(function() {
  const inp = document.getElementById('osrmServer');
  try { inp.value = localStorage.getItem(OSRM_KEY) || ''; } catch(e) {}
  inp.addEventListener('change', () => { try { localStorage.setItem(OSRM_KEY, inp.value.trim()); } catch(e) {} });
  document.getElementById('btnTestOsrm').addEventListener('click', async () => {
    const st = document.getElementById('testOsrmStatus');
    st.innerHTML = '<span style="color:var(--muted);">🔄 Menguji...</span>';
    try {
      const t0 = Date.now();
      await osrmFetch(`${osrmBase()}/route/v1/driving/106.8456,-6.2088;106.8272,-6.1751?overview=false`, 15000);
      st.innerHTML = `<span style="color:var(--success);">✅ Aktif (${Date.now()-t0} ms)</span>`;
    } catch (err) { st.innerHTML = `<span style="color:var(--danger);">❌ ${err.message}</span>`; }
  });
})();
document.getElementById('btnTestKey').addEventListener('click', async () => {
  const key = document.getElementById('ghApiKey').value.trim();
  const statusEl = document.getElementById('testKeyStatus');
  if (!key) { statusEl.innerHTML = '<span style="color:var(--danger);">❌ API key kosong</span>'; return; }
  statusEl.innerHTML = '<span style="color:var(--muted);">🔄 Menguji...</span>';
  try {
    const res = await fetchWithTimeout(`${GRAPHHOPPER_BASE}/route?key=${key}`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({profile:'car', points:[[106.8,-6.2],[106.9,-6.3]], points_encoded:false}) }, 15000);
    if (!res.ok) { statusEl.innerHTML = `<span style="color:var(--danger);">❌ Gagal (${res.status})</span>`; return; }
    const data = await res.json();
    if (data.paths && data.paths.length) { statusEl.innerHTML = '<span style="color:var(--success);">✅ API key valid</span>'; showToast('✅ API key valid','success'); }
    else statusEl.innerHTML = '<span style="color:var(--danger);">❌ Tidak ada rute</span>';
  } catch (err) { statusEl.innerHTML = `<span style="color:var(--danger);">❌ ${err.message}</span>`; }
});

/* ============================================================
   UPLOAD TOKO
============================================================ */
document.getElementById('optDropZone').addEventListener('click', () => document.getElementById('fileInput').click());
document.getElementById('fileInput').addEventListener('change', function(e) { const file = e.target.files[0]; if (!file) return; bacaFileToko(file); e.target.value = ''; });
['dragover','dragenter'].forEach(ev => document.getElementById('optDropZone').addEventListener(ev, e => { e.preventDefault(); document.getElementById('optDropZone').classList.add('dragover'); }));
['dragleave','drop'].forEach(ev => document.getElementById('optDropZone').addEventListener(ev, e => { e.preventDefault(); document.getElementById('optDropZone').classList.remove('dragover'); }));
document.getElementById('optDropZone').addEventListener('drop', e => { if (e.dataTransfer.files.length) bacaFileToko(e.dataTransfer.files[0]); });

function bacaFileToko(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      if (ext === 'csv') {
        optWorkbook = null; optFileName = file.name;
        document.getElementById('optSheetPicker').classList.add('hidden');
        const parsed = Papa.parse(evt.target.result, {header:true, skipEmptyLines:true});
        prosesDataToko(parsed.data, null, file.name);
      } else {
        optWorkbook = XLSX.read(evt.target.result, {type:'binary'});
        optFileName = file.name;
        optSelectedSheet = optWorkbook.SheetNames[0];
        tampilkanSheetPickerToko(optWorkbook.SheetNames);
        showToast(`📋 File memiliki ${optWorkbook.SheetNames.length} sheet. Pilih sheet yang akan diproses.`, 'info');
      }
    } catch (err) { document.getElementById('uploadStatus').innerHTML = `<div class="info-box error">❌ Gagal: ${err.message}</div>`; showToast('❌ Gagal baca file: ' + err.message, 'error'); }
  };
  if (ext === 'csv') reader.readAsText(file); else reader.readAsBinaryString(file);
}

function tampilkanSheetPickerToko(sheetNames) {
  const picker = document.getElementById('optSheetPicker');
  const list = document.getElementById('optSheetList');
  list.innerHTML = '';
  sheetNames.forEach((nama, i) => {
    const isSelected = (nama === optSelectedSheet);
    const div = document.createElement('label');
    div.className = 'sheet-option' + (isSelected ? ' selected' : '');
    div.innerHTML = `<input type="radio" name="optSheetRadio" value="${escapeHtml(nama)}" ${isSelected?'checked':''}><span class="so-name">${i+1}. ${escapeHtml(nama)}</span><span class="so-meta">${isSelected?'dipilih':''}</span>`;
    div.addEventListener('click', () => {
      optSelectedSheet = nama;
      list.querySelectorAll('.sheet-option').forEach(el => el.classList.remove('selected'));
      div.classList.add('selected');
      list.querySelectorAll('.so-meta').forEach(el => el.textContent = '');
      div.querySelector('.so-meta').textContent = 'dipilih';
    });
    list.appendChild(div);
  });
  picker.classList.remove('hidden');
  const btnProses = document.getElementById('optBtnProsesSheet');
  const newBtn = btnProses.cloneNode(true);
  btnProses.parentNode.replaceChild(newBtn, btnProses);
  newBtn.addEventListener('click', () => {
    if (!optWorkbook) return;
    if (!optSelectedSheet) { showToast('⚠️ Pilih sheet terlebih dahulu','warn'); return; }
    const sheet = optWorkbook.Sheets[optSelectedSheet];
    if (!sheet) { showToast('❌ Sheet tidak ditemukan','error'); return; }
    const rows = XLSX.utils.sheet_to_json(sheet, {defval:''});
    prosesDataToko(rows, optSelectedSheet, optFileName);
    document.getElementById('optSheetPicker').classList.add('hidden');
  });
}

function prosesDataToko(rows, namaSheet, fileName) {
  if (!rows.length) { document.getElementById('uploadStatus').innerHTML = `<div class="info-box error">❌ File kosong</div>`; return; }
  dataToko = rows; jamRequestData = {};
  const kolom = Object.keys(rows[0]);
  ['colNama','colLat','colLon'].forEach(id => { const sel = document.getElementById(id); sel.innerHTML = ''; kolom.forEach(k => { const opt = document.createElement('option'); opt.value = k; opt.textContent = k; sel.appendChild(opt); }); });
  const selJamReq = document.getElementById('colJamReq');
  selJamReq.innerHTML = '<option value="">— Tidak ada / isi manual —</option>';
  kolom.forEach(k => { const opt = document.createElement('option'); opt.value = k; opt.textContent = k; selJamReq.appendChild(opt); });
  autoPilih(kolom, 'colNama', ['nama','toko','name','store','outlet']);
  autoPilih(kolom, 'colLat', ['lat','latitude','lintang']);
  autoPilih(kolom, 'colLon', ['lon','lng','long','longitude','bujur']);
  const kandidatReq = kolom.find(k => { const lk = k.toLowerCase(); return lk.includes('request')||lk.includes('jam kirim')||lk.includes('jam req')||lk.includes('waktu kirim'); });
  if (kandidatReq) selJamReq.value = kandidatReq;
  updateGudangDefault(); refreshFirstTokoData(); muatRequestTersimpan();
  if (selJamReq.value) isiJamRequestDariKolom(selJamReq.value);
  ['optColumnCard','optJamKerjaCard','optReqJamCard','optFirstCard','optModeCard','optParamCard','optTolCard'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('hidden'); });
  bangunTabelReqJam(); sinkronTokoManual();
  updateTolChunkInfo();
  const infoSheet = namaSheet ? ` dari sheet "<b>${namaSheet}</b>"` : '';
  document.getElementById('optFileInfo').innerHTML = `<div class="file-info"><div class="fi-icon">📄</div><div class="fi-text"><div class="fi-name">${escapeHtml(fileName||'data')}${namaSheet?' · '+namaSheet:''}</div><div class="fi-meta">${rows.length} toko dimuat${infoSheet}</div></div></div><button type="button" class="btn btn-ghost btn-sm btn-full" id="optBtnChangeSheet" style="margin-top:8px;">📋 Ganti Sheet / Pilih Data Lain</button>`;
  document.getElementById('uploadStatus').innerHTML = `<div class="info-box success">✅ ${rows.length} toko berhasil dimuat dari sheet "${namaSheet||'-'}"</div>`;
  showToast(`✅ ${rows.length} toko berhasil dimuat`, 'success');
}

document.getElementById('optFileInfo').addEventListener('click', e => {
  if (!e.target.closest('#optBtnChangeSheet')) return;
  if (!optWorkbook || !optWorkbook.SheetNames || !optWorkbook.SheetNames.length) { showToast('File Excel belum tersedia. Upload file dahulu.','warn'); return; }
  tampilkanSheetPickerToko(optWorkbook.SheetNames);
  document.getElementById('optSheetPicker').classList.remove('hidden');
  document.getElementById('optSheetPicker').scrollIntoView({behavior:'smooth',block:'nearest'});
});

function isiJamRequestDariKolom(namaKolom) {
  dataToko.forEach((row,i) => {
    const val = String(row[namaKolom]||'').trim();
    if (val) { const match = val.match(/(\d{1,2})[:.](\d{2})/); if (match) jamRequestData[i] = String(parseInt(match[1],10)).padStart(2,'0') + ':' + match[2]; }
  });
  updateReqSummary();
  if (Object.keys(jamRequestData).length > 0) {
    document.getElementById('pakaiReqJam').checked = true;
    document.getElementById('reqJamFields').style.opacity = '1';
    document.getElementById('reqJamFields').style.pointerEvents = 'auto';
    bangunTabelReqJam();
    showToast(`📦 ${Object.keys(jamRequestData).length} request terdeteksi`,'success');
  }
}
document.getElementById('colJamReq').addEventListener('change', e => { jamRequestData = {}; if (e.target.value) isiJamRequestDariKolom(e.target.value); else bangunTabelReqJam(); });
function autoPilih(kolom, id, keywords) { const sel = document.getElementById(id); for (const k of kolom) if (keywords.some(kw => k.toLowerCase().includes(kw))) { sel.value = k; return; } }
function updateGudangDefault() { if (!dataToko.length) return; const latK = document.getElementById('colLat').value, lonK = document.getElementById('colLon').value; const first = dataToko[0]; if (first[latK] !== undefined) document.getElementById('gudangLat').value = first[latK]; if (first[lonK] !== undefined) document.getElementById('gudangLon').value = first[lonK]; }
['colLat','colLon'].forEach(id => document.addEventListener('change', e => { if (e.target.id === id) updateGudangDefault(); }));
document.getElementById('colNama').addEventListener('change', () => { refreshFirstTokoData(); bangunTabelReqJam(); });
function refreshFirstTokoData() {
  firstTokoTerpilih = null;
  firstTokoInput.value = '';
  closeAutocomplete();
  updateFirstTokoBadge();
}

/* ============================================================
   BERSIHKAN TOKO
============================================================ */
document.getElementById('optBtnClearData').addEventListener('click', () => {
  if (!confirm('Bersihkan semua data toko dan mulai dari awal?')) return;
  dataToko = []; jamRequestData = {}; customRestStops = []; renderRestStopInputs(); optWorkbook = null; optSelectedSheet = null; optFileName = '';
  hasilRute = []; rincianWaktu = null; bbmRincian = null; petaHasilTerakhir = null;
  document.getElementById('fileInput').value = '';
  document.getElementById('optFileInfo').innerHTML = '';
  document.getElementById('uploadStatus').innerHTML = '';
  document.getElementById('optSheetPicker').classList.add('hidden');
  ['optColumnCard','optJamKerjaCard','optReqJamCard','optFirstCard','optModeCard','optParamCard','optTolCard'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
  document.getElementById('hasilContent').classList.add('hidden');
  document.getElementById('emptyState').classList.remove('hidden');
  const tb = document.getElementById('tolNotifBanner');
  if (tb) tb.classList.remove('show');
  const eb = document.getElementById('earlyStartBanner');
  if (eb) eb.innerHTML = '';
  refreshFirstTokoData(); bangunTabelReqJam(); updateGudangDefault();
  updateTolChunkInfo();
  showToast('🗑️ Data toko berhasil dibersihkan','success');
});

