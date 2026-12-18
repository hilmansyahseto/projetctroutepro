/* ============================================================
   OSRM
============================================================ */
function osrmBase() { const el = document.getElementById('osrmServer'); const v = el ? el.value.trim() : ''; return v ? v.replace(/\/+$/,'') : OSRM_PUBLIK; }
let osrmTerakhir = 0;
async function osrmFetch(url, timeout=30000) {
  if (osrmBase()===OSRM_PUBLIK) { const tunggu = 1100-(Date.now()-osrmTerakhir); if (tunggu>0) await new Promise(r => setTimeout(r,tunggu)); osrmTerakhir = Date.now(); }
  const res = await fetchWithTimeout(url, {}, timeout);
  if (!res.ok) throw new Error(`OSRM error: ${res.status}`);
  const data = await res.json();
  if (data.code !== 'Ok') throw new Error(`OSRM: ${data.code}`);
  return data;
}
const osrmKoord = pts => pts.map(p => `${p[1]},${p[0]}`).join(';');

async function ambilMatriksOSRM(points) {
  const N = points.length, B = 50;
  if (N <= 100) {
    const data = await osrmFetch(`${osrmBase()}/table/v1/driving/${osrmKoord(points)}?annotations=distance,duration`);
    return {dist:data.distances, dur:data.durations};
  }
  const dist = Array.from({length:N}, () => Array(N).fill(0));
  const dur = Array.from({length:N}, () => Array(N).fill(0));
  for (let i0=0; i0<N; i0+=B) {
    const A = points.slice(i0, i0+B);
    for (let j0=0; j0<N; j0+=B) {
      const C = points.slice(j0, j0+B);
      const src = A.map((_,k) => k).join(';');
      const dst = C.map((_,k) => A.length+k).join(';');
      const url = `${osrmBase()}/table/v1/driving/${osrmKoord(A.concat(C))}?sources=${src}&destinations=${dst}&annotations=distance,duration`;
      const data = await osrmFetch(url);
      for (let r=0; r<A.length; r++) for (let c=0; c<C.length; c++) { dist[i0+r][j0+c] = data.distances[r][c]; dur[i0+r][j0+c] = data.durations[r][c]; }
    }
  }
  return {dist, dur};
}

async function ambilRuteOSRM(points) {
  const MAX = 90;
  const satu = async pts => (await osrmFetch(`${osrmBase()}/route/v1/driving/${osrmKoord(pts)}?overview=full&geometries=geojson`)).routes[0];
  if (points.length <= MAX) return satu(points);
  let coords = [], distance = 0, duration = 0;
  for (let i=0; i<points.length-1; i+=MAX-1) {
    const r = await satu(points.slice(i, i+MAX));
    coords = coords.concat(coords.length ? r.geometry.coordinates.slice(1) : r.geometry.coordinates);
    distance += r.distance; duration += r.duration;
  }
  return {geometry:{type:'LineString',coordinates:coords}, distance, duration};
}

/* ============================================================
   GRAPHHOPPER — CHUNKING 5 TITIK
============================================================ */
async function ghRequestSingle(points, hindariTol, apiKey) {
  if (points.length > GRAPHHOPPER_MAX_POINTS) throw new Error(`Melebihi ${GRAPHHOPPER_MAX_POINTS} titik.`);
  const body = {
    profile:'car',
    points: points.map(p => [p[1],p[0]]),
    points_encoded:false,
    instructions:false,
    ...(hindariTol ? {avoid:'toll'} : {})
  };
  const res = await fetchWithTimeout(`${GRAPHHOPPER_BASE}/route?key=${apiKey}`, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  }, 30000);
  if (!res.ok) { const t = await res.text(); throw new Error(`HTTP ${res.status}: ${t.substring(0,200)}`); }
  const data = await res.json();
  if (!data.paths || !data.paths.length) throw new Error('Tidak ada rute dari GraphHopper');
  return data.paths[0];
}

