/* ============================================================
   ANIMASI
============================================================ */
document.querySelector('.anim-tabs').addEventListener('click', e => {
  const tab = e.target.closest('.anim-tab');
  if (!tab) return;
  const target = tab.dataset.animTab;
  if (!target) return;
  document.querySelectorAll('.anim-tab').forEach(t => t.classList.toggle('active', t.dataset.animTab === target));
  document.querySelectorAll('.anim-sub').forEach(s => { s.classList.remove('active'); });
  const sub = document.getElementById('animSub-' + target);
  if (sub) sub.classList.add('active');
  stopAnimasiJalur();
  stopAnimasiTracker();
  if (target === 'tracker') {
    if (!mapAnimasi) initMapAnimasi([-6.2, 106.8]);
    setTimeout(() => { if (mapAnimasi) mapAnimasi.invalidateSize(); }, 150);
  } else {
    const selId = document.getElementById('animJalurSelect')?.value;
    if (selId) setTimeout(() => loadAnimasiJalur(selId), 150);
  }
});

function updateAnimSelect() {
  const sel = document.getElementById('animJalurSelect');
  if (!sel) return;
  sel.innerHTML = '';
  if (!daftarJalurBaru.length) { sel.innerHTML = '<option value="">— Belum ada jalur —</option>'; return; }
  daftarJalurBaru.forEach(j => { const opt = document.createElement('option'); opt.value = j.id; opt.textContent = `${j.nama} (${new Date(j.tanggal).toLocaleDateString('id-ID')})`; sel.appendChild(opt); });
}
function animasiJalur(id) {
  switchPage('animasi');
  document.querySelectorAll('.anim-tab').forEach(t => t.classList.toggle('active', t.dataset.animTab === 'jalur'));
  document.querySelectorAll('.anim-sub').forEach(s => s.classList.remove('active'));
  document.getElementById('animSub-jalur').classList.add('active');
  setTimeout(() => { document.getElementById('animJalurSelect').value = id; loadAnimasiJalur(id); }, 200);
}

function initMapAnimasi(center) {
  if (mapAnimasi) { mapAnimasi.remove(); mapAnimasi = null; }
  mapAnimasi = L.map('mapAnimasi', { zoomControl: true }).setView(center || [-6.2, 106.8], 12);
  initMapBase(mapAnimasi);
  setTimeout(() => { if (mapAnimasi) mapAnimasi.invalidateSize(); }, 200);
}

