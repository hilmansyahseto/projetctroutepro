/* ============================================================
   GPS ROUTE VIEWER
============================================================ */
function gpsInitMap() {
  const mapDiv = document.getElementById('gpsMap');
  if (!mapDiv) return;
  if (gpsMap) { gpsMap.remove(); gpsMap = null; }
  gpsMap = L.map(mapDiv, { zoomControl: true }).setView([-7.2, 108.2], 11);
  initMapBase(gpsMap);
}
function gpsBuildPalette() {
  const paletteEl = document.getElementById('gpsPalette');
  if (!paletteEl) return;
  paletteEl.innerHTML = '';
  GPS_PALETTE.forEach(c => {
    const sw = document.createElement('div');
    sw.style.cssText = `width:28px;height:28px;border-radius:6px;cursor:pointer;background:${c};border:2px solid ${c === gpsState.color ? 'var(--primary)' : '#fff'};box-shadow:0 0 0 1px rgba(0,0,0,.1);transition:transform .15s;`;
    sw.title = c;
    sw.onclick = () => { gpsSetColor(c); document.querySelectorAll('#gpsPalette > div').forEach(s => s.style.borderColor = '#fff'); sw.style.borderColor = 'var(--primary)'; };
    paletteEl.appendChild(sw);
  });
}
function gpsSetColor(hex) { gpsState.color = hex; const picker = document.getElementById('gpsColorPicker'); if (picker) picker.value = hex; gpsUpdatePolylineStyle(); }
function gpsUpdatePolylineStyle() { if (gpsState.polyline) gpsState.polyline.setStyle({ color: gpsState.color, weight: gpsState.lineWidth, opacity: gpsState.lineOpacity }); }

const gpsDropZone = document.getElementById('gpsDropZone');
const gpsFileInput = document.getElementById('gpsFileInput');
gpsDropZone.addEventListener('click', () => gpsFileInput.click());
gpsFileInput.addEventListener('change', e => { if (e.target.files.length) gpsBacaFile(e.target.files[0]); e.target.value = ''; });
['dragover','dragenter'].forEach(ev => gpsDropZone.addEventListener(ev, e => { e.preventDefault(); gpsDropZone.classList.add('dragover'); }));
['dragleave','drop'].forEach(ev => gpsDropZone.addEventListener(ev, e => { e.preventDefault(); gpsDropZone.classList.remove('dragover'); }));
gpsDropZone.addEventListener('drop', e => { if (e.dataTransfer.files.length) gpsBacaFile(e.dataTransfer.files[0]); });
function gpsShowError(msg) { document.getElementById('gpsErrorBox').innerHTML = `<div class="info-box error" style="margin-top:12px;">${msg}</div>`; }