async function ambilRuteGraphHopper(points, hindariTol, apiKey, onProgress) {
  if (points.length <= GRAPHHOPPER_MAX_POINTS) {
    if (onProgress) onProgress(1, 1);
    return await ghRequestSingle(points, hindariTol, apiKey);
  }
  const realChunks = [];
  let i = 0;
  while (i < points.length - 1) {
    const start = i;
    const end = Math.min(start + GRAPHHOPPER_MAX_POINTS - 1, points.length - 1);
    const chunk = points.slice(start, end + 1);
    if (chunk.length >= 2) realChunks.push(chunk);
    if (end >= points.length - 1) break;
    i = end;
  }
  const totalReq = realChunks.length;
  let doneReq = 0;
  let allCoords = [], totalDistM = 0, totalDurMs = 0;
  for (let ci = 0; ci < realChunks.length; ci++) {
    const chunk = realChunks[ci];
    if (chunk.length > GRAPHHOPPER_MAX_POINTS) throw new Error(`Chunk ${ci+1} berukuran ${chunk.length}.`);
    try {
      const path = await ghRequestSingle(chunk, hindariTol, apiKey);
      const coords = (path.points && path.points.coordinates) ? path.points.coordinates.map(c => [c[1], c[0]]) : [];
      const coordsToAdd = (ci === 0) ? coords : coords.slice(1);
      allCoords = allCoords.concat(coordsToAdd);
      totalDistM += path.distance || 0;
      totalDurMs += path.time || 0;
      doneReq++;
      if (onProgress) onProgress(doneReq, totalReq);
      if (ci < realChunks.length - 1) await new Promise(r => setTimeout(r, 400));
    } catch (err) { throw new Error(`Chunk ${ci+1}/${totalReq}: ${err.message}`); }
  }
  return {
    points: { type: 'LineString', coordinates: allCoords.map(c => [c[1], c[0]]) },
    distance: totalDistM, time: totalDurMs,
    _chunked: true, _chunks: totalReq
  };
}
function ghPathKeLatLng(ghPath) {
  if (!ghPath.points || !ghPath.points.coordinates) return [];
  return ghPath.points.coordinates.map(c => [c[1],c[0]]);
}

/* ============================================================
   OPTIMASI ALGORITMA (3-OPT LIGHT untuk hasil lebih optimal)
============================================================ */
function hitungTotalRute(urutan, mD) {
  if (!urutan.length) return 0;
  let total = mD[0][urutan[0]] || 0;
  for (let i=0; i<urutan.length-1; i++) total += mD[urutan[i]][urutan[i+1]] || 0;
  total += mD[urutan[urutan.length-1]][0] || 0;
  return total;
}
function nearestNeighbor(n, mD) {
  const dikunjungi = new Array(n+1).fill(false); dikunjungi[0] = true;
  let cur = 0; const urutan = [];
  for (let step=0; step<n; step++) {
    let best = -1, bestDist = Infinity;
    for (let j=1; j<=n; j++) { if (dikunjungi[j]) continue; const d = mD[cur][j]; if (d!=null && d<bestDist) {bestDist=d;best=j;} }
    if (best===-1) break;
    dikunjungi[best] = true; urutan.push(best); cur = best;
  }
  return urutan;
}
function farthestNeighbor(n, mD) {
  const visited = new Array(n+1).fill(false); visited[0] = true;
  let cur = 0; const order = [];
  for (let step=0; step<n; step++) {
    let best = -1, bestDist = -Infinity;
    for (let j=1; j<=n; j++) { if (visited[j]) continue; const d = mD[cur][j]; if (d!=null && d>bestDist) {bestDist=d;best=j;} }
    if (best=== -1) break;
    visited[best] = true; order.push(best); cur = best;
  }
  return order;
}
/* Urutan sadar request jam: pilih toko berdasarkan keterlambatan yang diperkirakan,
   kemudian jarak; optimasi lokal menjaga request waktu sebagai prioritas utama. */
