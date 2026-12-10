"""Regresi pemulihan draf, konfigurasi lintas perangkat, dan cakupan tanda tangan."""

import argparse
from io import BytesIO
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
APP = "http://localhost:3000/"
MOCK = "https://mock-erapor.invalid/exec"
ROSTER = [
    {"nis": "SIM-1", "nama": "Murid Simulasi A", "kelas": "VII A"},
    {"nis": "SIM-2", "nama": "Murid Simulasi B", "kelas": "VII B"}
]
USERS = {
    "guru-a": {"nama": "Guru Simulasi A", "role": "guru", "ampu": ""},
    "guru-b": {"nama": "Guru Simulasi B", "role": "guru", "ampu": ""},
    "wali-a": {"nama": "Wali Simulasi", "role": "walas", "ampu": "Wali Kelas VII A"},
    "admin-uji": {"nama": "Admin Simulasi", "role": "admin", "ampu": ""}
}


def png(warna):
    output = BytesIO()
    Image.new("RGB", (20, 12), warna).save(output, "PNG")
    return {"name": "simulasi.png", "mimeType": "image/png", "buffer": output.getvalue()}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--tailwind", type=Path, required=True)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    html = (ROOT / "index.html").read_text()
    startup = "if (GAS_WEB_APP_URL) { syncFromGoogleSheets(); } else { setSyncBadge('local', 'Mode Lokal'); }"
    assert html.count(startup) == 1
    html = html.replace(startup, "GAS_WEB_APP_URL = '" + MOCK + "'; db.siswa = []; db.users = []; db.tpList = []; " + startup)
    tailwind = args.tailwind.read_text()
    nilai = {("SIM-1", "Matematika"): {
        "nis": "SIM-1", "mapel": "Matematika", "nilai_akhir": 85,
        "komponen_json": json.dumps({"formatif": [75, 75], "sumatifLingkup": [80, 80, 80], "sumatifAkhir": 90, "kktp": 76})
    }}
    tp = {}
    log = []
    errors = []

    def route(r):
        url = r.request.url
        if url == APP:
            r.fulfill(content_type="text/html", body=html)
        elif url == "https://cdn.tailwindcss.com/":
            r.fulfill(content_type="text/javascript", body=tailwind)
        elif url == "https://unpkg.com/lucide@latest":
            r.fulfill(content_type="text/javascript", body="window.lucide={createIcons(){}}")
        elif url == MOCK + "?action=getAll":
            r.fulfill(json={"status": "ok", "data": {"siswa": ROSTER, "nilai": list(nilai.values()), "tpList": list(tp.values())}})
        elif url == MOCK and r.request.method == "POST":
            p = r.request.post_data_json
            log.append(p["action"])
            if p["action"] == "login":
                r.fulfill(json={"status": "ok", "user": USERS[p["username"]]})
            elif p["action"] == "saveNilai":
                for row in p["items"]:
                    nilai[row["nis"], row["mapel"]] = row
                r.fulfill(json={"status": "ok"})
            elif p["action"] == "saveTpScope":
                for key in [key for key in tp if key[:3] == (p["teacher_key"], p["kelas"], p["mapel"])]:
                    del tp[key]
                for i, teks in enumerate(p["items"], 1):
                    key = (p["teacher_key"], p["kelas"], p["mapel"], i)
                    tp[key] = {"id_tp": f"TP{i}", "mapel": p["mapel"], "kelas": p["kelas"],
                               "teacher_key": p["teacher_key"], "deskripsi_tp": teks}
                r.fulfill(json={"status": "ok"})
            else:
                r.fulfill(json={"status": "error"})
        else:
            r.abort()

    def buka(browser):
        page = browser.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.route("**/*", route)
        page.add_init_script("window.alert = () => {};")
        page.goto(APP)
        return page

    def masuk(page, guru, semester="2026/2027 Ganjil"):
        page.locator("#login-role").select_option(USERS[guru]["role"])
        page.locator("#login-semester").select_option(semester)
        page.locator("#login-user").fill(guru)
        page.locator("#login-pass").fill("simulasi")
        page.locator("#btn-login").click()
        expect(page.locator("#page-title")).to_have_text("Dashboard e-Rapor SMP")

    def input_nilai(page):
        page.locator("#nav-input-nilai").click()
        page.locator("select[onchange^='selectedKelas']").select_option("VII A")
        page.locator("select[onchange^='selectedMapel']").select_option("Matematika")
        page.wait_for_function("!syncSedangJalan")

    def cek_setting(page, kkm, tp, bobot):
        expect(page.locator("input[onchange*=\"'kkm'\"]")).to_have_value(str(kkm))
        expect(page.locator("select[onchange*=\"'jumlahTp'\"]")).to_have_value(str(tp))
        expect(page.locator("input[onchange*=\"'bobotSumatifLm'\"]")).to_have_value(str(bobot))

    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=args.chromium, chromium_sandbox=True)
        awal = buka(browser)
        masuk(awal, "guru-a")
        input_nilai(awal)
        cek_setting(awal, 76, 3, 50)
        awal.evaluate("""() => {
          updatePenilaianConfigField('kkm', 82);
          updatePenilaianConfigField('jumlahTp', 5);
          updatePenilaianConfigField('useBobot', true);
          updatePenilaianConfigField('bobotSumatifLm', 40);
          updateKomponenAsesmen('SIM-1', 's', 4, 95);
        }""")
        draf = awal.evaluate("db.siswa[0].nilaiMapel.Matematika.nilai")
        assert draf != 85 and "saveNilai" not in log
        awal.reload()
        masuk(awal, "guru-a")
        input_nilai(awal)
        cek_setting(awal, 82, 5, 40)
        assert awal.evaluate("db.siswa[0].nilaiMapel.Matematika.sumatifLingkup[4]") == 95
        assert awal.evaluate("nilaiBelumDisimpan")
        awal.get_by_role("button", name="Simpan Nilai & Pengaturan").click()
        awal.wait_for_function("!sedangSimpanNilai && !nilaiBelumDisimpan")
        assert nilai["SIM-1", "Matematika"]["nilai_akhir"] == draf
        props = json.loads(nilai["SIM-1", "Matematika"]["komponen_json"])
        assert "guru-a" not in nilai["SIM-1", "Matematika"]["komponen_json"]
        assert next(iter(props["pengaturanGuru"].values()))["config"]["jumlahTp"] == 5

        baru = buka(browser)
        masuk(baru, "guru-a")
        baru.locator("#nav-input-nilai").click()
        cek_setting(baru, 82, 5, 40)
        assert baru.evaluate("db.siswa[0].nilaiMapel.Matematika.sumatifLingkup[4]") == 95
        assert not baru.evaluate("nilaiBelumDisimpan")
        baru.evaluate("updateKomponenAsesmen('SIM-1', 'sa', 0, 12); logout()")
        masuk(baru, "guru-b")
        input_nilai(baru)
        cek_setting(baru, 75, 3, 50)
        assert baru.evaluate("db.siswa[0].nilaiMapel.Matematika.sumatifAkhir") == 90
        baru.evaluate("logout()")
        masuk(baru, "guru-a", "2026/2027 Genap")
        input_nilai(baru)
        cek_setting(baru, 75, 3, 50)
        assert not baru.evaluate("nilaiBelumDisimpan")

        baru.evaluate("logout()")
        masuk(baru, "wali-a")
        baru.locator("#nav-cetak-rapor").click()
        baru.locator("button[onclick='toggleTtdPanel()']").click()
        baru.locator("#upload-ttd-kepsek").set_input_files(png("blue"))
        baru.wait_for_function("db.sekolah.ttdKepsek.startsWith('data:image/')")
        baru.locator("#upload-ttd-walas").set_input_files(png("red"))
        baru.wait_for_function("getWalasInfoForKelas('VII A').ttd.startsWith('data:image/')")
        sekolah = baru.evaluate("db.sekolah.ttdKepsek")
        wali_a = baru.evaluate("getWalasInfoForKelas('VII A').ttd")
        assert baru.evaluate("getWalasInfoForKelas('VII B').ttd") == ""
        baru.reload()
        masuk(baru, "admin-uji")
        baru.locator("#nav-cetak-rapor").click()
        baru.locator("select[onchange^='selectedKelas']").select_option("VII B")
        expect(baru.locator("#print-area img[alt='TTD Kepala Sekolah']")).to_have_attribute("src", sekolah)
        expect(baru.locator("#print-area img[alt='TTD Wali Kelas']")).to_have_count(0)
        assert baru.evaluate("getWalasInfoForKelas('VII A').ttd") == wali_a

        awal.locator("select[onchange^='selectedKelas']").select_option("VII B")
        awal.locator("select[onchange^='selectedMapel']").select_option("Bahasa Inggris")
        awal.evaluate("updateKomponenAsesmen('SIM-2', 'sa', 0, 100)")
        awal.get_by_role("button", name="Simpan Nilai & Pengaturan").click()
        awal.wait_for_function("!sedangSimpanNilai && !nilaiBelumDisimpan")
        perangkat_baru = buka(browser)
        masuk(perangkat_baru, "guru-a")
        perangkat_baru.locator("#nav-input-nilai").click()
        expect(perangkat_baru.locator("select[onchange^='selectedKelas']")).to_have_value("VII B")
        expect(perangkat_baru.locator("select[onchange^='selectedMapel']")).to_have_value("Bahasa Inggris")
        assert not errors, errors
        browser.close()
    print("OK: draf setelah refresh, nilai dan konfigurasi dari browser baru, isolasi akun/semester, serta cakupan tanda tangan lokal")


if __name__ == "__main__":
    main()
