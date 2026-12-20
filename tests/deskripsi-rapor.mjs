// Regresi: deskripsi cetak rapor disusun dari TP yang berlaku, bukan teks lama di Sheets.
// Jalankan: node tests/deskripsi-rapor.mjs (tanpa dependensi tambahan).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function ambilFungsi(nama) {
  const awal = html.search(new RegExp(`\\n\\s*(async\\s+)?function ${nama}\\(`));
  assert.ok(awal >= 0, `fungsi ${nama} tidak ditemukan`);
  const buka = html.indexOf("{", html.indexOf(")", awal));
  let kedalaman = 0;
  for (let i = buka; i < html.length; i++) {
    if (html[i] === "{") kedalaman++;
    else if (html[i] === "}" && --kedalaman === 0) return html.slice(awal, i + 1);
  }
  throw new Error(`fungsi ${nama} tidak tertutup`);
}

const sumber = [
  "idAkunPenilaian", "indeksKodeTp", "susunDeskripsiTp", "terapkanKetercapaianOtomatis",
  "kunciGuruTp", "usernameGuruTp", "tpMilikAkun",
  "siapkanIdPenilaianGuruTp", "pemilikPenilaian", "guruPenilaiTerakhir", "tpBerlakuUntukRapor",
  "samakanTeks", "guruDariDeskripsi", "namaAkunGuru", "pengaturanValid", "penilaianGuruLain", "pengaturanDariNilai",
  "hanyaLihatPenilaian", "deskripsiRapor"
].map(ambilFungsi).join("\n");
const pengaturanBawaan = html.match(/const pengaturanBawaan = \{[^}]*\};/)[0];

function konteks({ tpList, siswa = [], users = [] }) {
  const ctx = {
    db: { tpList, siswa, users },
    crypto: globalThis.crypto,
    TextEncoder,
    periodePenilaian: () => "2026/2027 Ganjil",
    nilaiSebelumDraf: new WeakMap()
  };
  vm.createContext(ctx);
  vm.runInContext(`
    var currentUser = null;
    var getActiveTeacherKey = () => String(currentUser?.username || 'default').toLowerCase();
    var akunPenilaian = () => String(currentUser?.loginUsername || currentUser?.username || '').toLowerCase();
    var getScopeKey = (kelas, mapel) => JSON.stringify([akunPenilaian(), String(kelas).trim().toUpperCase(), mapel]);
    var ambilAlihPenilaian = new Set();
    ${pengaturanBawaan}
    const idPenilaianGuruTp = new Map();
    ${sumber}
    this.idPenilaianGuruTp = idPenilaianGuruTp;`, ctx);
  return ctx;
}

const tpLama = [
  "mengomunikasikan hasil kajian Perubahan sosial Budaya",
  "menelaah peran masyarakat dan negara",
  "menganalisis integrasi bangsa dengan prinsip kebhinekaan"
];
const tpBaru = [
  "menganalisis pergerakan nasional dan peristiwa proklamasi kemerdekaan Indonesia",
  "menjelaskan perdagangan internasional dan kerja sama ekonomi antarnegara",
  "menganalisis pengaruh globalisasi terhadap kehidupan sosial, budaya, dan ekonomi"
];
const scope = (teacherKey, kelas, teks) => teks.map((t, i) => ({ id: `TP${i + 1}`, mapel: "IPS", teks: t, teacherKey, kelas }));
const deskripsiLama = `Menunjukkan penguasaan yang baik dalam ${tpLama[0]}, ${tpLama[1]}. Perlu pendampingan lebih lanjut dalam ${tpLama[2]}.`;
const harapan = `Menunjukkan penguasaan yang baik dalam ${tpBaru[0]}, ${tpBaru[2]}. Perlu pendampingan lebih lanjut dalam ${tpBaru[1]}.`;
const nilai = (extra = {}) => ({ nilai: 67, tercapai: ["TP1", "TP3"], perluBimbingan: ["TP2"], deskripsi: deskripsiLama, ...extra });
const siswa = (n) => ({ nis: "S1", kelas: "VIII A", nilaiMapel: { IPS: n } });

// 1. TP diubah setelah nilai disimpan: cetak memakai TP terbaru guru mapel kelas itu.
{
  const s = siswa(nilai());
  const ctx = konteks({ tpList: scope("guru.ips", "VIII A", tpBaru), siswa: [s] });
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), harapan);
}