function loadAnimasiJalur(id) {
  const j = daftarJalurBaru.find(x => x.id === id);
  if (!j) return;
  animState.jalurId = id; animState.source = 'jalur';
  stopAnimasiJalur();
  initMapAnimasi([j.pabrik?.lat || -6.2, j.pabrik?.lon || 106.8]);
  const path = (j.geometry && j.geometry.length) ? j.geometry.map(c => [c[0], c[1]]) : [];
  animState.fullPath = path;
  animState.cumDist = [0];
  let tot = 0;
  for (let i = 1; i < path.length; i++) { tot += haversine(path[i-1][0], path[i-1][1], path[i][0], path[i][1]); animState.cumDist.push(tot); }
  animState.totalDist = tot;
  if (path.length > 1) { L.polyline(path, { color: '#7c3aed', weight: 5, opacity: 0.3 }).addTo(mapAnimasi); L.polyline(path, { color: '#a855f7', weight: 2, opacity: 0.8, dashArray: '10,10' }).addTo(mapAnimasi); }
  if (j.pabrik) L.marker([j.pabrik.lat, j.pabrik.lon], {icon:L.divIcon({html:'<div style="background:#d97706;color:#fff;padding:6px 10px;border-radius:7px;font-weight:bold;border:2px solid #fff;font-size:12px;">🏭</div>', className:'', iconSize:[42,30], iconAnchor:[21,15]})}).addTo(mapAnimasi).bindPopup('<b>🏭 Pabrik</b>');
  (j.urutanToko || []).forEach((t, i) => L.marker([t.lat, t.lon], {icon:L.divIcon({html:`<div style="background:#059669;color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;border:2px solid #fff;">${i+1}</div>`, className:'', iconSize:[28,28], iconAnchor:[14,14]})}).addTo(mapAnimasi).bindPopup(`<b>${i+1}. ${escapeHtml(t.nama)}</b>${t.jamRequest?'<br>📦 Request: '+t.jamRequest:''}`));
  animState.trail = L.polyline([], { color: '#dc2626', weight: 6, opacity: 0.9 }).addTo(mapAnimasi);
  if (path.length > 0) { const icon = L.divIcon({ className: '', html: `<div class="anim-marker" style="position:relative;">🚚</div>`, iconSize: [44, 44], iconAnchor: [22, 22] }); animState.marker = L.marker(path[0], { icon, zIndexOffset: 1000 }).addTo(mapAnimasi); }
  const bounds = []; path.forEach(c => bounds.push(c)); if (j.pabrik) bounds.push([j.pabrik.lat, j.pabrik.lon]);
  if (bounds.length) mapAnimasi.fitBounds(L.latLngBounds(bounds), { padding: [40, 40] });
  const stat = j.stat || {};
  document.getElementById('animInfoBadge').textContent = j.nama;
  document.getElementById('animMapBadge').textContent = `${path.length} titik`;
  document.getElementById('aiJarak').textContent = (stat.jarakKm || 0).toFixed(2) + ' km';
  document.getElementById('aiToko').textContent = stat.jumlahToko || 0;
  document.getElementById('aiDurasi').textContent = formatDurasi((stat.totalWaktuDetik || 0)) || '—';
  document.getElementById('aiWaktuTiba').textContent = stat.jamKembali || '—';
  const lastToko = (j.urutanToko || [])[j.urutanToko.length - 1];
  document.getElementById('aiTokoTerakhir').textContent = lastToko ? lastToko.nama : '—';
  animState.progress = 0; updateAnimMarkerPosition(0);
  document.getElementById('animProgress').value = 0;
  document.getElementById('animProgressBadge').textContent = '0%';
  document.getElementById('animBtnPlay').style.display = 'inline-flex';
  document.getElementById('animBtnPause').style.display = 'none';
  setTimeout(() => { if (mapAnimasi) mapAnimasi.invalidateSize(); }, 200);
}

function updateAnimMarkerPosition(progress) {
  if (!animState.marker || animState.fullPath.length < 2) return;
  progress = Math.max(0, Math.min(1, progress));
  const targetDist = progress * animState.totalDist;
  let idx = 0;
  for (let i = 0; i < animState.cumDist.length - 1; i++) { if (animState.cumDist[i+1] >= targetDist) { idx = i; break; } idx = i + 1; }
  const segStart = animState.cumDist[idx] || 0;
  const segEnd = animState.cumDist[idx+1] || segStart;
  const segLen = segEnd - segStart;
  const t = segLen > 0 ? (targetDist - segStart) / segLen : 0;
  const p1 = animState.fullPath[idx], p2 = animState.fullPath[idx+1] || p1;
  const lat = p1[0] + (p2[0] - p1[0]) * t;
  const lon = p1[1] + (p2[1] - p1[1]) * t;
  animState.marker.setLatLng([lat, lon]);
  const trailCoords = animState.fullPath.slice(0, idx + 1); trailCoords.push([lat, lon]);
  animState.trail.setLatLngs(trailCoords);
  document.getElementById('animProgressBadge').textContent = Math.round(progress * 100) + '%';
  document.getElementById('animProgress').value = Math.round(progress * 1000);
}

