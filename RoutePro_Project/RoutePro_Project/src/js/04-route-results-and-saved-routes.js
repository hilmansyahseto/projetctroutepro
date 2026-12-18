/* ============================================================
   PETA HASIL
============================================================ */
async function gambarPeta(pakaiOSRM, gLat, gLon, urutan, toko, ghPath, pakaiTol, firstIdx, pakaiFirst, ghPathNoToll) {
  const mapEl = document.getElementById('map');
  if (!mapEl) return;
  if (map) { map.remove(); map = null; }
  map = L.map('map', { zoomControl: true }).setView([gLat, gLon], 12);
  initMapBase(map);
  setTimeout(() => { if (map) map.invalidateSize(); }, 100);
  setTimeout(() => { if (map) map.invalidateSize(); }, 400);

  L.marker([gLat,gLon], {icon:L.divIcon({html:'<div style="background:#dc2626;color:#fff;padding:6px 10px;border-radius:7px;font-weight:bold;border:2px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.5);font-size:12px;">🏭 PABRIK</div>', className:'', iconSize:[90,30], iconAnchor:[45,15]})}).addTo(map).bindPopup('<b>🏭 Pabrik</b>');

  urutan.forEach((idx, i) => {
    const t = toko[idx-1];
    const isFirst = (pakaiFirst && idx === firstIdx);
    const adaReq = !!t.jamRequest;
    let html, size;
    if (isFirst) { html = `<div style="background:#d97706;color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:13px;border:3px solid #fff;box-shadow:0 0 8px rgba(0,0,0,.5);">${i+1}</div>`; size = [32,32]; }
    else if (adaReq) { html = `<div style="background:#0284c7;color:#fff;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;border:3px solid #fde047;box-shadow:0 0 6px rgba(2,132,199,.6);">${i+1}</div>`; size = [30,30]; }
    else { html = `<div style="background:#059669;color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;border:2px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.4);">${i+1}</div>`; size = [28,28]; }
    const ruteItem = hasilRute.find(r => r.tipe==='toko' && r.ke===t.nama);
    const jamStr = ruteItem ? menitKeHHMMDenganHari(ruteItem.jamSampai) : '';
    const hariStr = ruteItem && ruteItem.hari > 1 ? `<br>📅 Hari ke-${ruteItem.hari}` : '';
    const reqStr = t.jamRequest ? `<br>📦 Request: <b style="color:#0284c7;">${t.jamRequest}</b>` : '';
    L.marker([t.lat,t.lon], {icon:L.divIcon({html, className:'', iconSize:size, iconAnchor:[size[0]/2,size[1]/2]})})
      .addTo(map).bindPopup(`<b>${i+1}. ${escapeHtml(t.nama)}</b><br>🕐 Sampai: <b>${jamStr}</b>${reqStr}${hariStr}${isFirst?'<br><span style="color:#d97706;font-weight:bold;">📦 Kirim pertama</span>':''}`);
  });

  // Build route path from actual computed itinerary, including configured overnight/rest locations.
  const hasilNodes = (hasilRute||[]).filter(r => r.tipe==='toko' || (r.tipe==='istirahat' && r.customRest) || r.tipe==='pabrik');
  const titikRute = [[gLat,gLon], ...hasilNodes.filter(r => r.tipe!=='pabrik').map(r => [r.lat,r.lon]), [gLat,gLon]];
  (hasilRute||[]).filter(r => r.tipe==='istirahat' && r.customRest).forEach(r => {
    const restIcon=L.divIcon({html:'<div style="background:#d97706;color:#fff;padding:5px 8px;border-radius:8px;border:2px solid #fff;font-weight:bold;box-shadow:0 0 6px rgba(0,0,0,.4)">🛌</div>',className:'',iconSize:[38,30],iconAnchor:[19,15]});
    L.marker([r.lat,r.lon],{icon:restIcon}).addTo(map).bindPopup(`<b>🛌 Titik Istirahat</b><br>${escapeHtml(String(r.ke).replace(/^🛌\s*/,''))}<br>Hari: ${r.hari}<br>Jam tiba: ${menitKeHHMMDenganHari(r.jamSampai)}`);
  });

  if ((hasilRute||[]).some(r => r.tipe==='istirahat' && r.customRest)) {
    // Check the computed itinerary instead of validRestStops, which is scoped inside the optimizer.
    try { const ruteWaypoints=await ambilRuteOSRM(titikRute); const roadCoords=ruteWaypoints.geometry.coordinates.map(c=>[c[1],c[0]]); if(roadCoords.length) L.polyline(roadCoords,{color:'#1e40af',weight:4,opacity:.85}).addTo(map); else L.polyline(titikRute,{color:'#1e40af',weight:3,dashArray:'6,6'}).addTo(map); }
    catch(err) { L.polyline(titikRute,{color:'#1e40af',weight:3,opacity:.6,dashArray:'6,6'}).addTo(map); }
  } else if (pakaiTol && ghPath) {
    const coords = ghPathKeLatLng(ghPath);
    if (coords.length) L.polyline(coords, {color:'#059669', weight:5, opacity:0.9}).addTo(map).bindPopup('<b>⭐ Jalur tol</b>');
    if (ghPathNoToll) { const c2 = ghPathKeLatLng(ghPathNoToll); if (c2.length) L.polyline(c2, {color:'#94a3b8', weight:2, opacity:0.5, dashArray:'5,5'}).addTo(map); }
  } else if (pakaiOSRM) {
    try {
      const rute = await ambilRuteOSRM(titikRute);
      const coords = rute.geometry.coordinates.map(c => [c[1], c[0]]);
      L.polyline(coords, {color:'#1e40af', weight:4, opacity:0.8}).addTo(map);
    } catch (err) { L.polyline(titikRute, {color:'#1e40af', weight:3, opacity:0.6, dashArray:'6,6'}).addTo(map); }
  } else L.polyline(titikRute, {color:'#94a3b8', weight:3, opacity:0.6, dashArray:'6,6'}).addTo(map);

  map.fitBounds(L.latLngBounds(titikRute), {padding:[30,30]});
  setTimeout(() => { if (map) { map.invalidateSize(); map.fitBounds(L.latLngBounds(titikRute), {padding:[30,30]}); } }, 300);
}
async function renderPetaHasil(data) { if (!data) return; await gambarPeta(data.pakaiOSRM, data.gLat, data.gLon, data.urutan, data.toko, data.ghPath, data.pakaiTol, data.firstIdx, data.pakaiFirst, data.ghPathNoToll); }