// 2. Penyusunan sama persis dengan deskripsi di layar Input Nilai.
{
  const ctx = konteks({ tpList: [] });
  const data = { nilai: 67, sumatifLingkup: [65, 60, 65] };
  ctx.terapkanKetercapaianOtomatis("IPS", data, { kkm: 65 }, tpBaru.map(teks => ({ teks })));
  assert.deepEqual([...data.tercapai], ["TP1", "TP3"]);
  assert.equal(data.deskripsi, harapan);
}

// 3. Dua akun punya TP untuk kelas+mapel yang sama: pakai guru yang terakhir menyimpan nilai.
{
  const ctx0 = konteks({ tpList: [] });
  const idGuru = await ctx0.idAkunPenilaian("guru.ips");
  const s = siswa(nilai({ pengaturanGuru: { [`${idGuru}/2026/2027 Ganjil`]: { revisi: 1, disimpanPada: 100 } } }));
  const ctx = konteks({
    tpList: [...scope("admin", "VIII A", ["TP bawaan 1", "TP bawaan 2", "TP bawaan 3"]), ...scope("guru.ips", "VIII A", tpBaru)],
    siswa: [s]
  });
  // Sebelum id guru dihitung, guru belum bisa dipastikan: tetap teks tersimpan.
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), deskripsiLama);
  await ctx.siapkanIdPenilaianGuruTp();
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), harapan);
}

// 4. Kode TP melebihi daftar TP yang ada: tetap memakai deskripsi tersimpan.
{
  const s = siswa(nilai({ perluBimbingan: ["TP2", "TP4"] }));
  const ctx = konteks({ tpList: scope("guru.ips", "VIII A", tpBaru), siswa: [s] });
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), deskripsiLama);
}

// 5. Tanpa status TP (data lama/impor): deskripsi tersimpan tidak diubah.
{
  const s = siswa({ nilai: 80, tercapai: [], perluBimbingan: [], deskripsi: "Teks impor" });
  const ctx = konteks({ tpList: scope("guru.ips", "VIII A", tpBaru), siswa: [s] });
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), "Teks impor");
}

// 6. TP milik kelas lain tidak dipakai; TP global mapel dipakai bila guru belum membuat TP sendiri.
{
  const s = siswa(nilai());
  const ctx = konteks({
    tpList: [...scope("guru.ips", "IX A", tpLama), ...scope(undefined, undefined, tpBaru).map(({ teacherKey, kelas, ...tp }) => tp)],
    siswa: [s]
  });
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), harapan);
}

// 7. Akun tanpa TP sendiri (mis. wali kelas membuka IPA) melihat TP guru mapel kelas itu,
//    bukan TP referensi bawaan, dan mengedit salinannya tidak mengubah TP guru mapel.
{
  const ctx = konteks({ tpList: [
    ...scope("guru.ipa", "IX A", tpLama),
    ...scope(undefined, "IX A", tpBaru)
  ] });
  vm.runInContext(`
    currentUser = { username: "wali.ix", idPenilaian: "id-wali" };
    const getPenilaianConfig = () => ({ jumlahTp: 3 });
    const tpSamakanAktif = () => false;
    const kelasSejenjangLain = () => [];
    const getReferensiMapel = () => ({ atpTp: ["referensi 1", "referensi 2", "referensi 3"] });
    ${ambilFungsi("getTpListForScope")}
    this.getTpListForScope = getTpListForScope;`, ctx);
  const tp = ctx.getTpListForScope("IX A", "IPS");
  assert.deepEqual([...tp.map(t => t.teks)], tpLama);
  tp[0].teks = "diubah";
  assert.equal(ctx.db.tpList[0].teks, tpLama[0]);
  assert.deepEqual([...ctx.getTpListForScope("IX B", "IPS").map(t => t.teks)], ["referensi 1", "referensi 2", "referensi 3"]);
}

