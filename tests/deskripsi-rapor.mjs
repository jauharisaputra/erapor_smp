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
  "siapkanIdPenilaianGuruTp", "guruPenilaiTerakhir", "tpBerlakuUntukRapor", "deskripsiRapor"
].map(ambilFungsi).join("\n");

function konteks({ tpList, siswa = [], users = [] }) {
  const ctx = {
    db: { tpList, siswa, users },
    crypto: globalThis.crypto,
    TextEncoder,
    periodePenilaian: () => "2026/2027 Ganjil",
    nilaiSebelumDraf: new WeakMap()
  };
  vm.createContext(ctx);
  vm.runInContext(`const idPenilaianGuruTp = new Map();\n${sumber}\nthis.idPenilaianGuruTp = idPenilaianGuruTp;`, ctx);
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
    const currentUser = { username: "wali.ix" };
    const getActiveTeacherKey = () => "wali.ix";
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

console.log("deskripsi-rapor: semua uji lulus");
