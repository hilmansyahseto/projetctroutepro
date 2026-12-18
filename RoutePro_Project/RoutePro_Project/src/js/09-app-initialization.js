/* ============================================================
   INIT
============================================================ */
muatJalurBaru();
muatRuteManual();
renderJalurList();
updateJalurCount();
updateExportSelect();
updateAnimSelect();
renderManage();
updateTolChunkInfo();

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => { if (!gpsMap) gpsInitMap(); }, 300);
});
