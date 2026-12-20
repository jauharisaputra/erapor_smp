// Uji Impor Foto Massal (port e-Rapor SMK handleImportFotoMassal): banyak foto atau satu ZIP, dicocokkan ke
// siswa kelas terpilih lewat nama file (nama siswa atau NIS). ZIP dibaca tanpa pustaka (DecompressionStream).
// Pengecilan gambar (kanvas) tidak ada di jsdom, jadi compressImageDataUrl diganti tiruan yang mencatat
// isi file; jalur kanvas diuji di Chromium (lihat DEV_PROGRESS.md).
// Jalankan: node tests/foto-massal.mjs [index.html]   (butuh jsdom@26, Node 18+)
import { deflateRawSync } from 'node:zlib';
import { bacaHtml, perangkat, pencatat, sleep } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const galat = [];
const { cek, selesai } = pencatat();

// ZIP sederhana: entri {nama, isi, kompres}.
function buatZip(entri) {
  const lokal = [], pusat = [];
  let offset = 0;
  for (const e of entri) {
    const nama = Buffer.from(e.nama, 'utf8');
    const isi = Buffer.from(e.isi);
    const data = e.kompres ? deflateRawSync(isi) : isi;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(e.kompres ? 8 : 0, 8);
    h.writeUInt32LE(0, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(isi.length, 22); h.writeUInt16LE(nama.length, 26);
    lokal.push(h, nama, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(e.kompres ? 8 : 0, 10);
    c.writeUInt32LE(data.length, 20); c.writeUInt32LE(isi.length, 24); c.writeUInt16LE(nama.length, 28); c.writeUInt32LE(offset, 42);
    pusat.push(c, nama);
    offset += 30 + nama.length + data.length;
  }
  const cd = Buffer.concat(pusat);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entri.length, 8); eocd.writeUInt16LE(entri.length, 10);
  eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...lokal, cd, eocd]);
}

const p = await perangkat(html, null, { nama: 'LOK', galat });
p.win.DecompressionStream = globalThis.DecompressionStream;
p.win.Response = globalThis.Response;
p.win.TextDecoder = globalThis.TextDecoder;
// jsdom belum punya Blob.arrayBuffer/text (ada di semua browser modern): tambahkan lewat FileReader.
p.ev(`Blob.prototype.arrayBuffer = function () { return new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; r.readAsArrayBuffer(this); }); };
  Blob.prototype.text = function () { return new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; r.readAsText(this); }); };`);
p.ev(`
  db.users = [{ username: 'noni', nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A' }];
  db.siswa = [
    { nis: '1301', nisn: '1', nama: 'Bun Fransisca', kelas: 'VII A', nilaiMapel: {} },
    { nis: '1302', nisn: '2', nama: 'Davies Pratama', kelas: 'VII A', nilaiMapel: {} },
    { nis: '1303', nisn: '3', nama: 'Deni', kelas: 'VII A', nilaiMapel: {} },
    { nis: '1381', nisn: '4', nama: 'Siswa Delapan', kelas: 'VIII A', nilaiMapel: {} },
  ];
  currentUser = { nama: 'Noni', role: 'walas', ampu: 'Wali Kelas VII A', semester: '2026/2027 Ganjil', loginUsername: 'noni' };
  document.getElementById('login-screen').classList.add('hidden'); document.getElementById('app-screen').classList.remove('hidden');
  selectedKelas = 'VII A';
  window.__mime = [];
  compressImageDataUrl = (file, w, h, ok, err, mime) => { window.__mime.push(mime); file.text().then(t => t === 'RUSAK' ? err('rusak') : ok('data:image/jpeg;base64,' + btoa(t))); };
  navigate('cetak-rapor');
`);
await sleep(20);
cek(!!p.doc.getElementById('foto-massal-input') && [...p.doc.querySelectorAll('button')].some(b => b.textContent.includes('Impor Foto Massal')), 'Kelas VII: tombol Impor Foto Massal ada');

