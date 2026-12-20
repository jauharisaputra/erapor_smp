// Uji menu "Atur Guru Pengampu" (diporting dari e-Rapor SMK PR #12) untuk e-Rapor SMP: admin menetapkan guru per
// kelas+mapel, tersimpan sebagai baris khusus tab TP (saveTpScope, __erapor_pengampu_v1__), dipakai Pengajar Aktif,
// Progres Rapor, dan Nilai Belum Diisi & Pengingat, tanpa mengubah kepemilikan penilaian (hanyaLihatPenilaian).
// Jalankan: node tests/atur-pengampu.mjs index.html  (butuh jsdom@26)
import { createHash } from 'node:crypto';
import { bacaHtml, buatServer, perangkat, masuk, pemeriksa, u, nilaiBaris, siswaBaris, sleep } from './_menu-admin-jsdom.mjs';

const html = bacaHtml(process.argv);
const J = JSON.stringify;
const MAPEL_KHUSUS = '__erapor_pengampu_v1__';
const MTK = 'Matematika', ING = 'Bahasa Inggris', IPS = 'Ilmu Pengetahuan Sosial', IPA = 'Ilmu Pengetahuan Alam',
  BI = 'Bahasa Indonesia', KODING = 'Koding dan Kecerdasan Artifisial';
const users = [
  u('jauhari.saputra', 'Jauhari Saputra, S.Kom.', 'admin', 'Administrator Aplikasi e-Rapor'),
  u('a.siswanto', 'A. Siswanto, S.Pd.Kim', 'admin', 'Waka Kurikulum'),
  u('noni', 'Noni, S.Pd', 'walas', 'Wali Kelas VII A | Matematika (VII A, VII B)'),
  u('hevan.artur', 'Hevan Artur, S.Pd', 'walas', 'Wali Kelas VII B'),
  u('merry', 'Merry Monalisa, M.Pd', 'guru', 'Matematika (VII A)'),
  u('along', 'Along, S.Pd', 'guru', 'Bahasa Inggris (Kelas VII, VIII)'),
  u('reweni', 'Reweni, S.Pd', 'guru', 'Guru Mata Pelajaran'),
  u('jss', 'Jauhari Saputra', 'walas', 'Wali Kelas VIII A'),
];
const siswa = [
  siswaBaris('701', 'ANDI', 'VII A'), siswaBaris('702', 'BUDI', 'VII A'),
  siswaBaris('711', 'CICI', 'VII B'), siswaBaris('801', 'DODI', 'VIII A'),
];
const idReweni = createHash('sha256').update('erapor-smp/reweni').digest('hex');
const komponenReweni = J({ pengaturanGuru: { [`${idReweni}/2026/2027 Ganjil`]: { disimpanPada: 1765000000000, revisi: 1, config: { kkm: 70, jumlahTp: 1 } } } });
const awalServer = () => buatServer({
  users, siswa,
  nilai: [nilaiBaris('701', IPA, 80, { komponen_json: komponenReweni }), nilaiBaris('702', IPA, 78, { komponen_json: komponenReweni })],
  tpList: [{ id_tp: 'TP1', teacher_key: 'reweni', kelas: 'VII A', mapel: IPS, deskripsi_tp: 'memahami interaksi sosial' }],
});
const server = awalServer();
const st = pemeriksa();
const { check } = st;
const pengampu = (d, kelas, mapel) => d.ev(`pengampuKelasMapel(${J(kelas)}, ${J(mapel)}).map(u => u.username)`);
const baris = (d, kelas, mapel) => [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].find(tr => tr.dataset.kelas === kelas && tr.dataset.mapel === mapel);
async function pilih(d, tr, ke, nilai) {
  const sel = tr.querySelector(`select[data-guru-ke="${ke}"]`);
  sel.value = nilai;
  sel.dispatchEvent(new d.win.Event('change', { bubbles: true }));
  await sleep(150);
}
const isiTerakhir = () => {
  const k = server.kiriman.filter(x => x.action === 'saveTpScope').at(-1);
  return k && { k, data: JSON.parse(k.items.map(x => x.replace(/^\d+\/\d+\|/, '')).join('')) };
};

