# Peta pemisahan modul

| Modul | Cakupan |
|---|---|
| 00-core-state-ui | state global, navigasi, tema, notifikasi, peta dasar, utilitas |
| 01-routing-services-algorithms | OSRM, GraphHopper, algoritma optimasi |
| 02-input-and-delivery-requests | input toko, validasi/pembersihan, request jam |
| 03-route-calculation-and-scheduling | perhitungan rute dan jadwal kedatangan |
| 04-route-results-and-saved-routes | tampilan hasil, peta, jalur tersimpan |
| 05-animation-and-gps-tracker | animasi rute dan tracker GPS |
| 06-export-backup-and-excel | KML/GeoJSON, backup/restore, Excel |
| 07-store-and-configuration | kelola toko dan konfigurasi |
| 08-gps-viewer | GPS Route Viewer |
| 09-app-initialization | inisialisasi aplikasi |

Pemisahan ini mempertahankan urutan kode dan algoritma sumber. Refaktor internal tiap modul, pengujian regresi, dan perbaikan bug lanjutan perlu dilakukan bertahap.