const zip = buatZip([
  { nama: 'foto/BUN_FRANSISCA.jpg', isi: 'FOTO-BUN'.repeat(50), kompres: true },
  { nama: 'Davies Pratama (1).png', isi: 'FOTO-DAVIES', kompres: false },
  { nama: '__MACOSX/foto/._BUN_FRANSISCA.jpg', isi: 'SAMPAH', kompres: false },
  { nama: 'foto/', isi: '', kompres: false },
  { nama: 'Orang Lain.jpg', isi: 'LAIN', kompres: true },
  { nama: 'catatan.txt', isi: 'teks', kompres: true },
]);
const pilih = async files => {
  const input = p.doc.getElementById('foto-massal-input');
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  p.pesan.length = 0;
  await p.ev('handleImportFotoMassal')({ target: input });
  await sleep(30);
  return p.pesan.join('\n');
};
let pesan = await pilih([new p.win.File([new Uint8Array(zip)], 'foto kelas.zip', { type: 'application/zip' })]);
const foto = nis => p.ev(`(db.siswa.find(s => s.nis === '${nis}').biodata || {}).foto || ''`);
cek(foto('1301') === 'data:image/jpeg;base64,' + Buffer.from('FOTO-BUN'.repeat(50)).toString('base64'), 'ZIP (deflate) + nama bergaris bawah: foto Bun Fransisca terpasang');
cek(foto('1302') === 'data:image/jpeg;base64,' + Buffer.from('FOTO-DAVIES').toString('base64'), 'ZIP (tanpa kompresi) + akhiran (1): foto Davies terpasang');
cek(pesan.includes('2 foto terpasang') && pesan.includes('Orang Lain.jpg') && !pesan.includes('._BUN') && !pesan.includes('catatan.txt'), 'Pesan: 2 terpasang, file tak cocok disebut, __MACOSX dan non-gambar diabaikan');
cek(pesan.includes('1 siswa belum punya foto: Deni'), 'Pesan: siswa tanpa foto disebut');
cek(p.ev('window.__mime').every(m => m === 'image/jpeg'), 'Foto massal diperkecil sebagai JPEG');
const simpan = JSON.parse(p.ev(`localStorage.getItem(BIODATA_STORAGE_KEY)`) || '{}');
cek(!!simpan['1301']?.foto && !!simpan['1302']?.foto, 'Foto tersimpan di browser (biodata)');

// Banyak gambar langsung + nama file NIS; siswa kelas lain tidak tersentuh.
pesan = await pilih([new p.win.File(['FOTO-DENI'], '1303.JPG', { type: 'image/jpeg' }), new p.win.File(['X'], 'Siswa Delapan.jpg', { type: 'image/jpeg' }), new p.win.File(['RUSAK'], 'Bun Fransisca.jpg', { type: 'image/jpeg' })]);
cek(foto('1303') === 'data:image/jpeg;base64,' + Buffer.from('FOTO-DENI').toString('base64'), 'Nama file = NIS: foto Deni terpasang');
cek(!foto('1381') && pesan.includes('Siswa Delapan.jpg'), 'Siswa kelas lain tidak diubah');
cek(pesan.includes('1 file gagal diproses: Bun Fransisca.jpg') && foto('1301').startsWith('data:image/jpeg'), 'Gambar gagal diproses: dilaporkan, foto lama tetap');
cek(p.doc.getElementById('print-area').innerHTML.includes(foto('1301')), 'Pratinjau memakai foto');

// ZIP rusak.
pesan = await pilih([new p.win.File(['bukan zip'], 'rusak.zip')]);
cek(pesan.includes('Gagal mengimpor foto') && pesan.includes('tidak valid'), 'ZIP rusak: pesan gagal');
// Kelas VIII: tombol tidak ditawarkan.
p.ev(`currentUser = { nama: 'Admin', role: 'admin', ampu: '', semester: '2026/2027 Ganjil', loginUsername: 'admin' }; db.users.push({ username: 'admin', role: 'admin' }); selectedKelas = 'VIII A'; navigate('cetak-rapor');`);
await sleep(20);
cek(!p.doc.getElementById('foto-massal-input'), 'Kelas VIII: tanpa Impor Foto Massal');
p.close();
selesai('foto-massal', galat);