/* ============================================================
   JALUR BARU
============================================================ */
function simpanJalurBaru() { try { localStorage.setItem(JALUR_KEY, JSON.stringify(daftarJalurBaru)); } catch(e) { showToast('⚠️ Gagal simpan jalur','warn'); } }
function muatJalurBaru() { try { const raw = localStorage.getItem(JALUR_KEY); if (raw) daftarJalurBaru = JSON.parse(raw) || []; } catch(e) { daftarJalurBaru = []; } }
function simpanRuteManual() { try { localStorage.setItem(MANUAL_KEY, JSON.stringify({toko:tokoManual, rute:ruteManual})); } catch(e) {} }
function muatRuteManual() { try { const raw = localStorage.getItem(MANUAL_KEY); if (raw) { const p = JSON.parse(raw); tokoManual = p.toko || []; ruteManual = p.rute || []; } } catch(e) { tokoManual = []; ruteManual = []; } }

function renderJalurList() {
  const list = document.getElementById('jalurList');
  const badge = document.getElementById('jalurCountBadge');
  if (!list) return;
  badge.textContent = `${daftarJalurBaru.length} jalur`;
  if (!daftarJalurBaru.length) {
    list.innerHTML = '<div class="empty-state" style="padding:40px 20px;"><div class="icon">🛣️</div><h3>Belum ada jalur baru</h3><p>Klik "Hitung Rute & Buat Jalur Baru" di halaman Optimasi Rute.</p></div>';
    return;
  }
  list.innerHTML = daftarJalurBaru.map(j => {
    const tgl = new Date(j.tanggal).toLocaleString('id-ID');
    const stat = j.stat || {};
    const tolBadge = j.pakaiTol ? '<span class="badge badge-tol">⭐ TOL</span>' : '';
    return `<div class="route-item">
      <div class="ri-meta">
        <div class="ri-title">🛣️ ${escapeHtml(j.nama)} ${tolBadge} <span class="badge ${j.isStreet?'badge-street':'badge-straight'}">${j.isStreet?'✓ jalan':'⚠ garis lurus'}</span></div>
        <div class="ri-sub">${tgl} · ${stat.jarakKm?stat.jarakKm.toFixed(2):'-'} km · ${stat.jumlahToko||'-'} toko · ${stat.jumlahHari||1} hari</div>
        <div class="ri-sub">${stat.jamBerangkat||'-'} → ${stat.jamKembali||'-'} · BBM Rp ${(stat.biayaBBM||0).toLocaleString('id-ID')}</div>
      </div>
      <div class="ri-actions">
        <button class="btn btn-primary btn-sm" onclick="lihatJalur('${j.id}')">👁️ Lihat</button>
        <button class="btn btn-success btn-sm" onclick="animasiJalur('${j.id}')">🎬 Animasi</button>
        <button class="btn btn-danger btn-sm" onclick="hapusJalur('${j.id}')">🗑️</button>
      </div>
    </div>`;
  }).join('');
}
function lihatJalur(id) { const j = daftarJalurBaru.find(x => x.id === id); if (!j) return; switchPage('jalur'); setTimeout(() => { renderMapJalur(j); document.getElementById('jalurPreviewBadge').textContent = j.nama; if (mapJalur) mapJalur.invalidateSize(); }, 200); }
function hapusJalur(id) { if (!confirm('Hapus jalur baru ini?')) return; daftarJalurBaru = daftarJalurBaru.filter(j => j.id !== id); simpanJalurBaru(); renderJalurList(); updateJalurCount(); updateExportSelect(); updateAnimSelect(); showToast('🗑️ Jalur dihapus','info'); }
function renderMapJalur(j) {
  if (mapJalur) mapJalur.remove();
  const center = j.pabrik || {lat:-6.2, lon:106.8};
  mapJalur = L.map('mapJalur').setView([center.lat, center.lon], 12);
  initMapBase(mapJalur);
  if (j.geometry && j.geometry.length) L.polyline(j.geometry, { color: j.isStreet ? '#7c3aed' : '#a855f7', weight: j.isStreet ? 5 : 3, opacity: j.isStreet ? 0.9 : 0.6, dashArray: j.isStreet ? null : '8,6' }).addTo(mapJalur).bindPopup(`<b>${escapeHtml(j.nama)}</b>`);
  if (j.pabrik) L.marker([j.pabrik.lat, j.pabrik.lon], {icon:L.divIcon({html:'<div style="background:#d97706;color:#fff;padding:6px 10px;border-radius:7px;font-weight:bold;border:2px solid #fff;font-size:12px;">🏭</div>', className:'', iconSize:[42,30], iconAnchor:[21,15]})}).addTo(mapJalur).bindPopup('<b>🏭 Pabrik</b>');
  (j.urutanToko || []).forEach((t, i) => L.marker([t.lat, t.lon], {icon:L.divIcon({html:`<div style="background:#059669;color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;border:2px solid #fff;">${i+1}</div>`, className:'', iconSize:[28,28], iconAnchor:[14,14]})}).addTo(mapJalur).bindPopup(`<b>${i+1}. ${escapeHtml(t.nama)}</b>${t.jamRequest?'<br>📦 Request: '+t.jamRequest:''}`));
  const bounds = [];
  if (j.geometry) j.geometry.forEach(c => bounds.push(c));
  if (j.pabrik) bounds.push([j.pabrik.lat, j.pabrik.lon]);
  if (bounds.length) mapJalur.fitBounds(L.latLngBounds(bounds), {padding:[30,30]});
  setTimeout(() => { if (mapJalur) mapJalur.invalidateSize(); }, 200);
}
function updateJalurCount() { const el = document.getElementById('navJalurCount'); if (!el) return; if (daftarJalurBaru.length > 0) { el.style.display = 'inline-block'; el.textContent = daftarJalurBaru.length; } else el.style.display = 'none'; }
function updateExportSelect() { const sel = document.getElementById('exportJalurSelect'); if (!sel) return; sel.innerHTML = ''; if (!daftarJalurBaru.length) { sel.innerHTML = '<option value="">— Belum ada jalur —</option>'; return; } daftarJalurBaru.forEach(j => { const opt = document.createElement('option'); opt.value = j.id; opt.textContent = `${j.nama} (${new Date(j.tanggal).toLocaleDateString('id-ID')})`; sel.appendChild(opt); }); }