let animLastTs = 0;
function animLoop(ts) {
  if (!animState.isPlaying) return;
  if (!animLastTs) animLastTs = ts;
  const dt = (ts - animLastTs) / 1000; animLastTs = ts;
  const durasiDetikSimulasi = (animState.totalDist / animState.baseSpeed) * 3600;
  const durasiAnimasiNyata = durasiDetikSimulasi / animState.speedMultiplier;
  const deltaProgress = durasiAnimasiNyata > 0 ? (dt / durasiAnimasiNyata) : 0;
  animState.progress = Math.min(1, animState.progress + deltaProgress);
  updateAnimMarkerPosition(animState.progress);
  if (animState.progress >= 1) { stopAnimasiJalur(); showToast('✅ Animasi selesai', 'success'); return; }
  animState.rafId = requestAnimationFrame(animLoop);
}
function startAnimasiJalur() { if (animState.fullPath.length < 2) { showToast('⚠️ Jalur kosong','warn'); return; } if (animState.progress >= 1) { animState.progress = 0; updateAnimMarkerPosition(0); } animState.isPlaying = true; animLastTs = 0; document.getElementById('animBtnPlay').style.display = 'none'; document.getElementById('animBtnPause').style.display = 'inline-flex'; animState.rafId = requestAnimationFrame(animLoop); }
function pauseAnimasiJalur() { animState.isPlaying = false; if (animState.rafId) cancelAnimationFrame(animState.rafId); document.getElementById('animBtnPlay').style.display = 'inline-flex'; document.getElementById('animBtnPause').style.display = 'none'; }
function stopAnimasiJalur() { animState.isPlaying = false; if (animState.rafId) cancelAnimationFrame(animState.rafId); animState.rafId = null; document.getElementById('animBtnPlay').style.display = 'inline-flex'; document.getElementById('animBtnPause').style.display = 'none'; }
function resetAnimasiJalur() { stopAnimasiJalur(); animState.progress = 0; updateAnimMarkerPosition(0); if (animState.trail) animState.trail.setLatLngs([]); }

/* ============================================================
   TRACKER
============================================================ */
const trackerDropZone = document.getElementById('trackerDropZone');
const trackerFileInput = document.getElementById('trackerFileInput');
trackerDropZone.addEventListener('click', () => trackerFileInput.click());
trackerFileInput.addEventListener('change', e => { if (e.target.files.length) trackerBacaFile(e.target.files[0]); e.target.value = ''; });
['dragover','dragenter'].forEach(ev => trackerDropZone.addEventListener(ev, e => { e.preventDefault(); trackerDropZone.classList.add('dragover'); }));
['dragleave','drop'].forEach(ev => trackerDropZone.addEventListener(ev, e => { e.preventDefault(); trackerDropZone.classList.remove('dragover'); }));
trackerDropZone.addEventListener('drop', e => { if (e.dataTransfer.files.length) trackerBacaFile(e.dataTransfer.files[0]); });