// 1-2. Admin
{
  const d = await perangkat(html, server, 'ADMIN');
  await masuk(d, 'jauhari.saputra');
  check(!!d.doc.getElementById('nav-atur-pengampu'), 'Menu Atur Guru Pengampu ada di sidebar admin');
  const urut = [...d.doc.querySelectorAll('#sidebar-menu .nav-btn')].map(b => b.id.replace('nav-', ''));
  check(urut.indexOf('atur-pengampu') === urut.indexOf('akun-guru') + 1, 'Menu Atur Guru Pengampu tepat setelah Akun Guru');
  d.ev(`navigate('atur-pengampu')`);
  check(baris(d, 'VII A', ING)?.dataset.statusPengampu === 'ampu' && baris(d, 'VII A', ING).querySelector('select[data-guru-ke="0"]').value === 'along',
    'Bahasa Inggris VII A: "Dari data Ampu", isian awal Along');
  const mtk = baris(d, 'VII A', MTK);
  check(mtk?.dataset.statusPengampu === 'ganda' && mtk.querySelector('select[data-guru-ke="0"]').value === '', 'Matematika VII A (Noni & Merry di Ampu): perlu dipilih, tanpa isian awal');
  check(baris(d, 'VII B', MTK)?.querySelector('select[data-guru-ke="0"]').value === 'noni', 'Matematika VII B: Noni (Ampu Merry hanya VII A)');
  check(baris(d, 'VII A', IPS)?.dataset.statusPengampu === 'nilai' && baris(d, 'VII A', IPS).querySelector('select[data-guru-ke="0"]').value === 'reweni',
    'IPS VII A (Ampu umum): saran dari pemilik TP (Reweni)');
  check(baris(d, 'VII A', KODING)?.dataset.statusPengampu === 'pilihan', 'Koding tanpa guru dan nilai: status mapel pilihan');
  check(baris(d, 'VII A', BI)?.dataset.statusPengampu === 'kosong', 'Bahasa Indonesia tanpa guru: belum ada guru');
  d.ev(`filterStatusAturPengampu = 'perlu'; navigate('atur-pengampu')`);
  const perlu = [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].map(tr => `${tr.dataset.kelas}|${tr.dataset.mapel}`);
  check(perlu.includes(`VII A|${MTK}`) && perlu.includes(`VII A|${BI}`) && !perlu.includes(`VII A|${ING}`) && !perlu.includes(`VII A|${KODING}`), `Filter "Perlu dicek" (${perlu.length} baris)`);
  d.ev(`filterStatusAturPengampu = 'semua'; navigate('atur-pengampu')`);

  await pilih(d, baris(d, 'VII A', MTK), 0, 'merry monalisa');
  const { k, data } = isiTerakhir() || {};
  check(k?.teacher_key === '__erapor__' && k.mapel === MAPEL_KHUSUS && k.kelas === '', 'Disimpan lewat saveTpScope ke baris khusus tab TP');
  const entri = data && Object.values(data.aturan).find(e => e.mapel === MTK);
  check(data?.oleh === 'jauhari.saputra' && entri?.kelas === 'VII A' && J(entri.guru) === '["merry"]' && entri.oleh === 'jauhari.saputra' && !!data.waktu,
    `Isi baris: ${J(data)}`);
  check(J(pengampu(d, 'VII A', MTK)) === '["merry"]', 'Setelah diatur, Matematika VII A = Merry');
  check(baris(d, 'VII A', MTK)?.dataset.statusPengampu === 'diatur' && /Tersimpan di database/.test(baris(d, 'VII A', MTK).textContent), 'Baris "Ditetapkan admin" + "Tersimpan di database"');
  check(J(pengampu(d, 'VII B', MTK)) === '["noni"]', 'Kelas lain tetap dari Ampu (Matematika VII B = Noni)');

  await pilih(d, baris(d, 'VII A', IPA), 0, 'along');
  await pilih(d, baris(d, 'VII A', IPA), 1, 'reweni');
  check(J(pengampu(d, 'VII A', IPA).sort()) === '["along","reweni"]', 'Guru kedua tersimpan (IPA VII A: Along, Reweni)');
  check(Object.keys(isiTerakhir().data.aturan).length === 2, 'Satu baris khusus memuat semua penetapan (2 kelas-mapel)');

  server.gagal = 'Uji gagal';
  await pilih(d, baris(d, 'VII B', MTK), 0, 'merry monalisa');
  server.gagal = null;
  check(J(pengampu(d, 'VII B', MTK)) === '["noni"]' && /Belum tersimpan: Uji gagal/.test(baris(d, 'VII B', MTK).textContent),
    'Bila Sheets menolak, pilihan tidak berlaku dan baris menampilkan "Belum tersimpan"');
  check(d.ev(`db.tpList.every(t => !String(t.mapel).startsWith('__erapor_'))`), 'Baris khusus tidak masuk daftar TP biasa');

  // satu orang dua akun
  await pilih(d, baris(d, 'VIII A', 'Informatika'), 0, 'jauhari saputra');
  check(d.ev(`samaOrangGuru(db.users.find(u => u.username === 'jss'), akunDariAturan(aturanPengampu('VIII A', 'Informatika'))[0])`),
    'Akun kedua orang yang sama (jss) dianggap orang yang sama dengan pengampu yang ditetapkan');
  check(d.galat.length === 0, 'Tanpa galat skrip');
  d.close();
}