// 8. Nama pada TP lama ditautkan ke username yang dipakai saat menyimpan nilai.
{
  const ctx0 = konteks({ tpList: [] });
  const idGuru = await ctx0.idAkunPenilaian("guru.inggris");
  const data = nilai({ nilai: 55, tercapai: ["TP1", "TP2"], perluBimbingan: [], pengaturanGuru: {
    [`${idGuru}/2026/2027 Ganjil`]: { disimpanPada: 100 }
  } });
  const s = { kelas: "VIII A", nilaiMapel: { "Bahasa Inggris": data } };
  const objectives = ["memahami teks eksposisi", "menangkap informasi penting"];
  const ctx = konteks({
    tpList: [
      ...scope("Guru Simulasi", "VIII A", objectives),
      ...scope("akun-lain", "VIII A", ["TP lain 1", "TP lain 2"]),
      ...scope(undefined, "VIII A", ["TP global 1", "TP global 2"])
    ].map(tp => ({ ...tp, mapel: "Bahasa Inggris" })),
    siswa: [s],
    users: [{ nama: "Guru Simulasi", username: "guru.inggris" }]
  });
  await ctx.siapkanIdPenilaianGuruTp();
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data),
    "Menunjukkan penguasaan yang baik dalam memahami teks eksposisi, menangkap informasi penting.");
  assert.deepEqual([...ctx.tpMilikAkun("VIII A", "Bahasa Inggris", "guru.inggris").map(tp => tp.teks)], objectives);
  assert.equal(data.nilai, 55);
  ctx.nilaiSebelumDraf.set(s, new Map([["Bahasa Inggris", {}]]));
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data), deskripsiLama);
  ctx.nilaiSebelumDraf.delete(s);
  ctx.db.users.push({ nama: "Guru Simulasi", username: "orang.lain" });
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data), deskripsiLama);
  ctx.db.tpList = ctx.db.tpList.filter(tp => tp.teacherKey === "akun-lain");
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data), deskripsiLama);
}

// 9. Layar guru dan tabel cetak memakai pembentuk deskripsi yang sama.
assert.match(ambilFungsi("buildSingleRaporHtml"), /\$\{deskripsiRapor\(s, mapel, data\) \|\| "-"\}/);
assert.match(ambilFungsi("renderInputNilai"), /deskripsiRapor\(s, mapelAktif, sumber\)/);

// 10. Data lama tanpa kode TP bisa dipulihkan dari komponen lengkap dan KKM tersimpan.
{
  const s = siswa(nilai({ tercapai: [], perluBimbingan: [], sumatifLingkup: [65, 60, 65], kktp: 65 }));
  const ctx = konteks({ tpList: scope("guru.ips", "VIII A", tpBaru), siswa: [s] });
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), harapan);
  assert.deepEqual(s.nilaiMapel.IPS.tercapai, []);
  delete s.nilaiMapel.IPS.kktp;
  assert.equal(ctx.deskripsiRapor(s, "IPS", s.nilaiMapel.IPS), deskripsiLama);
}

