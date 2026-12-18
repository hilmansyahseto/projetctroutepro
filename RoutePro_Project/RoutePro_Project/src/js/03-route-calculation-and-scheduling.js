/* ============================================================
   HITUNG RUTE UTAMA
============================================================ */
document.getElementById('btnHitung').addEventListener('click', async function() {
  const namaK = document.getElementById('colNama').value;
  const latK = document.getElementById('colLat').value;
  const lonK = document.getElementById('colLon').value;
  const gLat = parseFloat(document.getElementById('gudangLat').value);
  const gLon = parseFloat(document.getElementById('gudangLon').value);
  const kecepatanEngkel = parseFloat(document.getElementById('paramKecepatan').value);
  const bongkarPerTokoMenit = parseFloat(document.getElementById('paramBongkar').value);
  const istirahatMenit = parseFloat(document.getElementById('paramIstirahat').value);
  const persiapanMenit = parseFloat(document.getElementById('paramPersiapan').value);
  const konsumsiBBM = parseFloat(document.getElementById('paramKonsumsiBBM').value);
  const hargaBBM = parseFloat(document.getElementById('paramHargaBBM').value);
  const pakaiTol = document.getElementById('pakaiTol').checked;
  const ghApiKey = document.getElementById('ghApiKey').value.trim();
  const kecepatanTol = parseFloat(document.getElementById('paramKecepatanTol').value);
  const biayaTolPerKm = parseFloat(document.getElementById('paramBiayaTol').value);
  const gerbangTolMenit = parseFloat(document.getElementById('paramGerbangTol').value);
  const modeRute = ambilModeRute();
  const jamMulaiStr = document.getElementById('jamMulai').value;
  const jamMulaiMenit = parseJamKeMenit(jamMulaiStr);
  const jamSelesaiStr = document.getElementById('jamSelesai').value;
  const jamSelesaiMenit = parseJamKeMenit(jamSelesaiStr);
  const jamBerangkatStr = document.getElementById('jamBerangkat').value;
  const jamBerangkatMenit = parseJamKeMenit(jamBerangkatStr);
  const istirahatSetelahJam = parseFloat(document.getElementById('istirahatSetelahJam').value);
  const pakaiFirst = document.getElementById('pakaiFirst').checked;
  const pakaiReqJam = document.getElementById('pakaiReqJam').checked;

  const statusEl = document.getElementById('hitungStatus');
  const btn = document.getElementById('btnHitung');
  const progressWrap = document.getElementById('progressWrap');
  const progressBar = document.getElementById('progressBar');

  if (!dataToko.length) { statusEl.innerHTML = '<div class="info-box error">❌ Upload data toko dulu</div>'; showToast('❌ Belum ada data toko','error'); return; }
  if (isNaN(gLat)||isNaN(gLon)) { statusEl.innerHTML = '<div class="info-box error">❌ Koordinat pabrik tidak valid</div>'; return; }
  if (isNaN(kecepatanEngkel)||kecepatanEngkel<=0) { statusEl.innerHTML = '<div class="info-box error">❌ Kecepatan tidak valid</div>'; return; }
  if ([bongkarPerTokoMenit,istirahatMenit,persiapanMenit].some(v => isNaN(v)||v<0)) { statusEl.innerHTML = '<div class="info-box error">❌ Parameter waktu tidak valid</div>'; return; }
  if (isNaN(konsumsiBBM)||konsumsiBBM<=0||isNaN(hargaBBM)||hargaBBM<0) { statusEl.innerHTML = '<div class="info-box error">❌ Parameter BBM tidak valid</div>'; return; }
  if (pakaiTol && (isNaN(kecepatanTol)||kecepatanTol<=0||isNaN(biayaTolPerKm)||biayaTolPerKm<0||isNaN(gerbangTolMenit)||gerbangTolMenit<0)) { statusEl.innerHTML = '<div class="info-box error">❌ Parameter tol tidak valid</div>'; return; }
  if (pakaiFirst && !firstTokoTerpilih) { statusEl.innerHTML = '<div class="info-box error">❌ Pilih toko pertama dari daftar dropdown autocomplete</div>'; showToast('⚠️ Pilih toko pertama dari dropdown','warn'); return; }
  if (customRestStops.some(p => !String(p.name||'').trim() || p.lat==='' || p.lon==='' || !Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lon)) || Math.abs(Number(p.lat))>90 || Math.abs(Number(p.lon))>180)) { statusEl.innerHTML = '<div class="info-box error">❌ Lengkapi nama, latitude, dan longitude semua titik istirahat, atau hapus titik yang belum lengkap.</div>'; return; }
  if (jamMulaiMenit===null||jamSelesaiMenit===null||jamBerangkatMenit===null) { statusEl.innerHTML = '<div class="info-box error">❌ Jam tidak valid</div>'; return; }
  if (jamSelesaiMenit <= jamMulaiMenit) { statusEl.innerHTML = '<div class="info-box error">❌ Jam selesai harus > jam mulai</div>'; return; }
  if (isNaN(istirahatSetelahJam)||istirahatSetelahJam<=0) { statusEl.innerHTML = '<div class="info-box error">❌ Istirahat setelah jam tidak valid</div>'; return; }

  const toko = [];
  for (let ri=0; ri<dataToko.length; ri++) {
    const row = dataToko[ri];
    const lat = parseFloat(row[latK]), lon = parseFloat(row[lonK]);
    if (isNaN(lat)||isNaN(lon)) continue;
    toko.push({ nama: String(row[namaK] || '(tanpa nama)').trim(), lat, lon, jamRequest: jamRequestData[ri] || '', sourceRow: ri });
  }
  if (!toko.length) { statusEl.innerHTML = '<div class="info-box error">❌ Tidak ada toko valid</div>'; return; }
  simpanRequest();

  let firstIdx = -1, firstTokoNamaReal = '';
  if (pakaiFirst && firstTokoTerpilih) {
    const normName = v => String(v || '').normalize('NFKC').toLowerCase().replace(/[\s\u00a0]+/g,' ').trim();
    let found = toko.findIndex(t => t.sourceRow === firstTokoTerpilih.sourceRow);
    if (found < 0) found = toko.findIndex(t => Math.abs(t.lat-firstTokoTerpilih.lat) < 1e-7 && Math.abs(t.lon-firstTokoTerpilih.lon) < 1e-7);
    if (found < 0) found = toko.findIndex(t => normName(t.nama) === normName(firstTokoTerpilih.nama));
    if (found === -1) { statusEl.innerHTML = `<div class="info-box error">❌ Toko pertama "${escapeHtml(firstTokoTerpilih.nama)}" tidak dapat dicocokkan. Coba pilih ulang dari daftar toko yang tampil.</div>`; showToast('Toko pertama tidak cocok dengan data terpilih; silakan pilih ulang.','warn'); return; }
    firstIdx = found + 1;
    firstTokoNamaReal = toko[found].nama;
  }

  btn.disabled = true; progressWrap.classList.remove('hidden'); progressBar.style.width = '10%';
  statusEl.innerHTML = '<div class="info-box">🔄 Mengambil matriks jarak & durasi dari OSRM...</div>';
  showLoading('Mengambil matriks jarak & durasi...');
  try {

  const points = [[gLat,gLon], ...toko.map(t => [t.lat, t.lon])];
  const n = toko.length;
  let matriks = null, pakaiOSRM = true;

  try {
    matriks = await ambilMatriksOSRM(points);
    const total = points.length;
    for (let i=0; i<total; i++) for (let j=0; j<total; j++) { if (!matriks.dur[i][j] || matriks.dur[i][j] <= 0) matriks.dur[i][j] = jarakKeDurasi(matriks.dist[i][j]||0, kecepatanEngkel); }
    progressBar.style.width = '35%';
  } catch (err) {
    pakaiOSRM = false;
    statusEl.innerHTML = '<div class="info-box warn">⚠️ OSRM tidak tersedia, pakai Haversine</div>';
    showToast('⚠️ OSRM gagal, pakai estimasi garis lurus','warn');
    const total = points.length;
    const dist = Array.from({length:total}, () => Array(total).fill(0));
    const dur = Array.from({length:total}, () => Array(total).fill(0));
    for (let i=0; i<total; i++) for (let j=0; j<total; j++) { const d = haversine(points[i][0], points[i][1], points[j][0], points[j][1]); dist[i][j] = d*1000; dur[i][j] = jarakKeDurasi(d*1000, kecepatanEngkel); }
    matriks = {dist, dur};
    progressBar.style.width = '35%';
  }

  statusEl.innerHTML = '<div class="info-box">🔄 Menghitung rute awal...</div>';
  showLoading('Menghitung rute...');
  let urutanFinal = [], nnUrutan = [], nnDist = 0;

  const metrik = (modeRute === 'waktu_tersingkat') ? 'dur' : 'dist';
  const M = metrik === 'dur' ? matriks.dur : matriks.dist;

  if (pakaiFirst && firstIdx > 0) {
    const sisaToko = [];
    for (let i=1; i<=n; i++) if (i!==firstIdx) sisaToko.push(i);
    urutanFinal = (modeRute === 'terjauh') ? [firstIdx, ...sisaToko.slice().sort((a,b)=>(M[firstIdx][b]||0)-(M[firstIdx][a]||0))] : nnDenganFirst(sisaToko, M, firstIdx);
    if (modeRute === 'terdekat_opt' || modeRute === 'optimal' || modeRute === 'waktu_tersingkat') {
      const sisaUrutan = urutanFinal.slice(1);
      const optSisa = twoOptDenganFirst(sisaUrutan, M, firstIdx);
      urutanFinal = [firstIdx, ...optSisa.urutan];
    }
    nnUrutan = [...urutanFinal];
    nnDist = hitungTotalRute(nnUrutan, matriks.dist);
  } else {
    nnUrutan = nearestNeighbor(n, M);
    nnDist = hitungTotalRute(nnUrutan, matriks.dist);
    if (modeRute === 'terdekat') {
      urutanFinal = [...nnUrutan];
    } else if (modeRute === 'terjauh') {
      urutanFinal = farthestNeighbor(n, M);
    } else {
      await new Promise(r => setTimeout(r, 20));
      // Untuk waktu_tersingkat dan optimal: gunakan 2-opt + or-opt = pseudo 3-opt
      urutanFinal = optimalkanRute(nnUrutan, M).urutan;
    }
  }

  // Bila request jam diaktifkan, susun ulang berdasarkan simulasi waktu tiba, keterlambatan request,
  // waktu tunggu, dan matriks jalan. Request jam bukan sekadar indikator—ia mempengaruhi urutan kunjungan.
  if (pakaiReqJam && Object.values(jamRequestData).some(v => v)) {
    const requestAware = orderSadarRequest(n, matriks, toko, jamBerangkatMenit, persiapanMenit, bongkarPerTokoMenit, modeRute==='waktu_tersingkat'?'dur':'dist');
    if (pakaiFirst && firstIdx>0 && requestAware[0]!==firstIdx) {
      requestAware.splice(requestAware.indexOf(firstIdx),1); requestAware.unshift(firstIdx);
    }
    urutanFinal = requestAware;
  }
  progressBar.style.width = '60%';

  let titikRute = [[gLat,gLon], ...urutanFinal.map(idx => [toko[idx-1].lat, toko[idx-1].lon]), [gLat,gLon]];
  let ghPath = null, ghPathNoToll = null, pakaiGraphHopper = false, ghError = '';
  let jarakTolAkurat = 0;
  let jumlahRequestGH = Math.ceil(titikRute.length / GRAPHHOPPER_MAX_POINTS);

  if (pakaiTol) {
    if (!ghApiKey) { ghError = 'API key kosong → estimasi'; }
    else {
      statusEl.innerHTML = `<div class="info-box star">⭐ Mengambil jalur tol dari GraphHopper (${titikRute.length} titik → ${jumlahRequestGH} request)...</div>`;
      showLoading(`GraphHopper: request 1 dari ${jumlahRequestGH}...`);
      try {
        ghPath = await ambilRuteGraphHopper(titikRute, false, ghApiKey, (done, total) => {
          progressBar.style.width = (70 + Math.round((done/total) * 15)) + '%';
          showLoading(`GraphHopper: request ${done} dari ${total}...`);
        });
        pakaiGraphHopper = true;
        progressBar.style.width = '85%';
        try {
          ghPathNoToll = await ambilRuteGraphHopper(titikRute, true, ghApiKey, (done, total) => {
            showLoading(`GraphHopper non-tol: request ${done} dari ${total}...`);
          });
        } catch(e2) { console.warn('non-tol gagal:', e2); }
        progressBar.style.width = '88%';
      } catch (err) { ghError = err.message; }
    }
  }

  hasilRute = []; multiHariLog = []; reqJamList = [];
  let totalDist = 0;
  let totalDurJalanNonTol = 0, totalDurJalanTol = 0;

  if (pakaiGraphHopper && ghPath) totalDist = ghPath.distance/1000;
  else { let prevIdx = 0; urutanFinal.forEach(idx => { totalDist += (matriks.dist[prevIdx][idx]||0)/1000; prevIdx = idx; }); totalDist += (matriks.dist[prevIdx][0]||0)/1000; }

  if (pakaiTol && pakaiGraphHopper && ghPathNoToll) {
    const jarakTanpaTolKm = ghPathNoToll.distance/1000;
    jarakTolAkurat = Math.max(0, jarakTanpaTolKm - totalDist) + (ghPathNoToll.distance > 0 ? totalDist*0.3 : 0);
    if (jarakTolAkurat <= 0) jarakTolAkurat = totalDist*0.6;
  }

  if (pakaiTol) {
    let porsiTol;
    if (pakaiGraphHopper && ghPathNoToll) porsiTol = Math.min(0.85, Math.max(0.3, jarakTolAkurat/totalDist));
    else porsiTol = 0.6;
    const jarakTolEst = totalDist*porsiTol;
    totalDurJalanTol = (jarakTolEst/kecepatanTol)*3600;
    totalDurJalanNonTol = ((totalDist-jarakTolEst)/kecepatanEngkel)*3600;
  } else totalDurJalanNonTol = (totalDist/kecepatanEngkel)*3600;

  /* ============================================================
     PERHITUNGAN JAM BERANGKAT MUNDUR (jika ada request jam)
     Prinsip: hitung total waktu tempuh dari pabrik ke toko pertama,
     lalu mundurkan jam berangkat agar toko dengan request jam bisa
     dicapai tepat waktu, TANPA menambah hari.
  ============================================================ */
  let jamBerangkatMenitEfektif = jamBerangkatMenit;

  if (pakaiReqJam && reqJamList.length === 0) {
    // reqJamList belum diisi, kita cek dulu dari toko
  }
  if (pakaiReqJam) {
    // Kumpulkan semua request jam dari toko
    const semuaReq = [];
    toko.forEach((t, i) => {
      if (t.jamRequest) {
        const m = parseJamKeMenit(t.jamRequest);
        if (m !== null) semuaReq.push({ idx: i, jamMenit: m, nama: t.nama });
      }
    });
    if (semuaReq.length > 0) {
      // Cari request paling awal
      semuaReq.sort((a,b) => a.jamMenit - b.jamMenit);
      const reqAwal = semuaReq[0];

      // Cari posisi reqAwal di urutanFinal
      const posisiReqAwal = urutanFinal.findIndex(idx => idx === reqAwal.idx + 1);

      if (posisiReqAwal >= 0) {
        // Hitung durasi perjalanan dari pabrik ke toko yang punya request paling awal,
        // termasuk bongkar-muat di toko-toko sebelumnya + istirahat
        let durasiSampaiReq = 0;
        let prev = 0;
        let jamJalanKumulatif = 0;
        let istirahatTerpakai = 0;
        for (let k = 0; k <= posisiReqAwal; k++) {
          const curIdx = urutanFinal[k];
          const segDur = (matriks.dur[prev][curIdx] || 0) / 60; // menit
          durasiSampaiReq += segDur;
          jamJalanKumulatif += segDur / 60;
          // Cek istirahat
          if (istirahatMenit > 0 && jamJalanKumulatif >= istirahatSetelahJam * (istirahatTerpakai + 1)) {
            durasiSampaiReq += istirahatMenit;
            istirahatTerpakai++;
          }
          // Bongkar/muat (untuk toko sebelum reqAwal, bukan reqAwal sendiri)
          if (k < posisiReqAwal) durasiSampaiReq += bongkarPerTokoMenit;
          prev = curIdx;
        }
        // Jam berangkat ideal agar tiba tepat waktu di reqAwal (dengan toleransi 5 menit)
        const jamBerangkatIdeal = reqAwal.jamMenit - durasiSampaiReq - persiapanMenit + 5;
        if (jamBerangkatIdeal < jamBerangkatMenitEfektif) {
          jamBerangkatMenitEfektif = jamBerangkatIdeal;
        }
      }
    }
  }

  let waktuSekarangMenit = jamBerangkatMenitEfektif + persiapanMenit;
  let totalJamJalan = 0, istirahatSudahDiambil = 0, hariKe = 1, prevIdx = 0, kumulatifMenit = 0, totalWaktuTunggu = 0;
  const urutanSelesai = [];
  const jamBukaToko = 7*60+30, jamTutupToko = 17*60;
  let activeRestOrigin = null, restStopUsed = 0;
  const validRestStops = customRestStops.filter(p => p.name && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && Math.abs(Number(p.lat))<=90 && Math.abs(Number(p.lon))<=180).map(p=>({name:p.name,lat:Number(p.lat),lon:Number(p.lon)}));
  let restMatrix=null;
  if(validRestStops.length) { try { restMatrix=await ambilMatriksOSRM([...toko.map(t=>[t.lat,t.lon]),...validRestStops.map(p=>[p.lat,p.lon])]); } catch(e) { console.warn('OSRM matrix titik istirahat gagal, fallback estimasi garis lurus',e); } }
  function restToStoreLeg(rest, storeIdx) { const t=toko[storeIdx-1], rIdx=toko.length+rest.originIndex; if(restMatrix && restMatrix.dur[rIdx]?.[storeIdx-1] && restMatrix.dist[rIdx]?.[storeIdx-1]) return {km:restMatrix.dist[rIdx][storeIdx-1]/1000,mins:restMatrix.dur[rIdx][storeIdx-1]/60,road:true}; const km=haversine(rest.lat,rest.lon,t.lat,t.lon); return {km,mins:jarakKeDurasi(km*1000,kecepatanEngkel)/60,road:false}; }
  function storeToRestLeg(storeIdx, rest) { if(storeIdx===0) { const km=haversine(gLat,gLon,rest.lat,rest.lon); return {km,mins:jarakKeDurasi(km*1000,kecepatanEngkel)/60,road:false}; } const rIdx=toko.length+rest.originIndex; if(restMatrix && restMatrix.dur[storeIdx-1]?.[rIdx] && restMatrix.dist[storeIdx-1]?.[rIdx]) return {km:restMatrix.dist[storeIdx-1][rIdx]/1000,mins:restMatrix.dur[storeIdx-1][rIdx]/60,road:true}; const t=toko[storeIdx-1],km=haversine(t.lat,t.lon,rest.lat,rest.lon); return {km,mins:jarakKeDurasi(km*1000,kecepatanEngkel)/60,road:false}; }
  function nextDayAtRest(fromIdx) {
    const oldDay=hariKe;
    const stop=validRestStops.length ? {...validRestStops[restStopUsed % validRestStops.length],originIndex:restStopUsed % validRestStops.length} : null;
    if (stop) restStopUsed++;
    const fromName=fromIdx===0?'🏭 Pabrik':toko[fromIdx-1].nama;
    if(stop) {
      // Explicit rest coordinates are a real route waypoint: include road leg distance/time in totals and schedule.
      const leg=storeToRestLeg(fromIdx,stop);
      const restArrival=waktuSekarangMenit+leg.mins;
      kumulatifMenit+=leg.mins;
      totalJamJalan+=leg.mins/60;
      totalWaktuTunggu+=0;
      hasilRute.push({dari:fromName,ke:`🛌 ${stop.name}`,lat:stop.lat,lon:stop.lon,jarak:leg.km,durasi:leg.mins*60,kumulatifDetik:kumulatifMenit*60,jamSampai:restArrival,tipe:'istirahat',isFirst:false,hari:oldDay,jamRequest:'',customRest:true,roadRoute:leg.road});
      waktuSekarangMenit=restArrival;
      activeRestOrigin=stop;
    } else if(fromIdx!==0) {
      const last=toko[fromIdx-1]; hasilRute.push({dari:fromName,ke:'🛌 Istirahat',lat:last.lat,lon:last.lon,jarak:0,durasi:0,kumulatifDetik:kumulatifMenit*60,jamSampai:waktuSekarangMenit,tipe:'istirahat',isFirst:false,hari:oldDay,jamRequest:'',customRest:false});
      activeRestOrigin=null;
    }
    multiHariLog.push({hari:hariKe,mulai:menitKeHHMM(hariKe===1?jamBerangkatMenitEfektif:jamMulaiMenit),selesai:menitKeHHMM(waktuSekarangMenit),tokoSelesai:urutanSelesai.length,tokoTotal:n,istirahatDi:stop?stop.name:(fromIdx===0?'🏭 Pabrik':toko[fromIdx-1].nama)});
    hariKe++; totalJamJalan=0; istirahatSudahDiambil=0;
    waktuSekarangMenit=jamMulaiMenit+(hariKe-1)*1440;
  }
  for (let i=0; i<urutanFinal.length; i++) {
    const idx=urutanFinal[i], t=toko[idx-1];
    let segDistKm=(matriks.dist[prevIdx][idx]||0)/1000, segDurMenit=(matriks.dur[prevIdx][idx]||0)/60;
    if(activeRestOrigin && i===urutanSelesai.length) { const leg=restToStoreLeg(activeRestOrigin,idx); segDistKm=leg.km; segDurMenit=leg.mins; }
    let arrival=waktuSekarangMenit+segDurMenit, wait=0;
    const req=parseJamKeMenit(pakaiReqJam&&t.jamRequest?t.jamRequest:'');
    if(arrival<jamBukaToko+(hariKe-1)*1440) { wait=jamBukaToko+(hariKe-1)*1440-arrival; arrival+=wait; }
    if(req!==null) { let reqAbs=req+(hariKe-1)*1440; if(reqAbs<jamBukaToko+(hariKe-1)*1440) reqAbs=jamBukaToko+(hariKe-1)*1440; if(arrival<reqAbs){wait+=reqAbs-arrival; arrival=reqAbs;} }
    const finish=arrival+bongkarPerTokoMenit;
    // Store service is strictly limited to 07:30–17:00. If arrival/service would exceed closing, defer this store to next day.
    if(finish>jamTutupToko+(hariKe-1)*1440) {
      nextDayAtRest(prevIdx);
      if(activeRestOrigin) { const leg=restToStoreLeg(activeRestOrigin,idx); segDistKm=leg.km; segDurMenit=leg.mins; }
      else { segDistKm=(matriks.dist[prevIdx][idx]||0)/1000; segDurMenit=(matriks.dur[prevIdx][idx]||0)/60; }
      arrival=waktuSekarangMenit+segDurMenit; wait=0;
      if(arrival<jamBukaToko+(hariKe-1)*1440) { wait=jamBukaToko+(hariKe-1)*1440-arrival; arrival+=wait; }
      if(req!==null) { let reqAbs=req+(hariKe-1)*1440; reqAbs=Math.max(reqAbs,jamBukaToko+(hariKe-1)*1440); if(arrival<reqAbs){wait+=reqAbs-arrival;arrival=reqAbs;} }
    }
    if(arrival>jamTutupToko+(hariKe-1)*1440 || arrival+bongkarPerTokoMenit>jamTutupToko+(hariKe-1)*1440) {
      // Avoid night delivery even if the request cannot fit into the day window; carry store to next day.
      nextDayAtRest(prevIdx);
      if(activeRestOrigin) { const leg=restToStoreLeg(activeRestOrigin,idx); segDistKm=leg.km; segDurMenit=leg.mins; }
      else { segDistKm=(matriks.dist[prevIdx][idx]||0)/1000; segDurMenit=(matriks.dur[prevIdx][idx]||0)/60; }
      arrival=waktuSekarangMenit+segDurMenit; wait=0;
      if(arrival<jamBukaToko+(hariKe-1)*1440){wait=jamBukaToko+(hariKe-1)*1440-arrival;arrival+=wait;}
    }
    waktuSekarangMenit=arrival+bongkarPerTokoMenit; kumulatifMenit+=segDurMenit+wait+bongkarPerTokoMenit; totalJamJalan+=segDurMenit/60; totalWaktuTunggu+=wait;
    const isFirst=(pakaiFirst&&idx===firstIdx);
    hasilRute.push({dari:activeRestOrigin?activeRestOrigin.name:(prevIdx===0?'🏭 Pabrik':toko[prevIdx-1].nama),ke:t.nama,lat:t.lat,lon:t.lon,jarak:segDistKm,durasi:segDurMenit*60,kumulatifDetik:kumulatifMenit*60,jamSampai:arrival,tipe:'toko',isFirst,hari:hariKe,jamRequest:t.jamRequest||'',waktuTunggu:wait,estimasiDariTitikIstirahat:!!activeRestOrigin});
    if(pakaiReqJam&&t.jamRequest) reqJamList.push({urutan:i+1,nama:t.nama,jamRequest:t.jamRequest,jamSampai:menitKeHHMMDenganHari(arrival),selisihMenit:arrival-parseJamKeMenit(t.jamRequest)});
    urutanSelesai.push(idx); prevIdx=idx; activeRestOrigin=null;
  }
  multiHariLog.push({hari:hariKe,mulai:menitKeHHMM(hariKe===1?jamBerangkatMenitEfektif:jamMulaiMenit),selesai:menitKeHHMM(waktuSekarangMenit),tokoSelesai:urutanSelesai.length,tokoTotal:n,istirahatDi:'-'});
  const segDistAkhirKm = prevIdx===0 ? 0 : (matriks.dist[prevIdx][0]||0)/1000;
  const segDurAkhirMenit = (matriks.dur[prevIdx][0]||0)/60;
  waktuSekarangMenit += segDurAkhirMenit; kumulatifMenit += segDurAkhirMenit;
  if (istirahatMenit > 0 && totalJamJalan >= istirahatSetelahJam*(istirahatSudahDiambil+1)) { waktuSekarangMenit += istirahatMenit; istirahatSudahDiambil++; }
  const jamKembaliMenit = waktuSekarangMenit;
  multiHariLog.push({hari:hariKe, mulai:menitKeHHMM(hariKe===1?jamBerangkatMenitEfektif:jamMulaiMenit), selesai:menitKeHHMM(jamKembaliMenit), tokoSelesai:urutanSelesai.length, tokoTotal:n, istirahatDi:'-'});
  hasilRute.push({dari: prevIdx===0?'🏭 Pabrik':toko[prevIdx-1].nama, ke:'🏭 Pabrik', lat:gLat, lon:gLon, jarak:segDistAkhirKm, durasi:segDurAkhirMenit*60, kumulatifDetik:kumulatifMenit*60, jamSampai:jamKembaliMenit, tipe:'pabrik', isFirst:false, hari:hariKe, jamRequest:''});
  totalDist = hasilRute.reduce((sum,r)=>sum+(Number(r.jarak)||0),0);

  const bongkarDetik = n*bongkarPerTokoMenit*60;
  const istirahatDetik = istirahatSudahDiambil*istirahatMenit*60;
  const persiapanDetik = persiapanMenit*60;
  const gerbangTolDetik = pakaiTol ? gerbangTolMenit*60 : 0;
  const tungguDetik = totalWaktuTunggu*60;
  const totalDurJalan = totalDurJalanNonTol + totalDurJalanTol + gerbangTolDetik;
  const totalDurOperasional = totalDurJalan + bongkarDetik + istirahatDetik + persiapanDetik + tungguDetik;

  const jarakTolTotal = pakaiTol ? (pakaiGraphHopper && ghPathNoToll ? jarakTolAkurat : totalDist*0.6) : 0;
  const biayaTolTotal = pakaiTol ? jarakTolTotal*biayaTolPerKm : 0;
  const hematWaktuTol = pakaiTol ? Math.max(0, ((totalDist/kecepatanEngkel)*3600) - (totalDurJalanNonTol + totalDurJalanTol)) : 0;

  let reqPalingAwalMenit = null, reqPalingAwalStr = '';
  reqJamList.forEach(r => { const m = parseJamKeMenit(r.jamRequest); if (m !== null) { if (reqPalingAwalMenit===null || m<reqPalingAwalMenit) { reqPalingAwalMenit = m; reqPalingAwalStr = r.jamRequest; } } });

  const totalBufferMenit = bongkarPerTokoMenit*n + persiapanMenit;
  let estimasiBerangkatMenit = null, estimasiBerangkatStr = '';
  if (reqPalingAwalMenit !== null) {
    const totalWaktuTempuhMenit = totalDist/kecepatanEngkel*60;
    estimasiBerangkatMenit = reqPalingAwalMenit - totalWaktuTempuhMenit - totalBufferMenit;
    while (estimasiBerangkatMenit < 0) estimasiBerangkatMenit += 24*60;
    estimasiBerangkatStr = menitKeHHMM(estimasiBerangkatMenit);
  }

  const totalJarakKm = totalDist;
  const literBBM = konsumsiBBM > 0 ? totalJarakKm/konsumsiBBM : 0;
  const biayaBBM = literBBM*hargaBBM;
  bbmRincian = {konsumsiBBM, hargaBBM, totalJarakKm, literBBM, biayaBBM};

  rincianWaktu = {
    tempuhNonTol:totalDurJalanNonTol, tempuhTol:totalDurJalanTol, gerbang:gerbangTolDetik,
    bongkar:bongkarDetik, istirahat:istirahatDetik, istirahatKali:istirahatSudahDiambil,
    persiapan:persiapanDetik, tunggu:tungguDetik, total:totalDurOperasional,
    jumlahToko:n, bongkarPerTokoMenit, pakaiTol, pakaiGraphHopper,
    jarakTolTotal, biayaTolTotal, hematWaktuTol, totalDist, modeRute, modeLabel:labelModeRute(modeRute),
    pakaiFirst, firstTokoNama:firstTokoNamaReal,
    jamBerangkat:jamBerangkatMenitEfektif, jamKembali:jamKembaliMenit,
    jamBerangkatAsli:jamBerangkatMenit,
    jamBerangkatStr:menitKeHHMM(jamBerangkatMenitEfektif),
    jamBerangkatAsliStr:jamBerangkatStr,
    jamMulaiStr, jamSelesaiStr, multiHariLog, jumlahHari:hariKe,
    pakaiReqJam, reqJamList, reqPalingAwalStr, reqPalingAwalMenit,
    estimasiBerangkatStr, estimasiBerangkatMenit, totalWaktuTunggu,
    gudang:{lat:gLat, lon:gLon}, urutanFinal:[...urutanFinal], toko:[...toko], pakaiOSRM,
    dimundurkan: jamBerangkatMenitEfektif < jamBerangkatMenit
  };

  const nnTotal = nnDist/1000;
  const hemat = nnTotal - totalDist;

  const tbody = document.querySelector('#tabelHasil tbody');
  tbody.innerHTML = '';
  let hariTerakhirRender = 1;
  hasilRute.forEach((r, i) => {
    if (r.hari && r.hari > hariTerakhirRender) {
      const trHari = document.createElement('tr');
      trHari.innerHTML = `<td colspan="9" style="text-align:center;font-weight:700;color:var(--purple);padding:9px;background:rgba(124,58,237,.08);">─── 📅 HARI KE-${r.hari} (lanjut dari toko terakhir) ───</td>`;
      tbody.appendChild(trHari);
      hariTerakhirRender = r.hari;
    }
    const tr = document.createElement('tr');
    if (r.tipe === 'pabrik') tr.style.background = 'rgba(220,38,38,.08)';
    else if (r.tipe === 'istirahat') tr.style.background = 'rgba(217,119,6,.08)';
    else if (r.isFirst) tr.style.background = 'rgba(217,119,6,.06)';
    else if (r.jamRequest) tr.style.background = 'rgba(2,132,199,.06)';

    let badge = '';
    if (r.tipe === 'pabrik') badge = '<span class="badge" style="background:var(--danger);color:#fff;">PABRIK</span>';
    else if (r.tipe === 'istirahat') badge = '<span class="badge" style="background:var(--warning);color:#fff;">ISTIRAHAT</span>';
    else if (r.isFirst) badge = '<span class="badge badge-first">PERTAMA</span>';
    else badge = '<span class="badge" style="background:var(--success);color:#fff;">TOKO</span>';
    const badgeReq = r.jamRequest ? '<span class="badge badge-req">REQUEST</span>' : '';
    const badgeHari = (r.hari && r.hari > 1) ? `<span class="badge badge-day">H+${r.hari-1}</span>` : '';

    tr.innerHTML = `<td>${i+1}</td><td>${escapeHtml(r.dari)}</td><td>${escapeHtml(r.ke)} ${badge}${badgeReq}${badgeHari}</td>
      <td>${r.jarak.toFixed(2)}</td><td>${formatDurasi(r.durasi)}</td><td style="color:var(--muted);font-size:11px;">${formatDurasi(r.kumulatifDetik)}</td>
      <td style="color:var(--req);font-weight:700;">${r.jamRequest||'—'}</td><td style="color:var(--purple);font-weight:700;">${menitKeHHMMDenganHari(r.jamSampai)}</td>
      <td style="font-size:11px;color:var(--muted);">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</td>`;
    tbody.appendChild(tr);
  });

  const reqListCard = document.getElementById('reqListCard');
  const reqListBadge = document.getElementById('reqListBadge');
  const tbodyReq = document.querySelector('#tabelReqList tbody');
  if (pakaiReqJam && reqJamList.length > 0) {
    reqListCard.style.display = 'block';
    reqListBadge.textContent = `${reqJamList.length} request aktif`;
    tbodyReq.innerHTML = '';
    reqJamList.forEach(r => {
      const tr = document.createElement('tr');
      const selisih = r.selisihMenit;
      let statusText = '', statusColor = '';
      if (selisih > 0) { statusText = `Tunggu ${selisih} mnt`; statusColor = 'var(--warning)'; }
      else if (selisih < -30) { statusText = `Terlambat ${Math.abs(selisih)} mnt`; statusColor = 'var(--danger)'; }
      else { statusText = '✅ Tepat waktu'; statusColor = 'var(--success)'; }
      tr.innerHTML = `<td>${r.urutan}</td><td>${escapeHtml(r.nama)}</td><td style="color:var(--req);font-weight:700;">${r.jamRequest}</td><td style="color:var(--purple);font-weight:700;">${r.jamSampai}</td><td>${selisih>0?'+'+selisih:selisih} mnt</td><td style="color:${statusColor};font-weight:700;">${statusText}</td>`;
      tbodyReq.appendChild(tr);
    });
  } else reqListCard.style.display = 'none';

  document.getElementById('statMode').textContent = labelModeRute(modeRute) + (pakaiFirst?' + Toko Pertama':'') + (pakaiReqJam?' + Request Jam':'');
  document.getElementById('statJarak').textContent = totalDist.toFixed(2) + ' km';
  document.getElementById('statWaktuTempuh').textContent = formatDurasi(totalDurJalan);
  document.getElementById('statWaktuTotal').textContent = formatDurasi(totalDurOperasional);
  document.getElementById('statToko').textContent = n;
  document.getElementById('statHemat').textContent = hemat > 0.01 ? `${hemat.toFixed(2)} km` : '—';
  document.getElementById('statReqCount').textContent = reqJamList.length;
  document.getElementById('statJamBerangkat').textContent = menitKeHHMM(jamBerangkatMenitEfektif) + (rincianWaktu.dimundurkan ? ' ⏰' : '');
  document.getElementById('statJamKembali').textContent = menitKeHHMMDenganHari(jamKembaliMenit);
  document.getElementById('statHari').textContent = hariKe > 1 ? `${hariKe} hari` : '1 hari';
  document.getElementById('statReqAwal').textContent = reqPalingAwalStr || '—';

  if (pakaiTol) {
    document.getElementById('tolStatCard').style.display = 'block';
    document.getElementById('statBiayaTol').textContent = 'Rp ' + biayaTolTotal.toLocaleString('id-ID');
    document.getElementById('statJarakTol').textContent = jarakTolTotal.toFixed(2) + ' km';
    document.getElementById('statPenghematanTol').textContent = hematWaktuTol > 0 ? formatDurasi(hematWaktuTol) : '—';
  } else document.getElementById('tolStatCard').style.display = 'none';

  document.getElementById('bbmKonsumsi').textContent = konsumsiBBM + ' km/L';
  document.getElementById('bbmHarga').textContent = 'Rp ' + hargaBBM.toLocaleString('id-ID');
  document.getElementById('bbmJarak').textContent = totalJarakKm.toFixed(2) + ' km';
  document.getElementById('bbmLiter').textContent = literBBM.toFixed(2) + ' L';
  document.getElementById('bbmBiaya').textContent = 'Rp ' + biayaBBM.toLocaleString('id-ID');

  document.getElementById('rincianTempuh').textContent = formatDurasi(totalDurJalanNonTol);
  document.getElementById('rincianJumlahToko').textContent = n;
  document.getElementById('rincianBongkar').textContent = formatDurasi(bongkarDetik);
  document.getElementById('rincianJumlahIstirahat').textContent = istirahatSudahDiambil;
  document.getElementById('rincianIstirahat').textContent = formatDurasi(istirahatDetik);
  document.getElementById('rincianPersiapan').textContent = formatDurasi(persiapanDetik);
  document.getElementById('rincianTotal').textContent = formatDurasi(totalDurOperasional);
  if (pakaiTol) {
    document.getElementById('rincianBarisTol').style.display = 'table-row';
    document.getElementById('rincianBarisGerbang').style.display = 'table-row';
    document.getElementById('rincianTempuhTol').textContent = formatDurasi(totalDurJalanTol);
    document.getElementById('rincianGerbang').textContent = formatDurasi(gerbangTolDetik);
  } else {
    document.getElementById('rincianBarisTol').style.display = 'none';
    document.getElementById('rincianBarisGerbang').style.display = 'none';
  }

  // Use actual itinerary waypoints (including custom overnight stops) for route geometry and animation.
  titikRute = [[gLat,gLon], ...hasilRute.filter(r=>r.tipe==='toko'||(r.tipe==='istirahat'&&r.customRest)).map(r=>[r.lat,r.lon]), [gLat,gLon]];
  petaHasilTerakhir = { pakaiOSRM, gLat, gLon, urutan: [...urutanFinal], toko: [...toko], ghPath, pakaiTol, firstIdx, pakaiFirst, ghPathNoToll };

  document.getElementById('emptyState').classList.add('hidden');
  document.getElementById('hasilContent').classList.remove('hidden');

  switchPage('hasil');
  await new Promise(r => setTimeout(r, 200));
  await gambarPeta(pakaiOSRM, gLat, gLon, urutanFinal, toko, ghPath, pakaiTol, firstIdx, pakaiFirst, ghPathNoToll);

  progressBar.style.width = '90%';
  showLoading('Mengambil geometri jalur...');

  let jalurGeometry = null, jalurDistance = 0, jalurDuration = 0, jalurIsStreet = false;
  try {
    if (pakaiGraphHopper && ghPath && !validRestStops.length) {
      jalurGeometry = ghPathKeLatLng(ghPath);
      jalurDistance = ghPath.distance;
      jalurDuration = ghPath.time / 1000;
      jalurIsStreet = true;
    } else {
      const rute = await ambilRuteOSRM(titikRute);
      jalurGeometry = rute.geometry.coordinates.map(c => [c[1], c[0]]);
      jalurDistance = rute.distance;
      jalurDuration = rute.duration;
      jalurIsStreet = true;
    }
  } catch (err) {
    jalurGeometry = titikRute.map(p => [p[0], p[1]]);
    jalurDistance = totalDist * 1000;
    jalurDuration = totalDurJalanNonTol;
    jalurIsStreet = false;
  }

  const jalurBaru = {
    id: 'jalur_' + Date.now(),
    nama: `Rute ${labelModeRute(modeRute)} ${new Date().toLocaleString('id-ID')}${pakaiTol && pakaiGraphHopper?' ⭐':''}`,
    tanggal: new Date().toISOString(),
    geometry: jalurGeometry, isStreet: jalurIsStreet, distance: jalurDistance, duration: jalurDuration,
    pakaiTol: pakaiTol && pakaiGraphHopper,
    urutanToko: urutanFinal.map(idx => ({ nama: toko[idx-1].nama, lat: toko[idx-1].lat, lon: toko[idx-1].lon, jamRequest: toko[idx-1].jamRequest || '' })),
    pabrik: { lat: gLat, lon: gLon },
    stat: { jarakKm: totalDist, totalWaktuDetik: totalDurOperasional, jumlahToko: n, jumlahHari: hariKe, jamBerangkat: menitKeHHMM(jamBerangkatMenitEfektif), jamKembali: menitKeHHMMDenganHari(jamKembaliMenit), biayaBBM, literBBM, pakaiTol, modeRute, reqCount: reqJamList.length }
  };

  daftarJalurBaru.unshift(jalurBaru);
  simpanJalurBaru(); renderJalurList(); updateJalurCount(); updateExportSelect(); updateAnimSelect();

  progressBar.style.width = '100%';
  btn.disabled = false; hideLoading();

  /* ===== BANNER TOL ===== */
  const tolBanner = document.getElementById('tolNotifBanner');
  if (tolBanner) {
    if (modeRute === 'waktu_tersingkat' && pakaiTol && pakaiGraphHopper) {
      tolBanner.className = 'show';
      tolBanner.style.background = 'linear-gradient(135deg,rgba(5,150,105,.15),rgba(16,185,129,.1))';
      tolBanner.style.border = '2px solid rgba(5,150,105,.5)';
      tolBanner.style.color = 'var(--success)';
      const chunkNote = ghPath._chunked ? ` · dibagi ${ghPath._chunks} request GraphHopper` : '';
      tolBanner.innerHTML = `⭐ <b>Rute Waktu Tersingkat MENGGUNAKAN JALAN TOL</b><span class="small-text">Perjalanan dipercepat lewat tol${chunkNote} · Biaya tol: <b>Rp ${biayaTolTotal.toLocaleString('id-ID')}</b> · ${jarakTolTotal.toFixed(2)} km lewat tol · Hemat ${hematWaktuTol > 0 ? formatDurasi(hematWaktuTol) : '-'}</span>`;
    } else if (modeRute === 'waktu_tersingkat' && pakaiTol && !pakaiGraphHopper) {
      tolBanner.className = 'show';
      tolBanner.style.background = 'linear-gradient(135deg,rgba(217,119,6,.15),rgba(245,158,11,.1))';
      tolBanner.style.border = '2px solid rgba(217,119,6,.6)';
      tolBanner.style.color = 'var(--warning)';
      tolBanner.innerHTML = `⚠️ <b>Mode Waktu Tersingkat dipilih, tapi API Key GraphHopper belum valid</b><span class="small-text">Hasil saat ini <b>BELUM pakai tol nyata</b>. Minta admin <b>aktifkan API key GraphHopper</b>.${ghError?' (Error: '+ghError+')':''}</span>`;
    } else if (modeRute === 'waktu_tersingkat' && !pakaiTol) {
      tolBanner.className = 'show';
      tolBanner.style.background = 'linear-gradient(135deg,rgba(2,132,199,.12),rgba(14,165,233,.08))';
      tolBanner.style.border = '2px solid rgba(2,132,199,.5)';
      tolBanner.style.color = 'var(--req)';
      tolBanner.innerHTML = `💡 <b>Info: Mode Waktu Tersingkat belum mengaktifkan tol</b><span class="small-text">Untuk hasil <b>paling cepat</b>, aktifkan checkbox <b>⭐ Gunakan jalan tol</b>.</span>`;
    } else {
      tolBanner.className = '';
    }
  }

  /* ===== BANNER JAM BERANGKAT DIMUNDURKAN ===== */
  const earlyBanner = document.getElementById('earlyStartBanner');
  if (earlyBanner) {
    if (rincianWaktu.dimundurkan) {
      earlyBanner.innerHTML = `<div class="early-start-banner">
        ⏰ <b>Jam berangkat dimundurkan otomatis</b><br>
        Karena ada toko dengan request jam <b>${reqPalingAwalStr}</b>, sistem memundurkan jam berangkat dari <b>${jamBerangkatStr}</b> menjadi <b>${menitKeHHMM(jamBerangkatMenitEfektif)}</b> agar tetap <b>1 hari tanpa menginap</b>.
      </div>`;
    } else {
      earlyBanner.innerHTML = '';
    }
  }

  let pesanSukses = `✅ Rute ${labelModeRute(modeRute)} berhasil dihitung — <b>${totalDist.toFixed(2)} km</b> · ${n} toko · ${hariKe} hari<br>🕐 Berangkat ${menitKeHHMM(jamBerangkatMenitEfektif)}${rincianWaktu.dimundurkan?' (dimundurkan)':''} → ${menitKeHHMMDenganHari(jamKembaliMenit)}`;
  statusEl.innerHTML = `<div class="info-box success">${pesanSukses}</div>`;

  if (modeRute === 'waktu_tersingkat' && pakaiTol && pakaiGraphHopper) showToast('⭐ Rute Waktu Tersingkat via TOL berhasil', 'success');
  else if (modeRute === 'waktu_tersingkat' && pakaiTol && !pakaiGraphHopper) showToast('⚠️ API Key GraphHopper kosong — tol belum aktif', 'warn', 5000);
  else if (modeRute === 'waktu_tersingkat' && !pakaiTol) showToast('💡 Aktifkan ⭐ tol untuk hasil lebih cepat', 'info', 5000);
  else showToast('✅ Rute optimal & jalur baru berhasil dibuat', 'success');
  if (rincianWaktu.dimundurkan) setTimeout(() => showToast(`⏰ Jam berangkat dimundurkan ke ${menitKeHHMM(jamBerangkatMenitEfektif)} untuk menyesuaikan request jam`, 'info', 5000), 800);
  } catch (error) {
    console.error('Route calculation failed:', error);
    btn.disabled = false; progressWrap.classList.add('hidden'); hideLoading();
    statusEl.innerHTML = `<div class="info-box error">❌ Proses routing gagal/terhenti: ${escapeHtml(error.message || error)}. Silakan coba ulang.</div>`;
    showToast('Routing gagal: ' + (error.message || error), 'error', 7000);
  }
});