// 3. Perangkat lain (guru Merry): Pengajar Aktif mengikuti database; kepemilikan penilaian tidak berubah
{
  const d = await perangkat(html, server, 'MERRY');
  await masuk(d, 'merry');
  check(J(pengampu(d, 'VII A', MTK)) === '["merry"]', 'Perangkat lain membaca penetapan dari Sheets');
  d.ev(`selectedKelas = 'VII A'; selectedMapel = 'Matematika'; navigate('input-nilai')`);
  const teks = d.doc.getElementById('main-content').textContent.replace(/\s+/g, ' ');
  check(/Pengajar Aktif Merry Monalisa, M\.Pd/.test(teks), 'Pengajar Aktif Matematika VII A = Merry (ditetapkan admin)');
  d.ev(`selectedKelas = 'VII A'; selectedMapel = ${J(IPA)}; navigate('input-nilai')`);
  const teks2 = d.doc.getElementById('main-content').textContent.replace(/\s+/g, ' ');
  check(/Pengajar Aktif Along, S\.Pd, Reweni, S\.Pd/.test(teks2), 'Pengajar Aktif IPA VII A = dua guru yang ditetapkan');
  const lihat = d.ev(`hanyaLihatPenilaian('VII A', ${J(IPA)})?.nama || null`);
  check(lihat === 'Reweni, S.Pd', `Kepemilikan penilaian tetap: nilai IPA VII A disimpan Reweni, akun lain tetap lihat-saja (${lihat})`);
  check(d.ev(`db.tpList.length`) === 1, 'Daftar TP biasa tetap 1 baris (baris khusus disaring)');
  check(!d.doc.getElementById('nav-atur-pengampu'), 'Guru tidak melihat menu Atur Guru Pengampu');
  d.win.__alert.length = 0;
  d.ev(`navigate('atur-pengampu')`);
  check(d.win.__alert.some(a => /ditolak/i.test(a)), 'Navigasi langsung oleh guru ditolak');
  const n = server.kiriman.length;
  const hasil = await d.ev(`simpanAturPengampu('VII A', 'Matematika', ['noni'])`);
  check(hasil.ok === false && server.kiriman.length === n, 'Guru tidak bisa menyimpan penetapan');
  d.close();
}

// 4. Wali kelas: pengingat & progres memakai penetapan; pilihan lokal tidak menimpa
{
  const d = await perangkat(html, server, 'WALAS', { local: { erapor_smp_pengampu_pengingat_v1: J({ [`VII A||${MTK}`]: 'noni' }) } });
  await masuk(d, 'noni');
  server.nilai.push(nilaiBaris('701', MTK, 80)); // BUDI belum
  await d.ev('syncFromGoogleSheets()');
  d.ev(`navigate('nilai-belum-diisi')`);
  const b = d.ev(`(() => { const b = dataNilaiBelumDiisi(['VII A']).find(b => b.mapel === 'Matematika'); return b && { guru: b.pengampu?.nama, ditetapkan: b.ditetapkan, manual: b.dipilihManual }; })()`);
  check(b?.guru === 'Merry Monalisa, M.Pd' && b.ditetapkan && !b.manual, `Pengingat Matematika VII A ke Merry (penetapan admin mengalahkan pilihan lokal): ${J(b)}`);
  check(/Ditetapkan admin/.test(d.doc.getElementById('main-content').textContent), 'Tabel pengingat menandai "Ditetapkan admin"');
  const prog = d.ev(`dataProgresRapor(['VII A']).find(b => b.mapel === 'Matematika')?.pengampu.map(u => u.nama)`);
  check(J(prog) === '["Merry Monalisa, M.Pd"]', `Progres Rapor Matematika VII A = Merry (${J(prog)})`);
  d.close();
}