// 11. Wali kelas membuka mapel guru lain (Matematika VII A): TP dan pengaturan mengikuti guru yang
//     terakhir menyimpan nilai, bukan TP/pengaturan milik akun wali kelas sendiri. Hanya bisa dilihat.
{
  const ctx0 = konteks({ tpList: [] });
  const idFransiska = await ctx0.idAkunPenilaian("fransiska.tampubolon");
  const idSiswanto = await ctx0.idAkunPenilaian("a.siswanto");
  const idNoni = await ctx0.idAkunPenilaian("noni");
  const cfgFransiska = { kkm: 60, useBobot: true, bobotFormatif: 50, bobotSumatifLm: 20, bobotSumatifAkhir: 30,
    jumlahTp: 3, jumlahFormatif: 3, pakaiSumatifAkhir: true };
  const tpFransiska = ["bilangan bulat", "bilangan rasional", "rasio"];
  const mtk = (teacherKey, teks) => teks.map((t, i) => ({ id: `TP${i + 1}`, mapel: "Matematika", teks: t, teacherKey, kelas: "VII A" }));
  const data = {
    nilai: 61, tercapai: [], perluBimbingan: ["TP1", "TP2", "TP3"],
    deskripsi: `Perlu pendampingan lebih lanjut dalam ${tpFransiska.join(", ")}.`,
    formatif: [80, 80, 80], sumatifLingkup: [57.5, 53, 50], sumatifAkhir: 33.75, kktp: 60,
    pengaturanGuru: {
      [`${idFransiska}/2026/2027 Ganjil`]: { revisi: 5, disimpanPada: 300, config: cfgFransiska },
      [`${idSiswanto}/2026/2027 Ganjil`]: { revisi: 9, disimpanPada: 100, config: { ...cfgFransiska, kkm: 70 } }
    }
  };
  const s = { nis: "1434", kelas: "VII A", nilaiMapel: { Matematika: data } };
  const ctx = konteks({
    tpList: [
      ...mtk("fransiska tampubolon, s.pd", tpFransiska),
      ...mtk("noni, s.pd", ["operasi bilangan bulat dan pecahan"]),
      ...mtk("jauhari saputra, s.kom.", ["tes 1", "tes 2"])
    ],
    siswa: [s],
    users: [
      { nama: "Fransiska Tampubolon, S.Pd", username: "fransiska.tampubolon" },
      { nama: "Noni, S.Pd", username: "noni" },
      { nama: "A. Siswanto, S.Pd.Kim", username: "a.siswanto" }
    ]
  });
  await ctx.siapkanIdPenilaianGuruTp();
  vm.runInContext(`
    var penilaianConfigMap = {};
    const tpSamakanAktif = () => false;
    const kelasSejenjangLain = () => [];
    const getReferensiMapel = () => ({ atpTp: ["referensi 1", "referensi 2", "referensi 3"] });
    ${ambilFungsi("getPenilaianConfig")}
    ${ambilFungsi("getTpListForScope")}
    this.getPenilaianConfig = getPenilaianConfig;
    this.getTpListForScope = getTpListForScope;`, ctx);

  vm.runInContext(`currentUser = { username: "noni, s.pd", loginUsername: "noni", idPenilaian: "${idNoni}" };`, ctx);
  const lain = ctx.penilaianGuruLain("VII A", "Matematika");
  assert.equal(lain.nama, "Fransiska Tampubolon, S.Pd");
  const cfg = ctx.getPenilaianConfig("VII A", "Matematika");
  assert.deepEqual({ ...cfg }, cfgFransiska);
  assert.deepEqual([...ctx.getTpListForScope("VII A", "Matematika").map(t => t.teks)], tpFransiska);
  // Cetak rapor tetap memakai TP Bu Fransiska.
  assert.equal(ctx.deskripsiRapor(s, "Matematika", data), data.deskripsi);
  // Setelah memilih "Ubah sebagai guru mapel", akun itu kembali memakai lingkupnya sendiri.
  ctx.ambilAlihPenilaian.add(ctx.getScopeKey("VII A", "Matematika"));
  assert.equal(ctx.hanyaLihatPenilaian("VII A", "Matematika"), null);

  // Guru yang terakhir menyimpan tetap memakai pengaturannya sendiri.
  vm.runInContext(`currentUser = { username: "fransiska tampubolon, s.pd", loginUsername: "fransiska.tampubolon", idPenilaian: "${idFransiska}" };`, ctx);
  assert.equal(ctx.penilaianGuruLain("VII A", "Matematika"), null);
  // Akun yang dulu menyimpan tetapi bukan yang terakhir ikut melihat pengaturan guru terakhir.
  vm.runInContext(`currentUser = { username: "a. siswanto, s.pd.kim", loginUsername: "a.siswanto", idPenilaian: "${idSiswanto}" };`, ctx);
  assert.equal(ctx.penilaianGuruLain("VII A", "Matematika").config.kkm, 60);
}