async function gpsBacaFile(file) {
  gpsShowError('');
  showLoading('Membaca file GPS...');
  gpsFileName = file.name; gpsState.fileName = file.name;
  try {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'csv') {
      const text = await file.text();
      const parsed = Papa.parse(text, {header:true, skipEmptyLines:true});
      gpsWorkbook = null; gpsSelectedSheet = null;
      document.getElementById('gpsSheetPicker').classList.add('hidden');
      gpsProsesData(parsed.data, null, file.name);
      return;
    }
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type: 'array', cellDates: true });
    gpsWorkbook = wb; gpsSelectedSheet = wb.SheetNames[0];
    gpsTampilkanSheetPicker(wb.SheetNames);
    showToast(`📋 File memiliki ${wb.SheetNames.length} sheet. Pilih sheet.`, 'info');
  } catch (err) { gpsShowError(err.message || 'Gagal membaca file.'); }
  finally { hideLoading(); }
}
function gpsTampilkanSheetPicker(sheetNames) {
  const picker = document.getElementById('gpsSheetPicker');
  const list = document.getElementById('gpsSheetList');
  list.innerHTML = '';
  sheetNames.forEach((nama, i) => {
    const isSelected = (nama === gpsSelectedSheet);
    const div = document.createElement('label');
    div.className = 'sheet-option' + (isSelected ? ' selected' : '');
    div.innerHTML = `<input type="radio" name="gpsSheetRadio" value="${escapeHtml(nama)}" ${isSelected?'checked':''}><span class="so-name">${i+1}. ${escapeHtml(nama)}</span><span class="so-meta">${isSelected?'dipilih':''}</span>`;
    div.addEventListener('click', () => { gpsSelectedSheet = nama; list.querySelectorAll('.sheet-option').forEach(el => el.classList.remove('selected')); div.classList.add('selected'); list.querySelectorAll('.so-meta').forEach(el => el.textContent = ''); div.querySelector('.so-meta').textContent = 'dipilih'; });
    list.appendChild(div);
  });
  picker.classList.remove('hidden');
  const btnProses = document.getElementById('gpsBtnProsesSheet');
  const newBtn = btnProses.cloneNode(true);
  btnProses.parentNode.replaceChild(newBtn, btnProses);
  newBtn.addEventListener('click', () => {
    if (!gpsWorkbook) return;
    if (!gpsSelectedSheet) { showToast('⚠️ Pilih sheet dulu','warn'); return; }
    const sheet = gpsWorkbook.Sheets[gpsSelectedSheet];
    if (!sheet) { showToast('❌ Sheet tidak ditemukan','error'); return; }
    const rows = XLSX.utils.sheet_to_json(sheet, {defval: '', raw: false});
    gpsProsesData(rows, gpsSelectedSheet, gpsFileName);
    document.getElementById('gpsSheetPicker').classList.add('hidden');
  });
}
function gpsProsesData(rows, sheetName, fileName) {
  try {
    if (!rows.length) throw new Error('Sheet kosong atau tidak ada data.');
    const sample = rows[0];
    const keys = Object.keys(sample);
    const findKey = (candidates) => keys.find(k => candidates.includes(k.toLowerCase().trim()));
    const latKey = findKey(['lat','latitude','lintang']);
    const lonKey = findKey(['lon','lng','long','longitude','bujur']);
    const timeKey = findKey(['gps_time','time','waktu','timestamp','datetime']);
    const addrKey = findKey(['address','alamat','lokasi','loc']);
    const speedKey = findKey(['speed','kecepatan']);
    if (!latKey || !lonKey) throw new Error('Kolom <b>lat</b> dan <b>lon</b> tidak ditemukan.');
    const points = [];
    rows.forEach(r => {
      const lat = parseFloat(String(r[latKey]).replace(',', '.'));
      const lon = parseFloat(String(r[lonKey]).replace(',', '.'));
      if (!isNaN(lat) && !isNaN(lon)) points.push({ lat, lon, time: timeKey ? String(r[timeKey]) : '', address: addrKey ? String(r[addrKey]) : '', speed: speedKey ? String(r[speedKey]) : '' });
    });
    if (points.length < 2) throw new Error('Butuh minimal 2 titik dengan koordinat valid.');
    gpsState.points = points;
    if (!gpsMap) gpsInitMap();
    gpsDrawRoute();
    document.getElementById('gpsUploadCard').classList.add('hidden');
    document.getElementById('gpsControlCard').classList.remove('hidden');
    document.getElementById('gpsStatsCard').classList.remove('hidden');
    document.getElementById('gpsFileInfo').innerHTML = `<div class="file-info"><div class="fi-icon">📍</div><div class="fi-text"><div class="fi-name">${escapeHtml(fileName)}${sheetName?' · '+sheetName:''}</div><div class="fi-meta">${points.length} titik · Sheet: ${sheetName||'(CSV)'}</div></div></div>`;
    gpsUpdateStats();
    showToast(`📍 ${points.length} titik GPS dimuat`, 'success');
    setTimeout(() => { if (gpsMap) gpsMap.invalidateSize(); }, 150);
  } catch (err) { gpsShowError(err.message || 'Gagal memproses sheet.'); }
}
function gpsClearMap() {
  if (!gpsMap) return;
  if (gpsState.polyline) { gpsMap.removeLayer(gpsState.polyline); gpsState.polyline = null; }
  if (gpsState.markerLayer) { gpsMap.removeLayer(gpsState.markerLayer); gpsState.markerLayer = null; }
  if (gpsState.heatLayer) { gpsMap.removeLayer(gpsState.heatLayer); gpsState.heatLayer = null; }
  if (gpsState.arrowLayer) { gpsMap.removeLayer(gpsState.arrowLayer); gpsState.arrowLayer = null; }
  if (gpsState.startEndLayer) { gpsMap.removeLayer(gpsState.startEndLayer); gpsState.startEndLayer = null; }
}
function gpsDrawRoute() {
  if (!gpsMap) gpsInitMap();
  if (!gpsMap) return;
  gpsClearMap();
  const points = gpsState.points;
  if (!points.length) return;
  const latlngs = points.map(p => [p.lat, p.lon]);
  gpsState.polyline = L.polyline(latlngs, { color: gpsState.color, weight: gpsState.lineWidth, opacity: gpsState.lineOpacity, smoothFactor: 1 }).addTo(gpsMap);
  if (document.getElementById('gpsChkMarkers').checked) {
    gpsState.markerLayer = L.layerGroup();
    const step = Math.max(1, Math.floor(points.length / 40));
    for (let i = 0; i < points.length; i += step) {
      const p = points[i];
      L.circleMarker([p.lat, p.lon], { radius: 3, fillColor: '#fff', color: gpsState.color, weight: 1.5, fillOpacity: 0.9 }).bindPopup(`<b>${p.time || '—'}</b><br>${p.address || ''}<br>${p.speed ? '🚗 ' + p.speed : ''}`).addTo(gpsState.markerLayer);
    }
    gpsState.markerLayer.addTo(gpsMap);
  }
  if (document.getElementById('gpsChkStartEnd').checked) {
    gpsState.startEndLayer = L.layerGroup();
    L.circleMarker(latlngs[0], { radius: 9, fillColor: '#059669', color: '#fff', weight: 2.5, fillOpacity: 1 }).addTo(gpsState.startEndLayer).bindPopup(`<b>🚩 Titik Awal</b><br>${points[0].time}<br>${points[0].address}`);
    L.circleMarker(latlngs[latlngs.length - 1], { radius: 9, fillColor: '#dc2626', color: '#fff', weight: 2.5, fillOpacity: 1 }).addTo(gpsState.startEndLayer).bindPopup(`<b>🏁 Titik Akhir</b><br>${points[points.length - 1].time}<br>${points[points.length - 1].address}`);
    gpsState.startEndLayer.addTo(gpsMap);
  }
  if (document.getElementById('gpsChkHeat').checked) {
    gpsState.heatLayer = L.layerGroup();
    const step = Math.max(1, Math.floor(points.length / 60));
    for (let i = 0; i < points.length; i += step) { const p = points[i]; L.circleMarker([p.lat, p.lon], { radius: 18, stroke: false, fillColor: gpsState.color, fillOpacity: 0.10 }).addTo(gpsState.heatLayer); }
    gpsState.heatLayer.addTo(gpsMap);
  }
  if (document.getElementById('gpsChkArrows').checked) {
    gpsState.arrowLayer = L.layerGroup();
    const step = Math.max(2, Math.floor(points.length / 20));
    for (let i = step; i < points.length; i += step) {
      const prev = points[i - step], cur = points[i];
      if (prev.lat === cur.lat && prev.lon === cur.lon) continue;
      const bearing = gpsBearingBetween(prev.lat, prev.lon, cur.lat, cur.lon);
      const icon = L.divIcon({ className: '', html: `<div style="transform:rotate(${bearing}deg);color:${gpsState.color};font-size:16px;line-height:1;">➤</div>`, iconSize: [16, 16], iconAnchor: [8, 8] });
      L.marker([cur.lat, cur.lon], { icon }).addTo(gpsState.arrowLayer);
    }
    gpsState.arrowLayer.addTo(gpsMap);
  }
  gpsMap.fitBounds(L.latLngBounds(latlngs), { padding: [30, 30] });
  const badge = document.getElementById('gpsMapBadge');
  if (badge) badge.textContent = `${points.length} titik`;
}
function gpsUpdateStats() {
  const pts = gpsState.points;
  if (!pts.length) return;
  let totalDist = 0;
  for (let i = 1; i < pts.length; i++) totalDist += haversine(pts[i-1].lat, pts[i-1].lon, pts[i].lat, pts[i].lon);
  let durationStr = '—';
  const t0 = gpsParseTime(pts[0].time), t1 = gpsParseTime(pts[pts.length - 1].time);
  if (t0 && t1) durationStr = gpsFormatDuration((t1 - t0) / 1000);
  document.getElementById('gpsStatsBox').innerHTML = `
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);">📄 File</span><span style="font-weight:600;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(gpsState.fileName)}</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);">📍 Jumlah Titik</span><span style="font-weight:600;">${pts.length.toLocaleString('id-ID')}</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);">📏 Total Jarak</span><span style="font-weight:600;color:var(--primary);">${gpsFormatDist(totalDist)}</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);">⏱️ Durasi</span><span style="font-weight:600;">${durationStr}</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--muted);">🕐 Mulai</span><span style="font-weight:600;">${pts[0].time || '—'}</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:6px 0;"><span style="color:var(--muted);">🕐 Selesai</span><span style="font-weight:600;">${pts[pts.length - 1].time || '—'}</span></div>`;
}
function gpsBearingBetween(lat1, lon1, lat2, lon2) {
  const toRad = d => d * Math.PI / 180;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
function gpsFormatDist(m) { return m >= 1000 ? (m/1000).toFixed(2) + ' km' : Math.round(m) + ' m'; }
function gpsFormatDuration(sec) { const d = Math.floor(sec / 86400); const h = Math.floor((sec % 86400) / 3600); const m = Math.floor((sec % 3600) / 60); const parts = []; if (d) parts.push(d + ' hari'); if (h) parts.push(h + ' jam'); if (m) parts.push(m + ' menit'); return parts.join(' ') || '< 1 menit'; }
function gpsParseTime(str) {
  if (!str) return null;
  const m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2}):(\d{2})/);
  if (m) { const [, dd, mm, yy, HH, MM, SS] = m; const year = yy.length === 2 ? 2000 + parseInt(yy) : parseInt(yy); return new Date(year, parseInt(mm)-1, parseInt(dd), parseInt(HH), parseInt(MM), parseInt(SS)); }
  const d = new Date(str); return isNaN(d.getTime()) ? null : d;
}

