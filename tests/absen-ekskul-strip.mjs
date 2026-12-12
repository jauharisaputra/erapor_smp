// Regresi: rapor SMP tidak boleh memuat angka 0 di ketidakhadiran atau ekstrakurikuler.
// Kosong / "-" / 0 dicetak "-", dan isian absensi menerima "-" tanpa kembali ke 0.
// Jalankan: node tests/absen-ekskul-strip.mjs [path/index.html]  (butuh paket jsdom)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const path = process.argv[2] || new URL("../index.html", import.meta.url);
let html = readFileSync(path, "utf8");
const startup = "if (GAS_WEB_APP_URL) { syncFromGoogleSheets(); } else { setSyncBadge('local', 'Mode Lokal'); }";
assert.equal(html.split(startup).length, 2, "baris startup tidak ditemukan");
html = html.replace(startup, "GAS_WEB_APP_URL = ''; db.siswa = []; db.users = []; db.tpList = [];");

const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/", pretendToBeVisual: true,
  beforeParse(w) { w.lucide = { createIcons() {} }; w.alert = () => {}; w.confirm = () => true; w.print = () => {}; w.scrollTo = () => {}; } });
const w = dom.window;
const run = (code) => w.eval(code);
let lulus = 0;
const cek = (nama, fn) => { fn(); lulus++; console.log("ok -", nama); };

cek("angkaAbsensi", () => {
  assert.equal(run("angkaAbsensi('-')"), 0);
  assert.equal(run("angkaAbsensi('')"), 0);
  assert.equal(run("angkaAbsensi(null)"), 0);
  assert.equal(run("angkaAbsensi(0)"), 0);
  assert.equal(run("angkaAbsensi('0')"), 0);
  assert.equal(run("angkaAbsensi(3)"), 3);
  assert.equal(run("angkaAbsensi(' 12 ')"), 12);
  assert.equal(run("angkaAbsensi('2 hari')"), 2);
  assert.equal(run("angkaAbsensi('-3')"), 0);
});
cek("teks rapor & isian", () => {
  assert.equal(run("teksAbsensiRapor(0)"), "-");
  assert.equal(run("teksAbsensiRapor('-')"), "-");
  assert.equal(run("teksAbsensiRapor(undefined)"), "-");
  assert.equal(run("teksAbsensiRapor(2)"), "2 hari");
  assert.equal(run("teksAbsensiIsian(0)"), "-");
  assert.equal(run("teksAbsensiIsian(5)"), "5");
});
cek("ekskul 0 / kosong jadi strip", () => {
  const r = JSON.parse(run(`JSON.stringify([
    barisEkskulRapor([{nama:'0',ket:'0'}]),
    barisEkskulRapor([{nama:'',ket:''}]),
    barisEkskulRapor([{nama:'Pramuka',ket:'0'}]),
    barisEkskulRapor([{nama:'Pramuka',ket:'Baik'}])])`));
  assert.deepEqual(r[0], [{ nama: "-", ket: "-" }]);
  assert.deepEqual(r[1], [{ nama: "-", ket: "-" }]);
  assert.deepEqual(r[2], [{ nama: "Pramuka", ket: "-" }]);
  assert.deepEqual(r[3], [{ nama: "Pramuka", ket: "Baik" }]);
});

run(`db.siswa = [
  { nis: '1001', nama: 'Siswa Nol', kelas: 'VIII A', absensi: { sakit: 0, izin: 0, alpa: 0 }, ekskul: [{ nama: '-', ket: '-' }], nilaiMapel: {} },
  { nis: '1002', nama: 'Siswa Ada', kelas: 'VIII A', absensi: { sakit: 2, izin: 0, alpa: 1 }, ekskul: [{ nama: 'Pramuka', ket: 'Baik' }], nilaiMapel: {} }
];`);

function bagianC(nis) {
  const htmlRapor = run(`buildSingleRaporHtml(db.siswa.find(s => s.nis === '${nis}'), false)`);
  const d = new JSDOM(htmlRapor).window.document;
  const p = [...d.querySelectorAll("p")].find(x => x.textContent.includes("C. KETIDAKHADIRAN"));
  assert.ok(p, "bagian C tidak ada");
  const sel = [...p.parentElement.querySelectorAll("tr")].map(tr => [...tr.cells].map(c => c.textContent.trim()));
  const pB = [...d.querySelectorAll("p")].find(x => x.textContent.includes("B. EKSTRAKURIKULER"));
  const ek = [...pB.parentElement.querySelectorAll("tbody tr")].map(tr => [...tr.cells].map(c => c.textContent.trim()));
  return { sel, ek };
}
cek("cetak: absensi 0 jadi strip", () => {
  const { sel, ek } = bagianC("1001");
  assert.deepEqual(sel, [["Sakit", "-"], ["Izin", "-"], ["Tanpa Keterangan", "-"]]);
  assert.deepEqual(ek, [["", "-", "-"]]);
});
cek("cetak: absensi berisi tetap angka hari", () => {
  const { sel, ek } = bagianC("1002");
  assert.deepEqual(sel, [["Sakit", "2 hari"], ["Izin", "-"], ["Tanpa Keterangan", "1 hari"]]);
  assert.deepEqual(ek, [["1", "Pramuka", "Baik"]]);
});
cek("cetak: tidak ada '0 hari' di seluruh rapor", () => {
  const semua = run("db.siswa.map(s => buildSingleRaporHtml(s, false)).join('')");
  assert.ok(!/\b0 hari/.test(semua));
});

cek("isian: ketik '-' lalu simpan tetap '-' dan data 0", () => {
  run(`currentUser = { username: 'admin', role: 'admin', nama: 'Admin', ampu: '' }; selectedKelas = 'VIII A';`);
  const box = w.document.createElement("div");
  w.document.body.appendChild(box);
  run("renderWalasInput")(box);
  const inputs = [...box.querySelectorAll("input[inputmode=numeric]")];
  assert.equal(inputs.length, 6, "isian absensi tidak ditemukan");
  assert.deepEqual(inputs.map(i => i.type), Array(6).fill("text"));
  assert.deepEqual(inputs.map(i => i.value), ["-", "-", "-", "2", "-", "1"]);
  const sakitAda = inputs[3];
  sakitAda.value = "-"; sakitAda.dispatchEvent(new w.Event("change"));
  assert.equal(sakitAda.value, "-");
  assert.equal(run("db.siswa[1].absensi.sakit"), 0);
  const izinNol = inputs[1];
  izinNol.value = "4"; izinNol.dispatchEvent(new w.Event("change"));
  assert.equal(izinNol.value, "4");
  assert.equal(run("db.siswa[0].absensi.izin"), 4);
  izinNol.value = ""; izinNol.dispatchEvent(new w.Event("change"));
  assert.equal(izinNol.value, "-");
  assert.equal(run("db.siswa[0].absensi.izin"), 0);
  assert.equal(typeof run("db.siswa[0].absensi.izin"), "number");
});

console.log(`\n${lulus} cek lulus`);
w.close(); process.exit(0);