// 12. Data lama tanpa penanda guru (Bahasa Inggris IX B): dua akun punya TP kelas itu, guru mapel
//     dikenali dari TP yang menyusun deskripsi tersimpan; layar wali kelas memakai TP tersebut.
{
  const tpAlong = ["Mendeskripsikan tumbuhan dan hewan secara umum", "Menyatakan ide-ide atau pengalaman pribadi dalam multimodal teks"];
  const ing = (teacherKey, teks) => teks.map((t, i) => ({ id: `TP${i + 1}`, mapel: "Bahasa Inggris", teks: t, teacherKey, kelas: "IX B" }));
  const deskripsiAlong = `Perlu pendampingan lebih lanjut dalam ${tpAlong.join(", ")}.`;
  const data = { nilai: 55, tercapai: [], perluBimbingan: ["TP1", "TP2"], deskripsi: deskripsiAlong,
    formatif: [], sumatifLingkup: [50, 45], sumatifAkhir: 62, kktp: 60 };
  const s = { nis: "1364", kelas: "IX B", nilaiMapel: { "Bahasa Inggris": data } };
  const ctx = konteks({
    tpList: [...ing("along, s.pd", tpAlong), ...ing("jauhari saputra, s.kom.", ["memahami teks eksposisi"])],
    siswa: [s],
    users: [{ nama: "Along, S.Pd", username: "along" }, { nama: "Fransiska Tampubolon, S.Pd", username: "fransiska.tampubolon" }]
  });
  assert.deepEqual([...ctx.tpBerlakuUntukRapor("IX B", "Bahasa Inggris").map(t => t.teks)], tpAlong);
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data), deskripsiAlong);
  vm.runInContext(`currentUser = { username: "fransiska tampubolon, s.pd", loginUsername: "fransiska.tampubolon", idPenilaian: "x" };`, ctx);
  const lain = ctx.penilaianGuruLain("IX B", "Bahasa Inggris");
  assert.equal(lain.nama, "Along, S.Pd");
  assert.deepEqual([...lain.tp.map(t => t.teks)], tpAlong);
  assert.equal(lain.config.kkm, 60);
  assert.equal(lain.config.jumlahTp, 2);
  assert.equal(lain.config.jumlahFormatif, 0);
  vm.runInContext(`currentUser = { username: "along, s.pd", loginUsername: "along", idPenilaian: "y" };`, ctx);
  assert.equal(ctx.penilaianGuruLain("IX B", "Bahasa Inggris"), null);
  // Deskripsi yang tidak cocok dengan TP mana pun: guru tetap tidak dipastikan, teks tersimpan dipakai.
  data.deskripsi = "Teks lain";
  assert.equal(ctx.tpBerlakuUntukRapor("IX B", "Bahasa Inggris"), null);
  assert.equal(ctx.deskripsiRapor(s, "Bahasa Inggris", data), "Teks lain");
}

// 13. Mode lihat saja menutup semua jalur yang mengubah nilai, TP, atau pengaturan.
for (const nama of ["simpanNilaiKeServer", "updateKomponenAsesmen", "resetNilaiSiswa", "resetNilaiKelasMapel",
  "openModalTP", "updatePenilaianConfigField", "handleImportNilaiExcel"]) {
  assert.match(ambilFungsi(nama), /tolakJikaHanyaLihat\(\)/, nama);
}
assert.match(ambilFungsi("renderInputNilai"), /<fieldset \$\{guruLain \? 'disabled' : ''\}/);