gpsBuildPalette();
document.getElementById('gpsColorPicker').addEventListener('input', e => { gpsSetColor(e.target.value); document.querySelectorAll('#gpsPalette > div').forEach(s => s.style.borderColor = '#fff'); });
document.getElementById('gpsLineWidth').addEventListener('input', e => { gpsState.lineWidth = parseInt(e.target.value); document.getElementById('gpsLineWidthVal').textContent = gpsState.lineWidth; gpsUpdatePolylineStyle(); });
document.getElementById('gpsLineOpacity').addEventListener('input', e => { gpsState.lineOpacity = parseInt(e.target.value) / 100; document.getElementById('gpsLineOpacityVal').textContent = e.target.value + '%'; gpsUpdatePolylineStyle(); });
['gpsChkMarkers','gpsChkHeat','gpsChkArrows','gpsChkStartEnd'].forEach(id => document.getElementById(id).addEventListener('change', () => { if (gpsState.points.length >= 2) gpsDrawRoute(); }));

document.getElementById('gpsBtnClearData').addEventListener('click', () => {
  if (!confirm('Bersihkan semua data GPS dan mulai dari awal?\n\nSemua file, titik GPS, dan pengaturan tampilan akan di-reset.')) return;
  gpsFileInput.value = '';
  gpsClearMap();
  gpsState.points = []; gpsState.fileName = ''; gpsState.color = '#2E86C1'; gpsState.lineWidth = 4; gpsState.lineOpacity = 0.8;
  gpsWorkbook = null; gpsSelectedSheet = null; gpsFileName = '';
  document.getElementById('gpsUploadCard').classList.remove('hidden');
  document.getElementById('gpsControlCard').classList.add('hidden');
  document.getElementById('gpsStatsCard').classList.add('hidden');
  document.getElementById('gpsSheetPicker').classList.add('hidden');
  document.getElementById('gpsFileInfo').innerHTML = '';
  document.getElementById('gpsErrorBox').innerHTML = '';
  document.getElementById('gpsMapBadge').textContent = '—';
  document.getElementById('gpsColorPicker').value = '#2E86C1';
  document.getElementById('gpsLineWidth').value = '4'; document.getElementById('gpsLineWidthVal').textContent = '4';
  document.getElementById('gpsLineOpacity').value = '80'; document.getElementById('gpsLineOpacityVal').textContent = '80%';
  document.getElementById('gpsChkMarkers').checked = true;
  document.getElementById('gpsChkHeat').checked = true;
  document.getElementById('gpsChkArrows').checked = true;
  document.getElementById('gpsChkStartEnd').checked = true;
  gpsBuildPalette();
  if (gpsMap) { gpsMap.remove(); gpsMap = null; }
  gpsInitMap();
  showToast('🗑️ Data GPS dibersihkan — siap import file baru', 'success');
});
document.getElementById('gpsBtnKml').addEventListener('click', () => {
  if (!gpsState.points.length) return;
  const kml = gpsBuildKML(gpsState.points, gpsState.color, gpsState.lineWidth);
  const base = gpsState.fileName.replace(/\.(xlsx|xls|csv)$/i, '') || 'route';
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
  downloadFile(`${base}_${stamp}.kml`, kml, 'application/vnd.google-earth.kml+xml');
  showToast('⬇️ KML GPS diunduh', 'success');
});
function gpsBuildKML(points, colorHex, widthPx) {
  const hex = colorHex.replace('#', '');
  const r = hex.substring(0, 2), g = hex.substring(2, 4), b = hex.substring(4, 6);
  const kmlColor = `ff${b}${g}${r}`.toLowerCase();
  const kmlLineWidth = Math.max(1, Math.round(widthPx));
  const coords = points.map(p => `${p.lon},${p.lat},0`).join('\n            ');
  const placemarks = points.map((p, i) => {
    const isFirst = i === 0, isLast = i === points.length - 1;
    if (!isFirst && !isLast) return '';
    const label = isFirst ? 'Titik Awal' : 'Titik Akhir';
    return `\n    <Placemark>\n      <name>${escapeXML(label)}</name>\n      <description>${escapeXML(p.time + '\n' + p.address)}</description>\n      <styleUrl>#${isFirst ? 'startStyle' : 'endStyle'}</styleUrl>\n      <Point><coordinates>${p.lon},${p.lat},0</coordinates></Point>\n    </Placemark>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>Rute GPS</name>\n    <description>Diekspor dari RoutePro — ${new Date().toISOString()}</description>\n    <Style id="routeStyle"><LineStyle><color>${kmlColor}</color><width>${kmlLineWidth}</width></LineStyle></Style>\n    <Style id="startStyle"><IconStyle><color>ff00ff00</color><scale>1.2</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/grn-circle.png</href></Icon></IconStyle></Style>\n    <Style id="endStyle"><IconStyle><color>ff0000ff</color><scale>1.2</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/red-circle.png</href></Icon></IconStyle></Style>\n    <Placemark>\n      <name>Jalur Perjalanan</name>\n      <styleUrl>#routeStyle</styleUrl>\n      <LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>\n            ${coords}\n        </coordinates></LineString>\n    </Placemark>\n    ${placemarks}\n  </Document>\n</kml>`;
}

