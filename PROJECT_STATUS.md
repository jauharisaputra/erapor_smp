# Status proyek

## 9 Desember 2026

Basis branch pengembangan adalah main `2a296b0`. Menu monitoring belum ada pada basis tersebut. Leger, peringkat, cetak rapor, dan pembatasan kelas wali tersedia. Riwayat dan sumber yang tersedia tidak menunjukkan mekanisme penguncian leger terpisah.

Logika monitoring sudah membaca penugasan dari `Ampu`, menghitung nilai akhir positif per kelas dan mata pelajaran, merangkum status per guru, serta membuat isi reminder. Admin mendapat semua rombel. Wali kelas mengikuti cakupan rombel yang dipakai leger. Penghitungan memakai data dalam memori dan bersifat baca saja.

Data nilai yang ada berbagi satu nilai akhir per siswa dan mapel di satu rombel. Jika beberapa guru berbagi penugasan, progres yang ditampilkan berasal dari nilai akhir yang sama. Akun dengan deskripsi ampu umum belum dapat dipetakan. Contoh format yang didukung adalah `Matematika: VII A, VII B; Bahasa Indonesia: VIII A` atau `Wali Kelas VII A | Matematika: VIII A`. Cakupan semua rombel dapat diberikan dengan `Matematika: semua kelas`.

Jalur login, entri nilai, dan API produksi belum disentuh. Lima tes model dengan data simulasi menjadi dasar sebelum integrasi antarmuka.