// 14. Cetak: layanan BK ikut di bawah tabel nilai bila muat; bagian B (ekstrakurikuler) sampai
// tanda tangan selalu mulai di halaman baru dan utuh, dengan judul "Lanjutan Rapor" ikut pindah.
{
  const css = html.slice(0, html.indexOf("</style>"));
  assert.match(css, /\.rapor-sheet\.rapor-hal-nilai \{\s*page-break-after: auto;\s*break-after: auto;/);
  assert.match(css, /\.rapor-penutup \{\s*page-break-before: always;\s*break-before: page;/);
  assert.match(css, /\.rapor-penutup, \.rapor-biodata-pengesahan \{\s*page-break-inside: avoid;/);
  assert.doesNotMatch(css, /\.rapor-lanjutan \{\s*page-break-inside: avoid;/);
  const cetak = ambilFungsi("buildSingleRaporHtml");
  assert.equal((cetak.match(/class="rapor-sheet rapor-hal-nilai /g) || []).length, 1);
  assert.equal((cetak.match(/class="rapor-sheet rapor-lanjutan /g) || []).length, 1);
  assert.ok(cetak.indexOf("rapor-hal-nilai") < cetak.indexOf("rapor-lanjutan"));
  // Bagian rapor disusun dari potongan (htmlBk, htmlKopLanjutan, htmlEkskul, ...) yang juga dipakai menu
  // Atur Halaman Cetak; urutan di templat rapor bawaan tetap sama.
  assert.match(cetak, /const htmlBk = `<div class="rapor-bk">/);
  assert.match(cetak, /const htmlKopLanjutan = `[^`]*Lanjutan Rapor/);
  assert.match(cetak, /const htmlEkskul = `[^]*?B\. EKSTRAKURIKULER/);
  const templat = cetak.slice(cetak.indexOf("const halamanNilaiHtml = `"));
  const penutup = templat.indexOf('<div class="rapor-penutup">');
  assert.ok(penutup > templat.indexOf("${htmlBk}") && penutup < templat.indexOf("${htmlKopLanjutan}"));
  assert.ok(templat.indexOf("${htmlKopLanjutan}") < templat.indexOf("${htmlEkskul}"));
}

// 14b. Pengaturan penilaian: kosong (0) bila guru belum pernah mengisi; nilai tidak bisa diinput,
// disimpan, atau diimpor sebelum KKM dan jumlah TP terisi; pengajar aktif mengikuti guru mapel.
{
  assert.match(html, /const pengaturanKosong = \{\s*kkm: 0,[^}]*jumlahTp: 0, jumlahFormatif: 0, pakaiSumatifAkhir: false/);
  const ctx = vm.createContext({});
  vm.runInContext(ambilFungsi("pengaturanBelumDiisi"), ctx);
  assert.equal(ctx.pengaturanBelumDiisi({ kkm: 0, jumlahTp: 0 }), true);
  assert.equal(ctx.pengaturanBelumDiisi({ kkm: 75, jumlahTp: 0 }), true);
  assert.equal(ctx.pengaturanBelumDiisi({ kkm: 0, jumlahTp: 3 }), true);
  assert.equal(ctx.pengaturanBelumDiisi({ kkm: 60, jumlahTp: 3 }), false);
  for (const nama of ["simpanNilaiKeServer", "updateKomponenAsesmen", "resetNilaiSiswa", "resetNilaiKelasMapel",
    "handleImportNilaiExcel", "downloadTemplateNilaiExcel"]) {
    assert.match(ambilFungsi(nama), /tolakJikaPengaturanKosong\(\)/, nama);
  }
  const cfgFn = ambilFungsi("getPenilaianConfig");
  assert.match(cfgFn, /if \(!adaRiwayat\)/);
  assert.match(cfgFn, /Object\.keys\(drafNilai\[scope\] \|\| \{\}\)\.length/);
  assert.match(ambilFungsi("getTpListForScope"), /if \(!\(Number\(cfg\.jumlahTp\) >= 1\)\) return \[\];/);
  const render = ambilFungsi("renderInputNilai");
  // Guru yang ditetapkan admin (menu Atur Guru Pengampu) didahulukan; tanpa penetapan tetap guru penyimpan nilai.
  assert.match(render, /const pengajarAktif = (namaDitetapkan\.length \? escHtml\(namaDitetapkan\.join\(', '\)\) : )?namaPengatur;/);
  assert.match(render, /\$\{pengajarAktif\}/);
  assert.doesNotMatch(render, /Pengajar Aktif<\/span>\s*<span class="font-semibold text-blue-900">\$\{currentUser/);
  // Konfigurasi lokal tanpa revisi (isian bawaan lama) dibuang saat aplikasi dimuat.
  assert.match(html, /if \(k\.startsWith\('\['\) && !\(v && v\.revisi\)\) delete penilaianConfigMap\[k\];/);
}

// 14c. Kolom ketik TP: textarea menonjol di atas jendela TP; tambah/ubah/hapus TP memberi notifikasi.
{
  const modal = html.slice(html.indexOf('id="modal-tp"'), html.indexOf("MODAL EDIT AKUN GURU"));
  assert.equal((modal.match(/id="new-tp-input"/g) || []).length, 1);
  assert.match(modal, /<textarea id="new-tp-input"/);
  assert.ok(modal.indexOf("new-tp-input") < modal.indexOf("tp-list-container"));
  assert.ok(modal.indexOf("tp-list-container") < modal.indexOf("modal-cp-text"));
  for (const nama of ["addTP", "usePresetTP", "addAllPresetTP", "editTeksTPScope", "hapusSatuTPScope"]) {
    assert.match(ambilFungsi(nama), /notifSimpanTp\(|tampilkanNotif\(/, nama);
  }
}

// 15. Draf lama di perangkat wali kelas (Matematika IX A): akun itu pernah mengubah pengaturan tanpa
//     menyimpan, lalu guru mapel menyimpan nilai. Draf itu tidak dipakai untuk layar maupun cetak,
//     dan tidak membuat akun wali kelas terbaca sebagai guru terakhir.
{
  const ctx0 = konteks({ tpList: [] });
  const idFransiska = await ctx0.idAkunPenilaian("fransiska.tampubolon");
  const idHeni = await ctx0.idAkunPenilaian("heni.yusnita");
  const tpFransiska = ["menyelesaikan sistem persamaan linear dua variabel", "menghitung luas permukaan dan volume bangun ruang"];
  const tpHeni = ["bilangan berpangkat dan notasi ilmiah", "fungsi kuadrat dan persamaan kuadrat"];
  const mtk = (teacherKey, teks) => teks.map((t, i) => ({ id: `TP${i + 1}`, mapel: "Matematika", teks: t, teacherKey, kelas: "IX A" }));
  const cfgFransiska = { kkm: 68, useBobot: true, bobotFormatif: 50, bobotSumatifLm: 30, bobotSumatifAkhir: 20, jumlahTp: 2, jumlahFormatif: 2, pakaiSumatifAkhir: true };
  const cfgHeni = { ...cfgFransiska, kkm: 60, useBobot: false };
  const pengaturan = {
    [`${idHeni}/2026/2027 Ganjil`]: { revisi: 1, disimpanPada: 100, config: cfgHeni },
    [`${idFransiska}/2026/2027 Ganjil`]: { revisi: 2, disimpanPada: 200, config: cfgFransiska }
  };
  const tersimpan = { nilai: 68, tercapai: ["TP1"], perluBimbingan: ["TP2"],
    deskripsi: `Menunjukkan penguasaan yang baik dalam ${tpFransiska[0]}. Perlu pendampingan lebih lanjut dalam ${tpFransiska[1]}.`,
    formatif: [92, 92], sumatifLingkup: [50, 63.5], sumatifAkhir: 25, kktp: 68, pengaturanGuru: pengaturan };
  // Draf dibuat sebelum Bu Fransiska menyimpan: belum ada penanda simpan beliau, KKM 68 tanpa bobot.
  const draf = { ...tersimpan, nilai: 65, tercapai: [], perluBimbingan: ["TP1", "TP2"],
    deskripsi: `Perlu pendampingan lebih lanjut dalam ${tpHeni.join(", ")}.`,
    pengaturanGuru: { [`${idHeni}/2026/2027 Ganjil`]: pengaturan[`${idHeni}/2026/2027 Ganjil`] } };
  const s = { nis: "1290", kelas: "IX A", nilaiMapel: { Matematika: tersimpan } };
  const s2 = { nis: "1291", kelas: "IX A", nilaiMapel: { Matematika: { ...tersimpan } } };
  const ctx = konteks({
    tpList: [...mtk("fransiska tampubolon, s.pd", tpFransiska), ...mtk("heni yusnita, s.pd", tpHeni)],
    siswa: [s, s2],
    users: [
      { nama: "Fransiska Tampubolon, S.Pd", username: "fransiska.tampubolon" },
      { nama: "Heni Yusnita, S.Pd", username: "heni.yusnita" }
    ]
  });
  await ctx.siapkanIdPenilaianGuruTp();
  vm.runInContext(`
    var nilaiBelumDisimpan = false;
    var drafNilai = {};
    var tersimpanLokal = 0;
    const getMapelForContext = () => ["Matematika"];
    const simpanDrafLokal = () => { tersimpanLokal++; };
    ${ambilFungsi("pakaiDrafNilai")}
    ${ambilFungsi("kembalikanNilaiTanpaDraf")}
    ${ambilFungsi("pulihkanDrafNilai")}
    currentUser = { username: "heni yusnita, s.pd", loginUsername: "heni.yusnita", idPenilaian: "${idHeni}" };
    this.pulihkanDrafNilai = pulihkanDrafNilai;
    this.ambil = () => ({ drafNilai, nilaiBelumDisimpan, tersimpanLokal });`, ctx);
  const scopeMtk = ctx.getScopeKey("IX A", "Matematika");
  ctx.ambil().drafNilai[scopeMtk] = { "1290": draf, "1291": draf };

  ctx.pulihkanDrafNilai();
  assert.equal(s.nilaiMapel.Matematika, tersimpan);
  assert.equal(ctx.ambil().nilaiBelumDisimpan, false);
  assert.equal(ctx.penilaianGuruLain("IX A", "Matematika").nama, "Fransiska Tampubolon, S.Pd");
  assert.equal(ctx.deskripsiRapor(s, "Matematika", s.nilaiMapel.Matematika), tersimpan.deskripsi);
  // Draf tidak dihapus diam-diam; tetap ada sampai akun itu memilih mengubah sebagai guru mapel.
  assert.ok(ctx.ambil().drafNilai[scopeMtk]);

  // Sudah terpasang dari versi lama (draf dipakai): dikembalikan ke nilai tersimpan, dan pemilik
  // tetap dibaca dari nilai tersimpan, bukan dari draf.
  const tersimpan2 = s2.nilaiMapel.Matematika;
  ctx.nilaiSebelumDraf.set(s, new Map([["Matematika", tersimpan]]));
  ctx.nilaiSebelumDraf.set(s2, new Map([["Matematika", tersimpan2]]));
  s.nilaiMapel.Matematika = draf;
  s2.nilaiMapel.Matematika = draf;
  assert.equal(ctx.penilaianGuruLain("IX A", "Matematika").nama, "Fransiska Tampubolon, S.Pd");
  ctx.pulihkanDrafNilai();
  assert.equal(s.nilaiMapel.Matematika, tersimpan);
  assert.equal(s2.nilaiMapel.Matematika, tersimpan2);

  // Akun yang memang pemilik tetap memakai drafnya.
  vm.runInContext(`currentUser = { username: "fransiska tampubolon, s.pd", loginUsername: "fransiska.tampubolon", idPenilaian: "${idFransiska}" };`, ctx);
  const scopeFr = ctx.getScopeKey("IX A", "Matematika");
  ctx.ambil().drafNilai[scopeFr] = { "1290": { ...tersimpan, nilai: 70 } };
  ctx.pulihkanDrafNilai();
  assert.equal(s.nilaiMapel.Matematika.nilai, 70);
  assert.equal(ctx.ambil().nilaiBelumDisimpan, true);
}

// 16. Sinkron menghitung id guru sebelum memulihkan draf, dan ambil alih membuang draf lama akun itu.
{
  const sinkron = html.slice(html.indexOf("applyBiodata8335TKJ10();\n          loadBiodataLocal();"));
  assert.ok(sinkron.indexOf("await siapkanIdPenilaianGuruTp();") < sinkron.indexOf("pulihkanDrafNilai();"));
  const ambilAlih = ambilFungsi("ambilAlihPenilaianAktif");
  assert.match(ambilAlih, /kembalikanNilaiTanpaDraf\(siswa, mapel\)/);
  assert.match(ambilAlih, /delete drafNilai\[scope\];\s*simpanDrafLokal\(\);/);
}

// 17. Ekstrakurikuler (Bu Lena, VIII A): satu baris bernomor per kegiatan, keterangan hanya hasilnya.
{
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(`${ambilFungsi("escHtml")}\n${ambilFungsi("barisEkskulRapor")}\nthis.baris = barisEkskulRapor;`, ctx);
  const b = (x) => JSON.parse(JSON.stringify(ctx.baris(x)));
  assert.deepEqual(b([{ nama: "Bola Basket", ket: "Baik" }, { nama: "Seni Musik", ket: "Seni Musik: Cukup" }]),
    [{ nama: "Bola Basket", ket: "Baik" }, { nama: "Seni Musik", ket: "Cukup" }]);
  assert.deepEqual(b([{ nama: "Lainnya", ket: "" }, { nama: "", ket: "" }]), [{ nama: "Lainnya", ket: "-" }]);
  assert.deepEqual(b([{ nama: "-", ket: "-" }]), [{ nama: "-", ket: "-" }]);
  assert.deepEqual(b(undefined), [{ nama: "-", ket: "-" }]);
  // Keterangan yang kebetulan diawali nama kegiatan tanpa pemisah tidak dipotong.
  assert.deepEqual(b([{ nama: "Pramuka", ket: "Pramuka aktif" }]), [{ nama: "Pramuka", ket: "Pramuka aktif" }]);
  const cetak = ambilFungsi("buildSingleRaporHtml");
  assert.match(cetak, /barisEkskulRapor\(s\.ekskul\)\.map\(\(e, i\) =>/);
  assert.doesNotMatch(cetak, /\$\{e\.nama\}: \$\{e\.ket\}/);
  assert.doesNotMatch(cetak, /e\.nama\)\.join\(", "\)/);
}

console.log("deskripsi-rapor: semua uji lulus");