function orderSadarRequest(n, matriks, toko, jamMulai, persiapan, bongkar, mode='dist') {
  const m = mode==='dur' ? matriks.dur : matriks.dist;
  const remaining = new Set(Array.from({length:n},(_,i)=>i+1));
  let cur=0, time=jamMulai+persiapan, order=[];
  while(remaining.size) {
    let chosen=-1, bestScore=Infinity;
    for(const j of remaining) {
      const travel=(matriks.dur[cur][j]||0)/60;
      const arrival=time+travel;
      const req=parseJamKeMenit(toko[j-1].jamRequest||'');
      let late=0, wait=0;
      if(req!==null) { let target=req; while(target<time-720) target+=1440; late=Math.max(0,arrival-target); wait=Math.max(0,target-arrival); }
      const metric=(m[cur][j]||0);
      const score=late*100000 + wait*0.25 + metric;
      if(score<bestScore){bestScore=score;chosen=j;}
    }
    if(chosen<0) break;
    const travel=(matriks.dur[cur][chosen]||0)/60;
    let arrival=time+travel, req=parseJamKeMenit(toko[chosen-1].jamRequest||'');
    if(req!==null){let target=req;while(target<arrival-720)target+=1440;arrival=Math.max(arrival,target);}
    order.push(chosen);remaining.delete(chosen);cur=chosen;time=arrival+bongkar;
  }
  // 2-opt lokal dengan penalti besar pada keterlambatan request
  function scoreRoute(seq){let t=jamMulai+persiapan, prev=0, score=0;
    for(const j of seq){t+=(matriks.dur[prev][j]||0)/60;const req=parseJamKeMenit(toko[j-1].jamRequest||'');if(req!==null){let target=req;while(target<t-720)target+=1440;if(t>target)score+=(t-target)*100000;else t=target;}score+=(m[prev][j]||0);t+=bongkar;prev=j;} score+=(m[prev][0]||0);return score;}
  let improved=true, passes=0;
  while(improved&&passes++<(order.length>100?1:order.length>60?2:4)){improved=false;let base=scoreRoute(order);
    for(let i=0;i<order.length-1;i++)for(let j=i+1;j<order.length;j++){
      const cand=[...order.slice(0,i),...order.slice(i,j+1).reverse(),...order.slice(j+1)];const sc=scoreRoute(cand);
      if(sc<base-1e-6){order=cand;base=sc;improved=true;}
    }
  }
  return order;
}
function twoOpt(urutan, mD, maxIter=8) {
  // Evaluasi delta O(1) per kandidat; satu pembalikan per sweep agar prefix arah selalu valid.
  let best=[...urutan], bestDist=hitungTotalRute(best,mD), iter=0;
  maxIter=Math.min(maxIter,best.length>100?3:best.length>50?5:8);
  while(iter++<maxIter){
    const len=best.length, revPrefix=[0];
    for(let k=0;k<len-1;k++) revPrefix.push(revPrefix[k]+((mD[best[k+1]][best[k]]||0)-(mD[best[k]][best[k+1]]||0)));
    let changed=false;
    for(let i=0;i<len-1&&!changed;i++) for(let j=i+1;j<len;j++){
      const a=i===0?0:best[i-1], b=best[i], c=best[j], d=j===len-1?0:best[j+1];
      const delta=(mD[a][c]||0)+(mD[b][d]||0)-(mD[a][b]||0)-(mD[c][d]||0)+(revPrefix[j]-revPrefix[i]);
      if(delta < -1e-9){best=[...best.slice(0,i),...best.slice(i,j+1).reverse(),...best.slice(j+1)];bestDist+=delta;changed=true;break;}
    }
    if(!changed) break;
  }
  return {urutan:best,jarak:bestDist};
}
/* Or-opt: pindahkan 1 segmen kecil ke posisi lain — melengkapi 2-opt */
function orOpt(urutan, mD, maxIter=2) {
  let best = [...urutan]; let bestDist = hitungTotalRute(best, mD);
  let improved = true, iter = 0;
  maxIter = Math.min(maxIter, best.length > 80 ? 1 : 2);
  while (improved && iter < maxIter) {
    improved = false; iter++;
    for (let segLen = 1; segLen <= Math.min(3, best.length - 2); segLen++) {
      for (let i = 0; i < best.length - segLen; i++) {
        const seg = best.slice(i, i + segLen);
        const sisa = [...best.slice(0, i), ...best.slice(i + segLen)];
        for (let j = 0; j <= sisa.length; j++) {
          if (j === i) continue;
          const baru = [...sisa.slice(0, j), ...seg, ...sisa.slice(j)];
          const d = hitungTotalRute(baru, mD);
          if (d < bestDist - 1e-9) { best = baru; bestDist = d; improved = true; }
        }
      }
    }
  }
  return {urutan: best, jarak: bestDist};
}
/* Kombinasi 2-opt + Or-opt = pseudo 3-opt, hasil jauh lebih optimal */
function optimalkanRute(urutan, mD) {
  let current = [...urutan], dist = hitungTotalRute(current, mD);
  // Toko besar: gunakan 2-opt saja agar waktu proses tidak meledak; Or-opt hanya dataset kecil.
  const rounds = current.length > 100 ? 1 : current.length > 50 ? 2 : 3;
  for (let round=0; round<rounds; round++) {
    const t=twoOpt(current,mD,current.length>100?3:current.length>50?5:8);
    if (t.jarak < dist-1e-9) { current=t.urutan; dist=t.jarak; }
    else break;
    if (current.length<=35) {
      const o=orOpt(current,mD,1);
      if (o.jarak<dist-1e-9) { current=o.urutan; dist=o.jarak; }
    }
  }
  return {urutan:current, jarak:dist};
}
function twoOptDenganFirst(urutanSisa, mD, firstIdx) {
  if (urutanSisa.length <= 1) return {urutan:[...urutanSisa], jarak:0};
  // Fixed-start 2-opt delta O(1) per kandidat; batasi sweep agar browser tidak freeze.
  let best=[...urutanSisa], bestDist=0, prev=firstIdx;
  for (const idx of best) { bestDist += mD[prev][idx]||0; prev=idx; }
  bestDist += mD[prev][0]||0;
  const n=best.length, maxSweeps=n>100?2:n>50?3:6;
  for (let sweep=0; sweep<maxSweeps; sweep++) {
    const reverseDelta=[0];
    for(let k=0;k<n-1;k++) reverseDelta.push(reverseDelta[k]+((mD[best[k+1]][best[k]]||0)-(mD[best[k]][best[k+1]]||0)));
    let changed=false;
    for(let i=0;i<n-1&&!changed;i++) for(let j=i+1;j<n;j++) {
      const a=i===0?firstIdx:best[i-1], b=best[i], c=best[j], d=j===n-1?0:best[j+1];
      const delta=(mD[a][c]||0)+(mD[b][d]||0)-(mD[a][b]||0)-(mD[c][d]||0)+(reverseDelta[j]-reverseDelta[i]);
      if(delta < -1e-6) { best=[...best.slice(0,i),...best.slice(i,j+1).reverse(),...best.slice(j+1)]; bestDist+=delta; changed=true; break; }
    }
    if(!changed) break;
  }
  return {urutan:best, jarak:bestDist};
}
function nnDenganFirst(sisaToko, mD, firstIdx) {
  let cur = firstIdx; const dikunjungi = new Set([firstIdx]); const urutan = [firstIdx]; const sisaKerja = [...sisaToko];
  while (sisaKerja.length) {
    let best = -1, bestDist = Infinity;
    for (const j of sisaKerja) { if (dikunjungi.has(j)) continue; const d = mD[cur][j]; if (d!=null && d<bestDist) {bestDist=d;best=j;} }
    if (best===-1) break;
    dikunjungi.add(best); urutan.push(best); sisaKerja.splice(sisaKerja.indexOf(best),1); cur = best;
  }
  return urutan;
}
function ambilModeRute() { for (const r of document.getElementsByName('modeRute')) if (r.checked) return r.value; return 'optimal'; }
function labelModeRute(mode) {
  switch (mode) {
    case 'terdekat': return 'Toko Terdekat';
    case 'terjauh': return 'Toko Terjauh';
    case 'terdekat_opt': return 'Terdekat + 2-opt';
    case 'waktu_tersingkat': return '⭐ Waktu Tersingkat';
    default: return 'Optimal (2-opt)';
  }
}

function updateTolChunkInfo() {
  const total = dataToko.length ? dataToko.length + 2 : 0;
  const reqCount = total > 0 ? Math.ceil(total / GRAPHHOPPER_MAX_POINTS) : 0;
  const elTotal = document.getElementById('tolChunkTotal');
  const elReq = document.getElementById('tolChunkRequests');
  if (elTotal) elTotal.textContent = total;
  if (elReq) elReq.textContent = reqCount;
}

