"""Uji paginasi PDF A4 dengan data sintetis dan browser tanpa akses aplikasi produksi."""

import argparse
import re
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--tailwind", type=Path, required=True)
parser.add_argument("--chromium", default="/usr/bin/chromium")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
text = (root / "index.html").read_text()
startup = "if (GAS_WEB_APP_URL) { syncFromGoogleSheets(); } else { setSyncBadge('local', 'Mode Lokal'); }"
assert text.count(startup) == 1
text = text.replace(startup, "GAS_WEB_APP_URL = ''; db.siswa = []; db.users = []; db.tpList = []; db.sekolah.logoSekolah = '';")
tailwind = args.tailwind.read_text()

def pages(page, name):
    with TemporaryDirectory(prefix="erapor-pdf-") as tmp:
        output = Path(tmp) / f"{name}.pdf"
        page.pdf(path=output, prefer_css_page_size=True)
        extracted = check_output(["pdftotext", "-layout", str(output), "-"], text=True)
        return [content for content in extracted.split("\f") if content.strip()]

def page_for(pages, needle):
    matches = [i for i, text in enumerate(pages) if re.search(r"(?<!\w)" + re.escape(needle.strip()) + r"(?!\w)", text)]
    assert len(matches) == 1, (needle, matches, [p[:100] for p in pages])
    return matches[0]

