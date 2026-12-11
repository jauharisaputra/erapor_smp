"""Regresi leger per mapel, nilai akhir tersimpan, dan edit nilai dengan API mock."""

import argparse
from io import BytesIO
import json
from pathlib import Path

from openpyxl import Workbook, load_workbook
from playwright.sync_api import expect, sync_playwright

APP_URL = "http://localhost:3000/"
MOCK_API = "https://mock-erapor.invalid/exec"
ROOT = Path(__file__).resolve().parents[1]


def data_unduhan(page, tombol):
    with page.expect_download() as unduhan:
        page.get_by_role("button", name=tombol, exact=True).click()
    file = unduhan.value
    with file.path().open("rb") as handle:
        workbook = load_workbook(handle)
        rows = list(workbook["Nilai Akhir"].values)
        workbook.close()
    return file.suggested_filename, rows


def periksa_nilai_rapor(page, nilai, deskripsi):
    page.locator("#nav-cetak-rapor").click()
    mapel = page.locator("#print-area .rapor-nilai tbody tr").filter(has_text="Matematika")
    expect(mapel.locator("td").nth(2)).to_have_text(str(nilai))
    expect(mapel).to_contain_text(deskripsi)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--tailwind", type=Path, required=True)
    parser.add_argument("--sheetjs", type=Path, required=True)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    html = (ROOT / "index.html").read_text()
    startup = "if (GAS_WEB_APP_URL) { syncFromGoogleSheets(); } else { setSyncBadge('local', 'Mode Lokal'); }"
    assert html.count(startup) == 1
    html = html.replace(startup, f"GAS_WEB_APP_URL = '{MOCK_API}'; db.siswa = []; db.users = []; db.tpList = [];")
    assets = {
        "https://cdn.tailwindcss.com/": args.tailwind.read_text(),
        "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js": args.sheetjs.read_text(),
        "https://unpkg.com/lucide@latest": "window.lucide = {createIcons() {}};"
    }
    siswa = [
        {"nis": "001", "nama": "A Simulasi", "kelas": "VIII A"},
        {"nis": "002", "nama": "B Simulasi", "kelas": "VIII A"},
        {"nis": "003", "nama": "C Simulasi", "kelas": "VIII B"}
    ]
    nilai = [
        {"nis": "001", "mapel": "Matematika", "nilai_akhir": 88, "deskripsi": "Deskripsi tersimpan.",
         "komponen_json": json.dumps({"nilai": 46, "sumatifLingkup": [60], "sumatifAkhir": 60})},
        {"nis": "001", "mapel": "Bahasa Inggris", "nilai_akhir": 91},
        {"nis": "003", "mapel": "Matematika", "nilai_akhir": 97}
    ]
    writes = []
    accept_save = False

    def route(r):
        url = r.request.url
        if url == APP_URL:
            r.fulfill(content_type="text/html", body=html)
        elif url in assets:
            r.fulfill(content_type="text/javascript", body=assets[url])
        elif url == MOCK_API + "?action=getAll":
            r.fulfill(json={"status": "ok", "data": {"siswa": siswa, "nilai": nilai}})
        elif url == MOCK_API and r.request.method == "POST":
            writes.append(r.request.post_data_json)
            r.fulfill(json={"status": "ok" if accept_save else "error"})
        else:
            r.abort()

    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=args.chromium, chromium_sandbox=True)
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", route)
        page.goto(APP_URL)
        page.evaluate("""async () => {
          currentUser = {nama:'Guru Simulasi', role:'guru', semester:'2026/2027 Ganjil'};
          document.getElementById('app-screen').classList.remove('hidden');
          window.alert = () => {};
          window.confirm = () => false;
          await syncFromGoogleSheets();
          renderSidebar();
          navigate('input-nilai');
        }""")
        expect(page.get_by_text("NA: 88 (Tuntas)")).to_be_visible()
        expect(page.get_by_text("Deskripsi tersimpan.")).to_be_visible()
        assert page.evaluate("db.siswa[0].nilaiMapel.Matematika.sumatifLingkup") == [60]
        nama, rows = data_unduhan(page, "Unduh Nilai Akhir")
        assert nama == "Leger_VIII_A_Matematika.xlsx"
        assert rows[1:4] == [("Mata Pelajaran", "Matematika", None, None),
                             ("Kelas", "VIII A", None, None),
                             ("Semester", "Ganjil 2026/2027", None, None)]
        assert rows[-2:] == [(1, "001", "A Simulasi", 88), (2, "002", "B Simulasi", None)]
        assert not writes

        page.evaluate("""() => {
          currentUser.role = 'walas';
          currentUser.ampu = 'Wali Kelas VIII A';
          renderSidebar();
        }""")
        periksa_nilai_rapor(page, 88, "Deskripsi tersimpan.")
        page.locator("#nav-leger").click()
        page.get_by_label("Mata pelajaran untuk unduhan").select_option("Matematika")
        _, rows = data_unduhan(page, "Unduh Nilai Akhir Mapel")
        assert rows[-2:] == [(1, "001", "A Simulasi", 88), (2, "002", "B Simulasi", None)]
        assert page.evaluate("""() => {
          const writeFile = XLSX.writeFile;
          let attempts = 0;
          XLSX.writeFile = () => { attempts++; };
          selectedKelas = 'VIII B';
          unduhNilaiAkhirMapel();
          selectedKelas = 'VIII A';
          XLSX.writeFile = writeFile;
          return attempts;
        }""") == 0

        page.locator("#nav-input-nilai").click()
        sas = page.locator("input[onchange*=\"'sa'\"]").first
        sas.fill("100")
        sas.press("Tab")
        # Satu komponen TP lama berisi 60; sas 100 menghasilkan nilai akhir 80.
        expect(page.get_by_text("NA: 80 (Tuntas)")).to_be_visible()
        _, rows = data_unduhan(page, "Unduh Nilai Akhir")
        assert rows[4][0] == "Catatan" and rows[-2][-1] == 80
        periksa_nilai_rapor(page, 80, "Perlu pendampingan")
        page.locator("#nav-input-nilai").click()
        page.evaluate("simpanNilaiKeServer()")
        assert page.evaluate("nilaiBelumDisimpan") is True
        accept_save = True
        page.evaluate("simpanNilaiKeServer()")
        assert page.evaluate("nilaiBelumDisimpan") is False
        assert [payload["action"] for payload in writes] == ["saveNilai", "saveNilai"]
        assert writes[-1]["items"][0]["nilai_akhir"] == 80

        buffer = BytesIO()
        workbook = Workbook()
        workbook.active.append(["NIS", "Sumatif Akhir"])
        workbook.active.append(["001", None])
        workbook.active.append(["002", 100])
        workbook.save(buffer)
        page.locator("#nilai-excel-input").set_input_files({
            "name": "simulasi.xlsx",
            "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "buffer": buffer.getvalue()
        })
        page.wait_for_function("db.siswa[1].nilaiMapel.Matematika.nilai === 50")
        assert page.evaluate("db.siswa[0].nilaiMapel.Matematika.nilai") == 80
        page.evaluate("""async () => {
          db.users = [{nama: 'Guru Bahasa Simulasi', username: 'guru-inggris'}];
          const id = await idAkunPenilaian('guru-inggris');
          db.tpList = [
            {mapel:'Bahasa Inggris', id:'TP1', kelas:'VIII A', teacherKey:'Guru Bahasa Simulasi',
             teks:'menyampaikan pendapat dalam teks eksposisi'},
            {mapel:'Bahasa Inggris', id:'TP1', kelas:'VIII A', teacherKey:'guru-lain',
             teks:'topik dari akun lain'},
            {mapel:'Bahasa Inggris', id:'TP1', teks:'topik referensi global'}
          ];
          db.siswa[0].nilaiMapel['Bahasa Inggris'] = {
            nilai:55, tercapai:['TP1'], perluBimbingan:[], deskripsi:'Teks lama.',
            pengaturanGuru:{[id + '/' + periodePenilaian()]: {disimpanPada:100}}
          };
          await siapkanIdPenilaianGuruTp();
          selectedMapel = 'Bahasa Inggris';
          navigate('input-nilai');
        }""")
        kalimat = "Menunjukkan penguasaan yang baik dalam menyampaikan pendapat dalam teks eksposisi."
        expect(page.get_by_text(kalimat, exact=True)).to_be_visible()
        expect(page.get_by_text("Teks lama.", exact=True)).to_have_count(0)
        page.locator("#nav-cetak-rapor").click()
        baris_inggris = page.locator("#print-area .rapor-nilai tbody tr").filter(has_text="Bahasa Inggris")
        expect(baris_inggris.locator("td").nth(2)).to_have_text("55")
        expect(baris_inggris).to_contain_text(kalimat)
        assert page.evaluate("db.siswa[0].nilaiMapel['Bahasa Inggris'].deskripsi") == "Teks lama."
        assert len(writes) == 2
        assert not errors, errors
        browser.close()
    print("OK: nilai tersimpan, unduh guru dan wali, rapor, izin kelas, edit, konfirmasi server dan impor")


if __name__ == "__main__":
    main()
