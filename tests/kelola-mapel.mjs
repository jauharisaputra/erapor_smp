// Uji menu admin "Kelola Mata Pelajaran" (diporting dari e-Rapor SMK commit 6db8fc3) untuk e-Rapor SMP.
// Di SMK pengaturan hanya di browser; di SMP disimpan ke database sebagai baris khusus tab TP
// (saveTpScope, mapel __erapor_kelola_mapel_v1__, satu baris per kelas) agar sama di semua laptop.
// Jalankan: node tests/kelola-mapel.mjs index.html  (butuh jsdom@26)
import { bacaHtml, buatServer, perangkat, masuk, pemeriksa, u, nilaiBaris, siswaBaris, sleep } from './_menu-admin-jsdom.mjs';

const html = bacaHtml(process.argv);
const J = JSON.stringify;
const KHUSUS = '__erapor_kelola_mapel_v1__';
const users = [
  u('jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'Administrator Aplikasi e-Rapor'),
  u('noni', 'Noni, S.Pd', 'walas', 'Wali Kelas VII A'),
  u('merry', 'Merry Monalisa, M.Pd', 'guru', 'Matematika (VII A)'),
];
const siswa = [siswaBaris('701', 'ANDI', 'VII A'), siswaBaris('711', 'CICI', 'VII B'), siswaBaris('801', 'DODI', 'VIII A')];
// Baris khusus palsu dari akun bukan admin untuk VIII A: harus diabaikan.
const palsu = J({ items: [{ kunci: 'Matematika', nama: 'Matematika Palsu', kelompok: 'wajib', nonaktif: false, alias: [] }], oleh: 'merry', waktu: '2026-12-01T00:00:00Z' });
const server = buatServer({
  users, siswa,
  nilai: [nilaiBaris('701', 'Informatika', 88), nilaiBaris('701', 'Koding dan Kecerdasan Artifisial', 84)],
  tpList: [{ id_tp: 'TP1', teacher_key: '__erapor__', kelas: 'VIII A', mapel: KHUSUS, deskripsi_tp: '0/1|' + palsu }],
});
const st = pemeriksa();
const { check } = st;
const isiTerakhir = () => {
  const k = server.kiriman.filter(x => x.action === 'saveTpScope').at(-1);
  return k && { k, data: JSON.parse(k.items.map(x => x.replace(/^\d+\/\d+\|/, '')).join('')) };
};
const barisMapel = (d, nama) => [...d.doc.querySelectorAll('#main-content tbody tr')].find(tr => tr.cells[0].textContent.trim().startsWith(nama));
async function kirimForm(d, nama, kelompok) {
  d.doc.getElementById('nama-kelola-mapel').value = nama;
  if (kelompok) d.doc.getElementById('kelompok-kelola-mapel').value = kelompok;
  d.doc.querySelector('#main-content form').dispatchEvent(new d.win.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(150);
}
const pesan = d => d.doc.getElementById('pesan-kelola-mapel')?.textContent || '';
const KUNCI_JEPANG = `mapel:${encodeURIComponent('VII A')}:${encodeURIComponent('bahasa jepang')}`;

{
  const d = await perangkat(html, server, 'ADMIN');
  await masuk(d, 'jauhari.saputra');
  const urut = [...d.doc.querySelectorAll('#sidebar-menu .nav-btn')].map(b => b.id.replace('nav-', ''));
  check(urut.indexOf('kelola-mapel') === urut.indexOf('atur-pengampu') + 1, 'Menu Kelola Mata Pelajaran tepat setelah Atur Guru Pengampu');
  check(d.ev(`getStrukturKurikulumSmp('VII A').wajib === MAPEL_WAJIB && getStrukturKurikulumSmp('VII A').layanan === MAPEL_BK`),
    'Tanpa pengaturan: struktur mapel SMP sama persis dengan bawaan');
  check(d.ev(`labelMapelCetak('Pendidikan Agama dan Budi Pekerti', { kelas: 'VIII A', biodata: { agama: 'Buddha' } })`) === 'Pendidikan Agama Buddha dan Budi Pekerti',
    'Baris khusus dari akun bukan admin diabaikan; label Agama tetap sesuai agama siswa');
  check(!d.ev(`namaTampilMapel('Matematika', 'VIII A')`).includes('Palsu'), 'Nama palsu dari akun guru tidak dipakai');

  d.ev(`navigate('kelola-mapel')`);
  check(d.doc.querySelectorAll('#main-content tbody tr').length === 13, 'VII A menampilkan 13 mapel bawaan (10 wajib, Koding, Bahasa Mandarin, BK)');
  check(/Layanan \(BK\)/.test(barisMapel(d, 'Bimbingan dan Konseling')?.textContent || ''), 'BK masuk kelompok Layanan (BK)');

  // Tambah mapel muatan lokal
  await kirimForm(d, 'Bahasa  Jepang', 'muatanLokal');
  let akhir = isiTerakhir();
  check(akhir && akhir.k.mapel === KHUSUS && akhir.k.kelas === 'VII A' && akhir.k.teacher_key === '__erapor__', 'Tambah mapel disimpan lewat saveTpScope baris khusus kelas VII A');
  check(akhir && akhir.data.oleh === 'jauhari.saputra' && akhir.data.waktu && akhir.data.items.some(m => m.kunci === KUNCI_JEPANG && m.nama === 'Bahasa Jepang' && m.kelompok === 'muatanLokal'),
    'Isi baris khusus memuat item, oleh (username admin) dan waktu');
  check(d.ev(`getMapelForContext('VII A')`).includes(KUNCI_JEPANG) && !d.ev(`getMapelForContext('VII B')`).includes(KUNCI_JEPANG), 'Bahasa Jepang hanya muncul di VII A');
  check(/Tersimpan ke database/.test(pesan(d)), 'Pesan tersimpan tampil');
  check(!server.kiriman.some(k => ['addTP', 'addUser', 'updateUser', 'saveNilai'].includes(k.action)), 'Tidak memakai addTP atau aksi lain');

  // Nama ganda ditolak
  const n = server.kiriman.length;
  await kirimForm(d, 'matematika', 'wajib');
  check(server.kiriman.length === n && /sudah dipakai/.test(pesan(d)), 'Nama yang sudah dipakai ditolak tanpa menyimpan');

  // Ubah nama Informatika
  barisMapel(d, 'Informatika').querySelector('button[aria-label^="Edit"]').click();
  await kirimForm(d, 'Teknologi Informasi', 'wajib');
  check(d.ev(`namaTampilMapel('Informatika', 'VII A')`) === 'Teknologi Informasi' && d.ev(`namaTampilMapel('Informatika', 'VII B')`) === 'Informatika', 'Ubah nama hanya berlaku di VII A');
  check(d.ev(`namaMapelDikenal('Informatika', 'VII A')`).includes('Informatika'), 'Nama lama tetap dikenali (kolom Ampu / impor nilai)');

  // Hapus dan pulihkan Koding
  barisMapel(d, 'Koding dan Kecerdasan Artifisial').querySelector('button[aria-label^="Hapus"]').click();
  await sleep(150);
  check(!d.ev(`getMapelForContext('VII A')`).includes('Koding dan Kecerdasan Artifisial'), 'Koding dihapus dari VII A');
  check(d.ev(`db.siswa.find(s => s.nis === '701').nilaiMapel['Koding dan Kecerdasan Artifisial'].nilai`) === 84, 'Nilai Koding yang sudah ada tidak dihapus');
  barisMapel(d, 'Koding dan Kecerdasan Artifisial').querySelector('button[aria-label^="Pulihkan"]').click();
  await sleep(150);
  check(d.ev(`getMapelForContext('VII A')`).includes('Koding dan Kecerdasan Artifisial'), 'Koding dipulihkan');

  // Gagal simpan: daftar tidak berubah
  server.gagal = 'Server sibuk';
  await kirimForm(d, 'Bahasa Korea', 'muatanLokal');
  check(/gagal disimpan/.test(pesan(d)) && !d.ev(`JSON.stringify(getMapelForContext('VII A'))`).includes('korea'), 'Bila server gagal, pesan tampil dan mapel tidak ditambahkan');
  server.gagal = null;
  check(JSON.parse(d.win.localStorage.getItem('erapor_smp_kelola_mapel_v1'))['VII A'].length === 3, 'Salinan pengaturan tersimpan di browser (erapor_smp_kelola_mapel_v1)');
  check(d.galat.length === 0, 'Tanpa galat di perangkat admin');
  d.close();
}

// Perangkat lain (laptop walas) membaca pengaturan dari database
server.nilai.push(nilaiBaris('701', KUNCI_JEPANG, 86));
{
  const d = await perangkat(html, server, 'WALAS');
  await masuk(d, 'noni');
  check(!d.doc.getElementById('nav-kelola-mapel') && !d.ev(`bolehMenu('kelola-mapel')`), 'Walas tidak melihat menu Kelola Mata Pelajaran');
  check(d.ev(`getMapelForContext('VII A')`).includes(KUNCI_JEPANG) && d.ev(`namaTampilMapel('Informatika', 'VII A')`) === 'Teknologi Informasi', 'Laptop lain memakai pengaturan dari database');
  d.ev(`selectedKelas = 'VII A'; selectedMapel = ${J(KUNCI_JEPANG)}; navigate('input-nilai')`);
  const opsi = [...d.doc.querySelectorAll('#main-content select option')].find(o => o.value === KUNCI_JEPANG);
  check(opsi && opsi.textContent.trim() === 'Bahasa Jepang', 'Input nilai: pilihan mapel menampilkan "Bahasa Jepang"');
  const rapor = d.ev(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '701'))`);
  check(rapor.includes('>Bahasa Jepang<') && rapor.includes('>Teknologi Informasi<') && rapor.includes('Mata Pelajaran Pilihan &amp; Muatan Lokal'), 'Cetak rapor memakai nama baru dan mapel tambahan');
  d.ev(`navigate('leger')`);
  check(d.doc.getElementById('main-content').textContent.includes('Bahasa Jepang'), 'Leger menampilkan nama mapel tambahan');
  check(d.galat.length === 0, 'Tanpa galat di perangkat walas');
  d.close();
}

console.log(st.ok ? '\nSEMUA LULUS' : '\nADA YANG GAGAL');
process.exit(st.ok ? 0 : 1);