async function trackerBacaFile(file) {
  showLoading('Membaca file tracker...');
  trackerFileName = file.name;
  try {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'csv') {
      const text = await file.text();
      const parsed = Papa.parse(text, {header:true, skipEmptyLines:true});
      trackerWorkbook = null;
      document.getElementById('trackerSheetPicker').classList.add('hidden');
      trackerProsesData(parsed.data, null, file.name);
      return;
    }
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type: 'array', cellDates: true });
    trackerWorkbook = wb; trackerSelectedSheet = wb.SheetNames[0];
    trackerTampilkanSheetPicker(wb.SheetNames);
    showToast(`📋 File memiliki ${wb.SheetNames.length} sheet. Pilih sheet.`, 'info');
  } catch (err) { showToast('❌ Gagal baca tracker: ' + err.message, 'error'); }
  finally { hideLoading(); }
}
function trackerTampilkanSheetPicker(sheetNames) {
  const picker = document.getElementById('trackerSheetPicker');
  const list = document.getElementById('trackerSheetList');
  list.innerHTML = '';
  sheetNames.forEach((nama, i) => {
    const isSelected = (nama === trackerSelectedSheet);
    const div = document.createElement('label');
    div.className = 'sheet-option' + (isSelected ? ' selected' : '');
    div.innerHTML = `<input type="radio" name="trackerSheetRadio" value="${escapeHtml(nama)}" ${isSelected?'checked':''}><span class="so-name">${i+1}. ${escapeHtml(nama)}</span><span class="so-meta">${isSelected?'dipilih':''}</span>`;
    div.addEventListener('click', () => { trackerSelectedSheet = nama; list.querySelectorAll('.sheet-option').forEach(el => el.classList.remove('selected')); div.classList.add('selected'); list.querySelectorAll('.so-meta').forEach(el => el.textContent = ''); div.querySelector('.so-meta').textContent = 'dipilih'; });
    list.appendChild(div);
  });
  picker.classList.remove('hidden');
  const btnProses = document.getElementById('trackerBtnProsesSheet');
  const newBtn = btnProses.cloneNode(true);
  btnProses.parentNode.replaceChild(newBtn, btnProses);
  newBtn.addEventListener('click', () => {
    if (!trackerWorkbook) return;
    if (!trackerSelectedSheet) { showToast('⚠️ Pilih sheet dulu','warn'); return; }
    const sheet = trackerWorkbook.Sheets[trackerSelectedSheet];
    if (!sheet) { showToast('❌ Sheet tidak ditemukan','error'); return; }
    const rows = XLSX.utils.sheet_to_json(sheet, {defval:'', raw:false});
    trackerProsesData(rows, trackerSelectedSheet, trackerFileName);
    document.getElementById('trackerSheetPicker').classList.add('hidden');
  });
}
function trackerProsesData(rows, sheetName, fileName) {
  try {
    if (!rows.length) throw new Error('File kosong.');
    const sample = rows[0];
    const keys = Object.keys(sample);
    const findKey = (candidates) => keys.find(k => candidates.includes(k.toLowerCase().trim()));
    const latKey = findKey(['lat','latitude','lintang']);
    const lonKey = findKey(['lon','lng','long','longitude','bujur']);
    const timeKey = findKey(['gps_time','time','waktu','timestamp','datetime']);
    if (!latKey || !lonKey) throw new Error('Kolom lat & lon tidak ditemukan.');
    const points = [];
    rows.forEach(r => {
      const lat = parseFloat(String(r[latKey]).replace(',', '.'));
      const lon = parseFloat(String(r[lonKey]).replace(',', '.'));
      if (!isNaN(lat) && !isNaN(lon)) points.push({ lat, lon, time: timeKey ? String(r[timeKey]) : '' });
    });
    if (points.length < 2) throw new Error('Minimal butuh 2 titik.');
    trackerState.points = points; trackerState.fileName = fileName;
    trackerState.fullPath = points.map(p => [p.lat, p.lon]);
    trackerState.cumDist = [0];
    let tot = 0;
    for (let i = 1; i < trackerState.fullPath.length; i++) { tot += haversine(points[i-1].lat, points[i-1].lon, points[i].lat, points[i].lon); trackerState.cumDist.push(tot); }
    trackerState.totalDist = tot;
    let startTime = null, endTime = null;
    if (points[0].time && points[points.length-1].time) {
      try { startTime = new Date(points[0].time); endTime = new Date(points[points.length-1].time); if (isNaN(startTime.getTime())) startTime = null; if (isNaN(endTime.getTime())) endTime = null; } catch(e) {}
    }
    trackerState.startTime = startTime; trackerState.endTime = endTime;
    document.getElementById('trackerFileInfo').innerHTML = `<div class="file-info"><div class="fi-icon">📡</div><div class="fi-text"><div class="fi-name">${escapeHtml(fileName)}${sheetName?' · '+sheetName:''}</div><div class="fi-meta">${points.length} titik tracker</div></div></div>`;
    document.getElementById('trkPoints').textContent = points.length;
    document.getElementById('trkJarak').textContent = tot.toFixed(2) + ' km';
    document.getElementById('trkDurasi').textContent = (startTime && endTime) ? formatDurasi((endTime - startTime)/1000) : '—';
    document.getElementById('trkMulai').textContent = startTime ? startTime.toLocaleString('id-ID', {dateStyle:'short', timeStyle:'short'}) : (points[0].time || '—');
    document.getElementById('trkSelesai').textContent = endTime ? endTime.toLocaleString('id-ID', {dateStyle:'short', timeStyle:'short'}) : (points[points.length-1].time || '—');
    renderTrackerAnimation();
    showToast(`📡 ${points.length} titik tracker dimuat`, 'success');
  } catch (err) {
    showToast('❌ Gagal proses tracker: ' + err.message, 'error');
    document.getElementById('trackerFileInfo').innerHTML = `<div class="info-box error" style="margin-top:12px;">❌ <b>Gagal memproses file tracker</b><br>${escapeHtml(err.message)}<br><small>Pastikan file memiliki kolom <b>lat</b> dan <b>lon</b>.</small></div>`;
  }
}
function renderTrackerAnimation() {
  stopAnimasiTracker();
  const path = trackerState.fullPath;
  if (path.length < 2) return;
  initMapAnimasi([path[0][0], path[0][1]]);
  L.polyline(path, { color: '#0284c7', weight: 5, opacity: 0.3 }).addTo(mapAnimasi);
  L.polyline(path, { color: '#0284c7', weight: 2, opacity: 0.8, dashArray: '10,10' }).addTo(mapAnimasi);
  L.circleMarker(path[0], { radius: 10, fillColor: '#059669', color: '#fff', weight: 3, fillOpacity: 1 }).addTo(mapAnimasi).bindPopup('<b>🚩 Titik Awal</b>');
  L.circleMarker(path[path.length-1], { radius: 10, fillColor: '#dc2626', color: '#fff', weight: 3, fillOpacity: 1 }).addTo(mapAnimasi).bindPopup('<b>🏁 Titik Akhir</b>');
  trackerState.trail = L.polyline([], { color: '#dc2626', weight: 6, opacity: 0.9 }).addTo(mapAnimasi);
  const icon = L.divIcon({ className: '', html: `<div class="anim-marker" style="position:relative;">🚚</div>`, iconSize: [44, 44], iconAnchor: [22, 22] });
  trackerState.marker = L.marker(path[0], { icon, zIndexOffset: 1000 }).addTo(mapAnimasi);
  mapAnimasi.fitBounds(L.latLngBounds(path), { padding: [40, 40] });
  document.getElementById('animMapBadge').textContent = `${path.length} titik tracker`;
  trackerState.progress = 0; updateTrackerMarkerPosition(0);
  document.getElementById('animProgress').value = 0;
  document.getElementById('animProgressBadge').textContent = '0%';
  document.getElementById('animBtnPlay').style.display = 'inline-flex';
  document.getElementById('animBtnPause').style.display = 'none';
  setTimeout(() => { if (mapAnimasi) mapAnimasi.invalidateSize(); }, 200);
}
function updateTrackerMarkerPosition(progress) {
  if (!trackerState.marker || trackerState.fullPath.length < 2) return;
  progress = Math.max(0, Math.min(1, progress));
  const targetDist = progress * trackerState.totalDist;
  let idx = 0;
  for (let i = 0; i < trackerState.cumDist.length - 1; i++) { if (trackerState.cumDist[i+1] >= targetDist) { idx = i; break; } idx = i + 1; }
  const segStart = trackerState.cumDist[idx] || 0;
  const segEnd = trackerState.cumDist[idx+1] || segStart;
  const segLen = segEnd - segStart;
  const t = segLen > 0 ? (targetDist - segStart) / segLen : 0;
  const p1 = trackerState.fullPath[idx], p2 = trackerState.fullPath[idx+1] || p1;
  const lat = p1[0] + (p2[0] - p1[0]) * t;
  const lon = p1[1] + (p2[1] - p1[1]) * t;
  trackerState.marker.setLatLng([lat, lon]);
  const trailCoords = trackerState.fullPath.slice(0, idx + 1); trailCoords.push([lat, lon]);
  trackerState.trail.setLatLngs(trailCoords);
  document.getElementById('animProgressBadge').textContent = Math.round(progress * 100) + '%';
  document.getElementById('animProgress').value = Math.round(progress * 1000);
}
let trackerLastTs = 0;
function trackerLoop(ts) {
  if (!trackerState.isPlaying) return;
  if (!trackerLastTs) trackerLastTs = ts;
  const dt = (ts - trackerLastTs) / 1000; trackerLastTs = ts;
  const durasiDetikSimulasi = (trackerState.totalDist / 60) * 3600;
  const durasiAnimasiNyata = durasiDetikSimulasi / trackerState.speedMultiplier;
  const deltaProgress = durasiAnimasiNyata > 0 ? (dt / durasiAnimasiNyata) : 0;
  trackerState.progress = Math.min(1, trackerState.progress + deltaProgress);
  updateTrackerMarkerPosition(trackerState.progress);
  if (trackerState.progress >= 1) { stopAnimasiTracker(); showToast('✅ Animasi tracker selesai', 'success'); return; }
  trackerState.rafId = requestAnimationFrame(trackerLoop);
}
function startAnimasiTracker() { if (trackerState.fullPath.length < 2) { showToast('⚠️ Data tracker kosong','warn'); return; } if (trackerState.progress >= 1) { trackerState.progress = 0; updateTrackerMarkerPosition(0); } trackerState.isPlaying = true; trackerLastTs = 0; document.getElementById('animBtnPlay').style.display = 'none'; document.getElementById('animBtnPause').style.display = 'inline-flex'; trackerState.rafId = requestAnimationFrame(trackerLoop); }
function pauseAnimasiTracker() { trackerState.isPlaying = false; if (trackerState.rafId) cancelAnimationFrame(trackerState.rafId); document.getElementById('animBtnPlay').style.display = 'inline-flex'; document.getElementById('animBtnPause').style.display = 'none'; }
function stopAnimasiTracker() { trackerState.isPlaying = false; if (trackerState.rafId) cancelAnimationFrame(trackerState.rafId); trackerState.rafId = null; document.getElementById('animBtnPlay').style.display = 'inline-flex'; document.getElementById('animBtnPause').style.display = 'none'; }

