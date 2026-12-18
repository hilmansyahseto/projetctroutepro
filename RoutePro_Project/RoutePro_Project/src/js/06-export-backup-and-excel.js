/* ============================================================
   EXPORT KML / GeoJSON
============================================================ */
document.getElementById('btnExportKML').addEventListener('click', () => {
  const id = document.getElementById('exportJalurSelect').value;
  const j = daftarJalurBaru.find(x => x.id === id);
  if (!j) { showToast('⚠️ Pilih jalur dulu','warn'); return; }
  let kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n  <name>${escapeXML(j.nama)}</name>\n  <Style id="tokoStyle"><IconStyle><color>ff0a7d33</color><scale>1.1</scale></IconStyle></Style>\n  <Style id="pabrikStyle"><IconStyle><color>ffef6c00</color><scale>1.2</scale></IconStyle></Style>\n  <Style id="ruteStyle"><LineStyle><color>ff7c3aed</color><width>5</width></LineStyle></Style>\n`;
  if (j.pabrik) kml += `  <Placemark><name>🏭 Pabrik</name><styleUrl>#pabrikStyle</styleUrl><Point><coordinates>${j.pabrik.lon},${j.pabrik.lat},0</coordinates></Point></Placemark>\n`;
  (j.urutanToko||[]).forEach((t,i) => { kml += `  <Placemark><name>${i+1}. ${escapeXML(t.nama)}</name><styleUrl>#tokoStyle</styleUrl><Point><coordinates>${t.lon},${t.lat},0</coordinates></Point></Placemark>\n`; });
  if (j.geometry && j.geometry.length) { const coordsStr = j.geometry.map(c => `${c[1]},${c[0]},0`).join(' '); kml += `  <Placemark><name>${escapeXML(j.nama)}</name><styleUrl>#ruteStyle</styleUrl><LineString><tessellate>1</tessellate><coordinates>${coordsStr}</coordinates></LineString></Placemark>\n`; }
  kml += `</Document></kml>`;
  downloadFile(`jalur-baru-${j.id}.kml`, kml, 'application/vnd.google-earth.kml+xml');
  showToast('⬇️ KML diunduh','success');
});
document.getElementById('btnExportGeoJSON').addEventListener('click', () => {
  const id = document.getElementById('exportJalurSelect').value;
  const j = daftarJalurBaru.find(x => x.id === id);
  if (!j) { showToast('⚠️ Pilih jalur dulu','warn'); return; }
  const features = [];
  if (j.pabrik) features.push({type:'Feature', geometry:{type:'Point', coordinates:[j.pabrik.lon,j.pabrik.lat]}, properties:{nama:'Pabrik', tipe:'pabrik'}});
  (j.urutanToko||[]).forEach((t,i) => features.push({type:'Feature', geometry:{type:'Point', coordinates:[t.lon,t.lat]}, properties:{nama:t.nama, urutan:i+1, jamRequest:t.jamRequest||'', tipe:'toko'}}));
  if (j.geometry && j.geometry.length) features.push({type:'Feature', geometry:{type:'LineString', coordinates:j.geometry.map(c => [c[1],c[0]])}, properties:{nama:j.nama, jarak_km:(j.stat?.jarakKm||0).toFixed(2), isStreet:j.isStreet, jumlahToko:j.stat?.jumlahToko||0, jumlahHari:j.stat?.jumlahHari||1, tipe:'rute'}});
  downloadFile(`jalur-baru-${j.id}.geojson`, JSON.stringify({type:'FeatureCollection', features}, null, 2), 'application/geo+json');
  showToast('⬇️ GeoJSON diunduh','success');
});