with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=args.chromium, chromium_sandbox=True)
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def route(r):
        if r.request.url == "http://localhost:3000/":
            r.fulfill(content_type="text/html", body=text)
        elif r.request.url == "https://cdn.tailwindcss.com/":
            r.fulfill(content_type="text/javascript", body=tailwind)
        elif r.request.url == "https://unpkg.com/lucide@latest":
            r.fulfill(content_type="text/javascript", body="window.lucide={createIcons(){}}")
        else:
            r.abort()
    page.route("**/*", route)
    page.goto("http://localhost:3000/")
    page.evaluate("""() => {
      currentUser = {role:'admin', semester:'2026/2027 Genap'};
      db.sekolah.nama = 'Sekolah Simulasi';
      db.sekolah.kepsek = 'Kepala Simulasi';
      db.sekolah.tanggalRapor = '20 Desember 2026';
      db.sekolah.useDigitalSign = false;
      document.querySelector('#app-screen').classList.remove('hidden');
      window.print = () => {};
    }""")
    def prepare(kelas, count, panjang, bk):
        page.evaluate("""([kelas, count, panjang, bk]) => {
          const struktur = getStrukturKurikulumSmp(kelas);
          db.siswa = Array.from({length:count}, (_, index) => {
            const s = {
              nis: 'SIM'+index, nisn: '', nama: 'SISWA SIMULASI '+(index+1),
              kelas, nilaiMapel: {}, biodata: {},
              ekskul: [{nama:'Klub Simulasi', ket:'Aktif'}], absensi: {sakit:0, izin:0, alpa:0}
            };
            const daftar = panjang ? [...struktur.wajib, ...struktur.muatanLokal] : struktur.wajib.slice(0,1);
            daftar.forEach((mapel,i) => {
              s.nilaiMapel[mapel] = {nilai:80, deskripsi: 'MULAI'+i+' '+ 'Peserta didik menjelaskan materi melalui diskusi dan contoh sederhana. '.repeat(panjang)+'AKHIR'+i};
            });
            if (bk) s.nilaiMapel[struktur.layanan[0]] = {nilai:81, deskripsi:'MULAIBK Peserta didik mampu mengenali potensi dan menetapkan tujuan belajar. AKHIRBK'};
            return s;
          });
          selectedKelas = kelas;
          navigate('cetak-rapor');
          if (count > 1) cetakRaporSekelas();
        }""", [kelas, count, panjang, bk])
        page.wait_for_function("getComputedStyle(document.querySelector('.rapor-nilai')).width !== 'auto'")
    prepare("VIII A", 1, 0, True)
    short = pages(page, "print-short")
    # Layanan BK ikut di bawah tabel nilai; bagian B sampai tanda tangan selalu di halaman baru.
    assert len(short) == 2 and page_for(short, "MULAIBK") == page_for(short, "AKHIRBK") == 0
    for tag in ["LANJUTAN RAPOR", "B. EKSTRAKURIKULER", "Kepala Simulasi"]:
        assert page_for(short, tag) == 1
    prepare("VIII A", 1, 8, True)
    long = pages(page, "print-long")
    assert len(long) >= 3
    for i in range(11):
        assert page_for(long, f"MULAI{i}") == page_for(long, f"AKHIR{i}")
    assert page_for(long, "MULAIBK") == page_for(long, "AKHIRBK")
    assert page_for(long, "B. EKSTRAKURIKULER") == page_for(long, "Kepala Simulasi") == page_for(long, "LANJUTAN RAPOR")
    assert page_for(long, "B. EKSTRAKURIKULER") == len(long) - 1 > page_for(long, "AKHIRBK") >= page_for(long, "AKHIR10")
    # Kasus rapor VII A (Desember 2026): deskripsi 11 mapel sekitar 370 huruf masing-masing.
    # Kolom Capaian Kompetensi yang lebar membuat mapel 1-11 dan BK muat di dua halaman,
    # sehingga bagian B sampai tanda tangan di halaman ketiga (total 3 halaman, bukan 4).
    prepare("VIII A", 1, 5, True)
    sedang = pages(page, "print-sedang")
    assert len(sedang) == 3, [p[:120] for p in sedang]
    for i in range(11):
        assert page_for(sedang, f"MULAI{i}") == page_for(sedang, f"AKHIR{i}")
    assert page_for(sedang, "MULAIBK") == page_for(sedang, "AKHIRBK") == 1, [p[:120] for p in sedang]
    assert page_for(sedang, "B. EKSTRAKURIKULER") == page_for(sedang, "Kepala Simulasi") == 2
    prepare("VIII A", 1, 0, True)
    page.evaluate("""() => {
      const bk = db.siswa[0].nilaiMapel['Bimbingan dan Konseling'];
      bk.deskripsi = 'MULAIBK ' + 'Peserta didik melakukan refleksi dan menyusun tujuan belajar. '.repeat(55) + 'AKHIRBK';
      navigate('cetak-rapor');
    }""")
    # Jumlah ulangan disesuaikan dengan kolom Capaian yang lebih lebar (baris lebih pendek).
    long_bk = pages(page, "print-long-bk")
    assert page_for(long_bk, "MULAIBK") == page_for(long_bk, "AKHIRBK") == 1, [p[:120] for p in long_bk]
    assert page_for(long_bk, "B. EKSTRAKURIKULER") == page_for(long_bk, "Kepala Simulasi") == 2, [p[:120] for p in long_bk]
    page.evaluate("""() => {
      const bk = db.siswa[0].nilaiMapel['Bimbingan dan Konseling'];
      bk.deskripsi = 'MULAIBK ' + 'Peserta didik melakukan refleksi dan menyusun tujuan belajar. '.repeat(100) + 'AKHIRBK';
      navigate('cetak-rapor');
    }""")
    overflow_bk = pages(page, "print-overflow-bk")
    assert page_for(overflow_bk, "MULAIBK") == 1 < page_for(overflow_bk, "AKHIRBK")
    assert page_for(overflow_bk, "B. EKSTRAKURIKULER") == page_for(overflow_bk, "Kepala Simulasi") > page_for(overflow_bk, "AKHIRBK")
    prepare("VII B", 1, 0, True)
    page.emulate_media(media="print")
    delta, ukuran = page.locator(".rapor-biodata-pengesahan").evaluate("""el => {
      const foto = el.children[0];
      const tanggal = el.children[1].querySelector('p');
      return [tanggal.getBoundingClientRect().top - foto.getBoundingClientRect().top,
        getComputedStyle(tanggal).fontSize];
    }""")
    assert abs(delta) <= 1, delta
    assert ukuran == "16px", ukuran  # 12 pt
    grade7 = pages(page, "print-grade7")
    assert len(grade7) == 4, [p[:150] for p in grade7]
    assert page_for(grade7, "IDENTITAS PESERTA DIDIK") == 1
    assert "Pemangkat, 20 Desember 2026" in grade7[1]
    assert page_for(grade7, "MULAIBK") == 2
    assert page_for(grade7, "B. EKSTRAKURIKULER") == page_for(grade7, "Kepala Simulasi") == 3
    prepare("IX B", 2, 0, False)
    bulk = pages(page, "print-bulk")
    assert len(bulk) == 4, [p[:150] for p in bulk]
    assert "SISWA SIMULASI 1" in bulk[0] and "SISWA SIMULASI 1" in bulk[1]
    assert "SISWA SIMULASI 2" in bulk[2] and "SISWA SIMULASI 2" in bulk[3]
    assert "B. EKSTRAKURIKULER" not in bulk[0] + bulk[2]
    assert "B. EKSTRAKURIKULER" in bulk[1] and "B. EKSTRAKURIKULER" in bulk[3]
    assert "Bimbingan dan Konseling" not in "".join(bulk)
    assert not errors, errors
    print("OK: A4 singkat 2 halaman (bagian B di halaman baru), deskripsi sedang 3 halaman, deskripsi panjang", len(long), "halaman, kelas VII 4 halaman, BK panjang dengan penutup utuh, serta cetak batch tanpa BK 4 halaman")