// 5. Admin: kembali ke Ampu, pilihan admin di menu pengingat tersimpan ke database
{
  const d = await perangkat(html, server, 'ADMIN2');
  await masuk(d, 'a.siswanto');
  d.ev(`navigate('atur-pengampu')`);
  baris(d, 'VII A', IPA).querySelector('button').click();
  await sleep(150);
  check(J(pengampu(d, 'VII A', IPA)) === '["reweni"]' && !Object.values(isiTerakhir().data.aturan).some(e => e.mapel === IPA),
    'Tombol "Kembali ikuti data Ampu" menghapus penetapan IPA VII A (kembali ke cadangan: penyimpan nilai)');
  check(isiTerakhir().data.oleh === 'a.siswanto' && Object.values(isiTerakhir().data.aturan).some(e => e.mapel === MTK),
    'Admin kedua menyimpan ulang tanpa menghapus penetapan admin pertama');
  const n = server.kiriman.length;
  d.ev(`kelasPengingat = 'VII A'; navigate('nilai-belum-diisi')`);
  d.ev(`(() => { const sel = [...document.querySelectorAll('#main-content select[data-mapel]')].find(s => s.dataset.mapel === 'Bahasa Indonesia'); sel.value = 'reweni'; pilihPengampuPengingat(sel); })()`);
  await sleep(150);
  check(server.kiriman.length === n + 1 && Object.values(isiTerakhir().data.aturan).some(e => e.mapel === BI && J(e.guru) === '["reweni"]'),
    'Pilihan admin di menu pengingat tersimpan ke database');
  d.close();
}

// 6. Muat ulang: data terbaru berlaku; filter guru
{
  const d = await perangkat(html, server, 'ADMIN3');
  await masuk(d, 'jauhari.saputra');
  check(J(pengampu(d, 'VII A', BI)) === '["reweni"]' && J(pengampu(d, 'VII A', MTK)) === '["merry"]', 'Setelah muat ulang: penetapan terbaru berlaku');
  d.ev(`filterGuruAturPengampu = 'merry monalisa'; navigate('atur-pengampu')`);
  const r = [...d.doc.querySelectorAll('#tabel-atur-pengampu tr[data-kelas]')].map(tr => `${tr.dataset.kelas}|${tr.dataset.mapel}`);
  check(r.includes(`VII A|${MTK}`), `Filter guru Merry menampilkan Matematika VII A (${r.join(', ')})`);
  d.close();
}

// 7. Baris dari akun non-admin dan baris rusak diabaikan
{
  const palsu = awalServer();
  palsu.tpList.push({ id_tp: 'TP1', teacher_key: '__erapor__', kelas: '', mapel: MAPEL_KHUSUS,
    deskripsi_tp: '0/1|' + J({ aturan: { x: { kelas: 'VII A', mapel: ING, guru: ['reweni'], oleh: 'along', waktu: '' } }, oleh: 'along', waktu: '' }) });
  const d = await perangkat(html, palsu, 'PALSU');
  await masuk(d, 'jauhari.saputra');
  check(J(pengampu(d, 'VII A', ING)) === '["along"]', 'Baris dari akun non-admin diabaikan (Bahasa Inggris tetap Along)');
  d.close();
  const rusak = awalServer();
  rusak.tpList.push({ id_tp: 'TP1', teacher_key: '__erapor__', kelas: '', mapel: MAPEL_KHUSUS, deskripsi_tp: '0/1|{bukan json' });
  const d2 = await perangkat(html, rusak, 'RUSAK');
  await masuk(d2, 'jauhari.saputra');
  check(J(pengampu(d2, 'VII A', ING)) === '["along"]' && d2.galat.length === 0, 'Baris rusak diabaikan tanpa galat');
  d2.close();
}
console.log(st.ok ? '\nSEMUA LULUS' : '\nADA YANG GAGAL');
process.exit(st.ok ? 0 : 1);