document.getElementById('animBtnPlay').addEventListener('click', () => { const activeTab = document.querySelector('.anim-tab.active'); if (activeTab && activeTab.dataset.animTab === 'tracker') startAnimasiTracker(); else startAnimasiJalur(); });
document.getElementById('animBtnPause').addEventListener('click', () => { const activeTab = document.querySelector('.anim-tab.active'); if (activeTab && activeTab.dataset.animTab === 'tracker') pauseAnimasiTracker(); else pauseAnimasiJalur(); });
document.getElementById('animBtnReset').addEventListener('click', () => { const activeTab = document.querySelector('.anim-tab.active'); if (activeTab && activeTab.dataset.animTab === 'tracker') { stopAnimasiTracker(); trackerState.progress = 0; updateTrackerMarkerPosition(0); if (trackerState.trail) trackerState.trail.setLatLngs([]); } else resetAnimasiJalur(); });
document.getElementById('animProgress').addEventListener('input', e => { const p = parseInt(e.target.value) / 1000; const activeTab = document.querySelector('.anim-tab.active'); if (activeTab && activeTab.dataset.animTab === 'tracker') { trackerState.progress = p; updateTrackerMarkerPosition(p); } else { animState.progress = p; updateAnimMarkerPosition(p); } });
document.getElementById('animSpeed').addEventListener('input', e => { const v = parseInt(e.target.value); animState.speedMultiplier = v; document.getElementById('animSpeedBadge').textContent = v + 'x'; });
document.getElementById('animJalurSelect').addEventListener('change', e => { if (e.target.value) loadAnimasiJalur(e.target.value); });
document.getElementById('trackerSpeed').addEventListener('input', e => { const v = parseInt(e.target.value); trackerState.speedMultiplier = v; document.getElementById('trackerSpeedBadge').textContent = v + 'x'; });
document.getElementById('trackerBtnClear').addEventListener('click', () => {
  if (!confirm('Bersihkan data tracker?')) return;
  trackerFileInput.value = '';
  trackerState.points = []; trackerState.fullPath = []; trackerState.cumDist = []; trackerState.totalDist = 0; trackerState.progress = 0;
  stopAnimasiTracker();
  document.getElementById('trackerFileInfo').innerHTML = '';
  document.getElementById('trackerSheetPicker').classList.add('hidden');
  document.getElementById('trkPoints').textContent = '—';
  document.getElementById('trkJarak').textContent = '—';
  document.getElementById('trkDurasi').textContent = '—';
  document.getElementById('trkMulai').textContent = '—';
  document.getElementById('trkSelesai').textContent = '—';
  if (mapAnimasi) mapAnimasi.eachLayer(l => { if (l._path || l._icon) mapAnimasi.removeLayer(l); });
  showToast('🗑️ Data tracker dibersihkan','success');
});