/* ============================================================
   BACKUP / RESTORE
============================================================ */
document.getElementById('btnExportJSON').addEventListener('click', () => {
  const backup = {
    version: 1, savedAt: new Date().toISOString(),
    config: { gudang: {lat:document.getElementById('gudangLat').value, lon:document.getElementById('gudangLon').value}, jamMulai: document.getElementById('jamMulai').value, jamSelesai: document.getElementById('jamSelesai').value, jamBerangkat: document.getElementById('jamBerangkat').value, istirahatSetelahJam: document.getElementById('istirahatSetelahJam').value, paramKecepatan: document.getElementById('paramKecepatan').value, paramBongkar: document.getElementById('paramBongkar').value, paramIstirahat: document.getElementById('paramIstirahat').value, paramPersiapan: document.getElementById('paramPersiapan').value, paramKonsumsiBBM: document.getElementById('paramKonsumsiBBM').value, paramHargaBBM: document.getElementById('paramHargaBBM').value, pakaiTol: document.getElementById('pakaiTol').checked, pakaiFirst: document.getElementById('pakaiFirst').checked, pakaiReqJam: document.getElementById('pakaiReqJam').checked, modeRute: ambilModeRute() },
    dataToko, jamRequestData, customRestStops, daftarJalurBaru, ruteManual, tokoManual, gpsPoints: gpsState.points, gpsFileName: gpsState.fileName
  };
  downloadFile(`backup-routepro-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(backup, null, 2), 'application/json');
  showToast('💾 Backup tersimpan','success');
});
document.getElementById('importJSONFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!confirm('Ini akan MENGGANTI semua data saat ini. Lanjutkan?')) return;
      if (parsed.dataToko) dataToko = parsed.dataToko;
      if (parsed.jamRequestData) jamRequestData = parsed.jamRequestData;
      if (Array.isArray(parsed.customRestStops)) { customRestStops = parsed.customRestStops; renderRestStopInputs(); }
      if (parsed.daftarJalurBaru) daftarJalurBaru = parsed.daftarJalurBaru;
      if (parsed.ruteManual) ruteManual = parsed.ruteManual;
      if (parsed.tokoManual) tokoManual = parsed.tokoManual;
      if (parsed.gpsPoints) { gpsState.points = parsed.gpsPoints; gpsState.fileName = parsed.gpsFileName || 'restored'; }
      if (parsed.config) {
        const cfg = parsed.config;
        const set = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
        if (cfg.gudang) { set('gudangLat', cfg.gudang.lat); set('gudangLon', cfg.gudang.lon); }
        ['jamMulai','jamSelesai','jamBerangkat','istirahatSetelahJam','paramKecepatan','paramBongkar','paramIstirahat','paramPersiapan','paramKonsumsiBBM','paramHargaBBM'].forEach(k => set(k, cfg[k]));
        if (cfg.pakaiTol) document.getElementById('pakaiTol').checked = true;
        if (cfg.pakaiFirst) document.getElementById('pakaiFirst').checked = true;
        if (cfg.pakaiReqJam) document.getElementById('pakaiReqJam').checked = true;
        if (cfg.modeRute) document.querySelectorAll('input[name="modeRute"]').forEach(r => r.checked = (r.value === cfg.modeRute));
      }
      simpanJalurBaru(); simpanRuteManual();
      renderJalurList(); updateJalurCount(); updateExportSelect(); updateAnimSelect(); renderManage();
      if (gpsState.points.length) { gpsDrawRoute(); document.getElementById('gpsUploadCard').classList.add('hidden'); document.getElementById('gpsControlCard').classList.remove('hidden'); document.getElementById('gpsStatsCard').classList.remove('hidden'); gpsUpdateStats(); }
      showToast('✅ Data berhasil di-import','success');
    } catch(err) { showToast('❌ Gagal import: ' + err.message,'error'); }
  };
  reader.readAsText(file);
  e.target.value = '';
});

/* ============================================================
   DOWNLOAD EXCEL
============================================================ */
document.getElementById('btnDownload').addEventListener('click', function() {
  if (!hasilRute.length || !rincianWaktu || !bbmRincian) { showToast('⚠️ Belum ada hasil','warn'); return; }
  const wb = XLSX.utils.book_new();
  const ruteData = [['No','Nama Toko','Dari','Ke','Jam Request','Estimasi Jam Sampai','Estimasi Berangkat','Jarak (km)','Latitude','Longitude']];
  hasilRute.forEach((r,i) => ruteData.push([i+1, r.tipe==='toko'?r.ke:(r.tipe==='pabrik'?'🏭 Pabrik':r.ke), r.dari, r.ke, r.jamRequest||'', menitKeHHMMDenganHari(r.jamSampai), (i===0?(rincianWaktu.estimasiBerangkatStr||rincianWaktu.jamBerangkatStr):''), parseFloat(r.jarak.toFixed(2)), r.lat, r.lon]));
  const wsRute = XLSX.utils.aoa_to_sheet(ruteData);
  wsRute['!cols'] = [{wch:6},{wch:30},{wch:25},{wch:25},{wch:12},{wch:20},{wch:20},{wch:12},{wch:14},{wch:14}];
  XLSX.utils.book_append_sheet(wb, wsRute, 'Rute');
  const detailData = [['DETAIL WAKTU'], [`Dibuat: ${new Date().toLocaleString('id-ID')}`], [`Mode: ${rincianWaktu.modeLabel}`], [`Tol: ${rincianWaktu.pakaiTol?'YA':'TIDAK'}`], [`Jam Berangkat: ${rincianWaktu.jamBerangkatStr}${rincianWaktu.dimundurkan?' (dimundurkan dari '+rincianWaktu.jamBerangkatAsliStr+')':''}`], []];
  detailData.push(['No','Dari','Ke','Jarak (km)','Waktu','Kumulatif','Jam Request','Jam Sampai','Hari']);
  hasilRute.forEach((r,i) => detailData.push([i+1, r.dari, r.ke, parseFloat(r.jarak.toFixed(2)), formatDurasi(r.durasi), formatDurasi(r.kumulatifDetik), r.jamRequest||'', menitKeHHMMDenganHari(r.jamSampai), r.hari||1]));
  detailData.push([], ['RINGKASAN'], ['Total Jarak', `${rincianWaktu.totalDist.toFixed(2)} km`], ['Total Waktu', formatDurasi(rincianWaktu.total)], ['Jumlah Toko', rincianWaktu.jumlahToko], ['Jumlah Hari', rincianWaktu.jumlahHari]);
  const wsDetail = XLSX.utils.aoa_to_sheet(detailData);
  wsDetail['!cols'] = [{wch:6},{wch:25},{wch:30},{wch:12},{wch:12},{wch:12},{wch:12},{wch:20},{wch:8}];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail Waktu');
  const reqData = [['DAFTAR REQUEST JAM'], [`Dibuat: ${new Date().toLocaleString('id-ID')}`], [], ['Request Awal', rincianWaktu.reqPalingAwalStr||'-'], ['Estimasi Berangkat', rincianWaktu.estimasiBerangkatStr||'-'], [], ['Urutan','Nama Toko','Jam Request','Jam Sampai','Selisih','Status']];
  rincianWaktu.reqJamList.forEach(r => { const s = r.selisihMenit; reqData.push([r.urutan, r.nama, r.jamRequest, r.jamSampai, s, s>0?`Tunggu ${s}`:(s<-30?`Terlambat ${Math.abs(s)}`:'Tepat')]); });
  const wsReq = XLSX.utils.aoa_to_sheet(reqData);
  wsReq['!cols'] = [{wch:10},{wch:30},{wch:12},{wch:20},{wch:12},{wch:20}];
  XLSX.utils.book_append_sheet(wb, wsReq, 'Request Jam');
  const bbmData = [['PERHITUNGAN BBM'], [`Dibuat: ${new Date().toLocaleString('id-ID')}`], [], ['Konsumsi', `${bbmRincian.konsumsiBBM} km/L`], ['Harga', `Rp ${bbmRincian.hargaBBM.toLocaleString('id-ID')}`], ['Total Jarak', `${bbmRincian.totalJarakKm.toFixed(2)} km`], ['Kebutuhan', `${bbmRincian.literBBM.toFixed(2)} L`], ['TOTAL BIAYA', `Rp ${bbmRincian.biayaBBM.toLocaleString('id-ID')}`]];
  const wsBBM = XLSX.utils.aoa_to_sheet(bbmData);
  wsBBM['!cols'] = [{wch:25},{wch:30}];
  XLSX.utils.book_append_sheet(wb, wsBBM, 'BBM');
  const jalurData = [['JALUR BARU TERSIMPAN'], [`Total: ${daftarJalurBaru.length} jalur`], [], ['Nama','Tanggal','Jarak (km)','Toko','Hari','Geometri']];
  daftarJalurBaru.forEach(j => jalurData.push([j.nama, new Date(j.tanggal).toLocaleString('id-ID'), (j.stat?.jarakKm||0).toFixed(2), j.stat?.jumlahToko||0, j.stat?.jumlahHari||1, j.isStreet?'jalan':'garis lurus']));
  const wsJalur = XLSX.utils.aoa_to_sheet(jalurData);
  wsJalur['!cols'] = [{wch:35},{wch:25},{wch:12},{wch:8},{wch:8},{wch:15}];
  XLSX.utils.book_append_sheet(wb, wsJalur, 'Jalur Baru');
  XLSX.writeFile(wb, `rute-engkel-${new Date().toISOString().slice(0,10)}.xlsx`);
  showToast('⬇️ Excel 5 sheet diunduh','success');
});

