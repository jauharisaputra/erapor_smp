// Uji (port e-Rapor SMK 17901e4 + PR #19): identitas siswa (nama, kelas, semester, TP) di kaki setiap halaman
// laporan rapor lewat halaman bernama per siswa; sampul dan identitas peserta didik (kelas VII) tanpa kaki halaman.
// Jalankan: node tests/footer-identitas.mjs [index.html]   (butuh jsdom@26)
import { bacaHtml, perangkat, pencatat } from './_bantu-cetak.mjs';

const html = bacaHtml(process.argv[2] || new URL('../index.html', import.meta.url));
const galat = [];
const { cek, selesai } = pencatat();
const p = await perangkat(html, null, { galat });
p.ev(`currentUser = { nama: 'Admin', role: 'admin', ampu: '', semester: '2026/2027 Genap', loginUsername: 'admin' };
  db.siswa = [
    { nis: '1301', nisn: '1', nama: 'ANDI  SAPUTRA', kelas: 'VII A', nilaiMapel: { Matematika: { nilai: 80, deskripsi: 'baik' } } },
    { nis: '1302', nisn: '2', nama: 'BUNGA "CITRA"', kelas: 'VII A', nilaiMapel: { Matematika: { nilai: 81, deskripsi: 'baik' } } }];
  selectedKelas = 'VII A'; navigate('cetak-rapor');`);
const aturan = () => p.doc.getElementById('aturan-halaman-rapor');
cek(aturan()?.getAttribute('media') === 'print', 'Ada <style id="aturan-halaman-rapor" media="print">');
cek(aturan().textContent.includes('ANDI SAPUTRA | Kelas VII A | Semester Genap | TP 2026/2027'.replace(/ /g, '\\ ').replace(/\|/g, '\\|').replace(/\//g, '\\/')), 'Pratinjau satu siswa: identitas di @bottom-center');
p.ev('cetakRaporSekelas()');
const area = p.doc.getElementById('print-area');
const paket = [...area.children];
cek(paket.length === 2 && paket.every((el, i) => el.classList.contains('rapor-paket') && el.classList.contains(`rapor-paket-${i}`)), 'Cetak sekelas: satu .rapor-paket per siswa');
const css = aturan().textContent;
cek(/\.rapor-paket-0 \{ page: rapor-siswa-0; \}/.test(css) && /\.rapor-paket-1 \{ page: rapor-siswa-1; \}/.test(css), 'Setiap paket punya halaman bernama sendiri');
cek(css.includes('BUNGA\\ \\"CITRA\\"'), 'Nama siswa di-escape untuk CSS');
const blokTanpa = css.replace(/\s+/g, ' ').split('@page rapor-tanpa-footer')[1]?.split('@page')[0] || '';
cek(blokTanpa.includes('@bottom-center { content: ""; }'), 'Halaman tanpa kaki: @bottom-center kosong');
const tanpa = [...area.querySelectorAll('.rapor-tanpa-footer')];
cek(tanpa.length === 4 && tanpa.every(el => el.classList.contains('rapor-cover') || el.textContent.includes('IDENTITAS PESERTA DIDIK')), 'Sampul dan identitas peserta didik ditandai rapor-tanpa-footer');
cek(!area.querySelector('.rapor-hal-nilai.rapor-tanpa-footer, .rapor-lanjutan.rapor-tanpa-footer'), 'Halaman laporan nilai tetap dengan kaki halaman');
cek(p.doc.documentElement.innerHTML.includes('#print-area > .rapor-paket'), 'CSS cetak: margin pembungkus paket dinolkan');
p.close();
selesai('footer-identitas', galat);
