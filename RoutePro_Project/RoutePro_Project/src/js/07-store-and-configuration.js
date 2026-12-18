/* ============================================================
   KELOLA TOKO
============================================================ */
function sinkronTokoManual() {
  const namaK = document.getElementById('colNama').value;
  const latK = document.getElementById('colLat').value;
  const lonK = document.getElementById('colLon').value;
  tokoManual = dataToko.map((row, i) => {
    const lat = parseFloat(row[latK]), lon = parseFloat(row[lonK]);
    if (isNaN(lat)||isNaN(lon)) return null;
    return { id: 'toko_' + i, nama: String(row[namaK]||'(tanpa nama)').trim(), lat, lon };
  }).filter(Boolean);
  renderManage();
}
function renderManage() {
  const listToko = document.getElementById('manageList');
  if (!listToko) return;
  listToko.innerHTML = tokoManual.length === 0 ? '<div class="info-box">Belum ada toko. Upload data atau tambah manual di atas.</div>' : tokoManual.map(t => `<div class="route-item"><div class="ri-meta"><div class="ri-title">${escapeHtml(t.nama)}</div><div class="ri-sub">${t.lat.toFixed(5)}, ${t.lon.toFixed(5)}</div></div><div class="ri-actions"><button class="btn btn-danger btn-sm" onclick="hapusTokoManual('${t.id}')">🗑️</button></div></div>`).join('');
}
document.getElementById('btnManageAdd').addEventListener('click', () => {
  const nama = document.getElementById('manage-nama').value.trim();
  const lat = parseFloat(document.getElementById('manage-lat').value);
  const lon = parseFloat(document.getElementById('manage-lon').value);
  if (!nama || isNaN(lat) || isNaN(lon)) { showToast('⚠️ Isi nama & koordinat valid','warn'); return; }
  tokoManual.push({id:'toko_' + Date.now(), nama, lat, lon});
  simpanRuteManual(); renderManage();
  document.getElementById('manage-nama').value = ''; document.getElementById('manage-lat').value = ''; document.getElementById('manage-lon').value = '';
  showToast('✅ Toko ditambahkan','success');
});
function hapusTokoManual(id) {
  if (!confirm('Hapus toko ini?')) return;
  tokoManual = tokoManual.filter(t => t.id !== id);
  simpanRuteManual(); renderManage();
  showToast('🗑️ Toko dihapus','info');
}

/* ============================================================
   SIMPAN / MUAT CONFIG
============================================================ */
document.getElementById('btnSaveConfig').addEventListener('click', () => {
  const cfg = { gudang: { lat: document.getElementById('gudangLat').value, lon: document.getElementById('gudangLon').value }, jamMulai: document.getElementById('jamMulai').value, jamSelesai: document.getElementById('jamSelesai').value, jamBerangkat: document.getElementById('jamBerangkat').value, istirahatSetelahJam: document.getElementById('istirahatSetelahJam').value, paramKecepatan: document.getElementById('paramKecepatan').value, paramBongkar: document.getElementById('paramBongkar').value, paramIstirahat: document.getElementById('paramIstirahat').value, paramPersiapan: document.getElementById('paramPersiapan').value, paramKonsumsiBBM: document.getElementById('paramKonsumsiBBM').value, paramHargaBBM: document.getElementById('paramHargaBBM').value, paramKecepatanTol: document.getElementById('paramKecepatanTol').value, paramBiayaTol: document.getElementById('paramBiayaTol').value, paramGerbangTol: document.getElementById('paramGerbangTol').value, ghApiKey: document.getElementById('ghApiKey').value, pakaiTol: document.getElementById('pakaiTol').checked, pakaiFirst: document.getElementById('pakaiFirst').checked, pakaiReqJam: document.getElementById('pakaiReqJam').checked, modeRute: ambilModeRute(), customRestStops };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  showToast('✅ Pengaturan disimpan', 'success');
});
document.getElementById('btnLoadConfig').addEventListener('click', () => {
  const raw = localStorage.getItem(CONFIG_KEY);
  if (!raw) { showToast('⚠️ Belum ada pengaturan tersimpan', 'warn'); return; }
  try {
    const cfg = JSON.parse(raw);
    const set = (id, val) => { if (val !== undefined && val !== null) { const el = document.getElementById(id); if (el) el.value = val; } };
    if (cfg.gudang) { set('gudangLat', cfg.gudang.lat); set('gudangLon', cfg.gudang.lon); }
    ['jamMulai','jamSelesai','jamBerangkat','istirahatSetelahJam','paramKecepatan','paramBongkar','paramIstirahat','paramPersiapan','paramKonsumsiBBM','paramHargaBBM','paramKecepatanTol','paramBiayaTol','paramGerbangTol','ghApiKey'].forEach(k => set(k, cfg[k]));
    if (cfg.modeRute) document.querySelectorAll('input[name="modeRute"]').forEach(r => r.checked = (r.value === cfg.modeRute));
    if (Array.isArray(cfg.customRestStops)) { customRestStops = cfg.customRestStops; renderRestStopInputs(); }
    if (cfg.pakaiTol) { document.getElementById('pakaiTol').checked = true; document.getElementById('tolFields').style.opacity = '1'; document.getElementById('tolFields').style.pointerEvents = 'auto'; }
    if (cfg.pakaiFirst) { document.getElementById('pakaiFirst').checked = true; document.getElementById('firstFields').style.opacity = '1'; document.getElementById('firstFields').style.pointerEvents = 'auto'; }
    if (cfg.pakaiReqJam) { document.getElementById('pakaiReqJam').checked = true; document.getElementById('reqJamFields').style.opacity = '1'; document.getElementById('reqJamFields').style.pointerEvents = 'auto'; }
    showToast('✅ Pengaturan dimuat', 'success');
  } catch (err) { showToast('❌ Gagal memuat: ' + err.message, 'error'); }
});
document.getElementById('btnResetAll').addEventListener('click', () => {
  if (!confirm('Reset semua data & pengaturan? Aplikasi akan dimuat ulang.')) return;
  localStorage.removeItem(CONFIG_KEY); localStorage.removeItem(REQ_KEY); localStorage.removeItem(JALUR_KEY); localStorage.removeItem(MANUAL_KEY);
  location.reload();
});

