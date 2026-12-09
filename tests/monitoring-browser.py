"""Uji browser dengan Chromium, Playwright Python, dan salinan lokal Tailwind CDN."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
APP_URL = "http://127.0.0.1:3000/"
API_URL = "https://mock-erapor.invalid/exec"
USERS = [
    ("admin-uji", "Admin Simulasi", "admin", ""),
    ("walas-uji", "Wali Simulasi", "walas", "Wali Kelas VII A | Bahasa Indonesia: VII B"),
    ("guru-uji", "Guru Simulasi <A>", "guru", "Matematika: VII A, VII B; Bahasa Inggris: VII A"),
    ("guru-selesai", "Guru Simulasi B", "guru", "Informatika: VII B"),
    ("walas-tanpa-kelas", "Wali Tanpa Rombel", "walas", "Wali Kelas IX Z"),
    ("guru-parsial", "Guru Simulasi Parsial", "guru", "Informatika: VII B; Matematika"),
]
USERS = [dict(username=u, nama=n, role=r, ampu=a, password="sandi-simulasi") for u, n, r, a in USERS]
SISWA = [
    dict(nis="SIM-1", nama="Siswa Simulasi Satu", kelas="VII A"),
    dict(nis="SIM-2", nama="Siswa Simulasi Dua", kelas="VII A"),
    dict(nis="SIM-3", nama="Siswa Simulasi Tiga", kelas="VII B"),
    dict(nis="SIM-4", nama="Siswa Simulasi Empat", kelas="VIII A"),
]
NILAI = [
    dict(nis="SIM-1", mapel="Matematika", nilai_akhir=80),
    dict(nis="SIM-2", mapel="Matematika", nilai_akhir=0),
    dict(nis="SIM-3", mapel="Informatika", nilai_akhir=90),
]


def masuk(page, username, roleselect):
    page.locator("#login-role").select_option(roleselect)
    page.locator("#login-user").fill(username)
    page.locator("#login-pass").fill("sandi-simulasi")
    page.locator("#btn-login").click()
    expect(page.locator("#page-title")).to_have_text("Dashboard e-Rapor SMP")


def sesi(browser, html, tailwind, width, height):
    context = browser.new_context(viewport={"width": width, "height": height})
    mutasi = []
    tidak_diharapkan = []
    api = []

    def rute(route):
        url = route.request.url
        if url == APP_URL:
            route.fulfill(status=200, content_type="text/html", body=html)
        elif url == "https://cdn.tailwindcss.com/":
            route.fulfill(status=200, content_type="application/javascript", body=tailwind)
        elif url == "https://unpkg.com/lucide@latest":
            route.fulfill(status=200, content_type="application/javascript", body="window.lucide = {createIcons() {}};")
        elif url.startswith(("https://fonts.googleapis.com/", "https://cdn.sheetjs.com/")):
            route.fulfill(status=200, body="")
        elif url == API_URL + "?action=getAll":
            api.append("getAll")
            route.fulfill(json={"status": "ok", "data": {"users": USERS, "siswa": SISWA, "nilai": NILAI}})
        elif url == API_URL and route.request.method == "POST":
            payload = route.request.post_data_json
            api.append(payload["action"])
            if payload["action"] == "login":
                user = next((u for u in USERS if u["username"] == payload["username"]
                             and u["password"] == payload["password"]), None)
                public = {k: user[k] for k in ("nama", "role", "ampu")} if user else None
                route.fulfill(json={"status": "ok", "user": public} if user else {"status": "error"})
            else:
                mutasi.append(payload)
                route.fulfill(json={"status": "ok", "message": "Tersimpan di mock"})
        else:
            tidak_diharapkan.append(route.request.resource_type)
            route.abort()

    context.route("**/*", rute)
    context.add_init_script(f"""
        localStorage.setItem('erapor_smp_gas_url', '{API_URL}');
        window.simulasi = {{ pesan: [], whatsapp: [], peringatan: [], cetak: [], salinManual: [], excel: [] }};
        window.XLSX = {{utils: {{
          aoa_to_sheet: rows => ({{rows}}), book_new: () => ({{}}),
          book_append_sheet: (book, sheet) => book.sheet = sheet
        }}, writeFile: (book, nama) => simulasi.excel.push(nama)}};
        Object.defineProperty(navigator, 'clipboard', {{value: {{
          async writeText(teks) {{
            if (window.simulasi.gagalSalin) throw new Error('Clipboard simulasi diblokir');
            window.simulasi.pesan.push(teks);
          }}
        }}}});
        window.alert = pesan => window.simulasi.peringatan.push(pesan);
        window.prompt = (_, teks) => window.simulasi.salinManual.push(teks);
        window.print = () => window.simulasi.cetak.push('rapor');
        window.open = (url) => {{
          if (url.startsWith('https://wa.me/')) window.simulasi.whatsapp.push(url);
          else if (url === '') return {{document: {{
            write: html => window.simulasi.cetak.push(html.match(/LEGER NILAI KELAS ([^<]+)/)?.[1] || 'lainnya'),
            close() {{}}
          }}}};
          else throw new Error('Popup di luar simulasi');
        }};
    """)
    page = context.new_page()
    error = []
    page.on("pageerror", lambda event: error.append(str(event)))
    page.goto(APP_URL)
    assert page.evaluate("syncFromGoogleSheets()") is False
    assert api == []
    return page, mutasi, tidak_diharapkan, error, api


def admin(page):
    masuk(page, "admin-uji", "admin")
    page.locator("#nav-monitoring-nilai").click()
    expect(page.locator("#monitoring-jumlah")).to_have_text("4 guru · 6 penugasan")
    expect(page.locator("#monitoring-nilai")).to_contain_text("Belum ada penugasan mapel terpetakan untuk VIII A")
    expect(page.locator("#monitoring-nilai > dl dd")).to_have_text(["1", "1", "1"])
    expect(page.locator("#monitoring-hasil h3")).to_contain_text(
        ["Wali Simulasi", "Guru Simulasi <A>", "Guru Simulasi B", "Guru Simulasi Parsial"]
    )
    expect(page.locator("#monitoring-nilai")).to_contain_text("2 akun pengajar perlu verifikasi Ampu")
    parsial = page.locator("[data-monitoring-guru]").filter(has_text="Guru Simulasi Parsial")
    expect(parsial).to_contain_text("Ampu perlu verifikasi")
    expect(parsial.get_by_role("button")).to_have_count(0)
    progress = page.get_by_role("progressbar", name="Progres Matematika kelas VII A")
    expect(progress).to_have_attribute("value", "1")
    expect(progress).to_have_attribute("max", "2")
    expect(progress).to_have_css("accent-color", "rgb(29, 78, 216)")
    ukuran = progress.locator("xpath=../..").evaluate("(e) => getComputedStyle(e).gridTemplateColumns")
    assert len(ukuran.split()) == 3, ukuran

    page.get_by_label("Cari guru").fill("simulasi <a>")
    page.locator("#monitoring-kelas").select_option("VII A")
    page.locator("#monitoring-mapel").select_option("Matematika")
    page.locator("#monitoring-status").select_option("proses")
    expect(page.locator("#monitoring-jumlah")).to_have_text("1 guru · 1 penugasan")
    page.locator("#monitoring-status").select_option("selesai")
    expect(page.locator("#monitoring-hasil")).to_contain_text("Tidak ada penugasan")
    page.locator("#monitoring-status").select_option("proses")
    page.get_by_role("button", name="Salin Pesan Reminder").click()
    expect(page.get_by_role("status")).to_contain_text("berhasil disalin")
    pesan = page.evaluate("simulasi.pesan[0]")
    assert "Matematika — VII A: 1 dari 2" in pesan
    assert "Matematika — VII B: 1 dari 1" in pesan
    assert "Bahasa Inggris — VII A: 2 dari 2" in pesan
    assert "Siswa Simulasi" not in pesan and "sandi-simulasi" not in pesan
    page.get_by_role("button", name="Kirim Reminder WhatsApp").click()
    assert page.evaluate("decodeURIComponent(simulasi.whatsapp[0].split('?text=')[1])") == pesan
    page.evaluate("simulasi.gagalSalin = true")
    page.get_by_role("button", name="Salin Pesan Reminder").click()
    page.wait_for_function("simulasi.salinManual.length === 1")
    assert page.evaluate("simulasi.salinManual[0]") == pesan
    page.locator("#nav-leger").click()
    expect(page.locator("select[onchange^='selectedKelas'] option")).to_have_text(["VII A", "VII B", "VIII A"])
    page.locator("select[onchange^='selectedKelas']").select_option("VII B")
    assert page.evaluate("dataLeger('VII B').baris.map(b => b.rank)") == [1]
    page.evaluate("unduhLegerExcel(); cetakLeger()")
    assert page.evaluate("simulasi.cetak") == ["VII B"]
    assert page.evaluate("simulasi.excel") == ["Leger_VII_B.xlsx"]
    page.locator("#nav-cetak-rapor").click()
    expect(page.locator("select[onchange^='selectedKelas'] option")).to_have_text(["VII A", "VII B", "VIII A"])
    expect(page.locator("#print-area")).to_contain_text("Siswa Simulasi Tiga")
    page.evaluate("cetakRaporSekelas()")
    page.wait_for_function("simulasi.cetak.includes('rapor')")


def walas(page):
    masuk(page, "walas-uji", "walas")
    page.locator("#nav-monitoring-nilai").click()
    expect(page.locator("#monitoring-kelas option")).to_have_text(["Semua kelas", "VII A"])
    expect(page.locator("#monitoring-jumlah")).to_have_text("1 guru · 2 penugasan")
    expect(page.locator("#monitoring-nilai")).not_to_contain_text("VII B")
    assert page.locator("#monitoring-nilai").evaluate("(e) => e.scrollWidth <= e.clientWidth")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    progress = page.get_by_role("progressbar", name="Progres Matematika kelas VII A")
    ukuran = progress.locator("xpath=../..").evaluate("(e) => getComputedStyle(e).gridTemplateColumns")
    assert len(ukuran.split()) == 1, ukuran
    page.get_by_role("button", name="Salin Pesan Reminder").click()
    expect(page.get_by_role("status")).to_contain_text("berhasil disalin")
    assert "VII B" not in page.evaluate("simulasi.pesan[0]")

    page.locator("#nav-leger").click()
    expect(page.locator("#main-content")).to_contain_text("Siswa Simulasi Satu")
    expect(page.locator("#main-content")).not_to_contain_text("Siswa Simulasi Tiga")
    expect(page.locator("#main-content")).to_contain_text("Peringkat")
    assert page.evaluate("dataLeger('VII A').baris.map(b => b.rank)") == [1, None]
    periksa_pembatasan(page, "VII B", "SIM-3")
    periksa_aksi_cetak(page, "VII B")
    page.evaluate("navigate('leger'); cetakLeger(); unduhLegerExcel()")
    assert page.evaluate("simulasi.cetak") == ["VII A"]
    assert page.evaluate("simulasi.excel") == ["Leger_VII_A.xlsx"]
    page.locator("#nav-cetak-rapor").click()
    expect(page.locator("select[onchange^='selectedKelas'] option")).to_have_text(["VII A"])
    expect(page.locator("#print-area")).to_contain_text("Siswa Simulasi Satu")
    page.evaluate("updatePreviewRapor('SIM-3')")
    expect(page.locator("#print-area")).not_to_contain_text("Siswa Simulasi Tiga")
    page.evaluate("cetakRaporSatuan()")
    assert page.evaluate("simulasi.cetak") == ["VII A", "rapor"]
    page.evaluate("cetakRaporSekelas(); logout()")
    expect(page.locator("#print-area")).to_have_count(0)
    page.wait_for_timeout(180)
    assert page.evaluate("simulasi.cetak") == ["VII A", "rapor"]
    masuk(page, "walas-uji", "walas")
    isi_nilai(page, "VII B", "Bahasa Indonesia")


def guru(page):
    # Peran dari akun mock harus menang meskipun pengguna memilih admin.
    masuk(page, "guru-uji", "admin")
    for menu in ("monitoring-nilai", "leger", "cetak-rapor"):
        expect(page.locator(f"#nav-{menu}")).to_have_count(0)
        page.evaluate("menu => navigate(menu)", menu)
    assert page.evaluate("simulasi.peringatan") == ["Akses menu ditolak."] * 3
    expect(page.locator("#page-title")).to_have_text("Dashboard e-Rapor SMP")
    periksa_pembatasan(page, "VII A", "SIM-1")
    periksa_aksi_cetak(page, "VII A")
    isi_nilai(page, "VII A", "Matematika")


def periksa_pembatasan(page, kelas, nis):
    hasil = page.evaluate("""([kelas, nis]) => {
      const siswa = db.siswa.find(s => s.nis === nis);
      return [
        dataLeger(kelas).baris.length, legerTabelHtml(kelas).html,
        hitungPeringkatKelas(siswa), buildSingleRaporHtml(siswa),
        buildSampulKelas10Html(siswa), buildBiodataKelas10Html(siswa)
      ];
    }""", [kelas, nis])
    assert hasil == [0, "", None, "", "", ""]


def periksa_aksi_cetak(page, kelas):
    page.evaluate("""kelas => {
      selectedKelas = kelas;
      cetakLeger();
      unduhLegerExcel();
      cetakRaporSatuan();
      cetakRaporSekelas();
    }""", kelas)
    assert page.evaluate("simulasi.peringatan.slice(-4)") == ["Akses kelas ditolak."] * 4
    assert page.evaluate("simulasi.cetak.length + simulasi.excel.length") == 0


def isi_nilai(page, kelas, mapel):
    page.locator("#nav-input-nilai").click()
    page.locator("select[onchange^='selectedKelas']").select_option(kelas)
    page.locator("select[onchange^='selectedMapel']").select_option(mapel)
    field = page.locator("input[onchange^='updateKomponenAsesmen']").first
    field.fill("91")
    field.press("Tab")
    page.evaluate("simpanNilaiKeServer()")


def wali_tanpa_rombel(page):
    masuk(page, "walas-tanpa-kelas", "walas")
    page.locator("#nav-monitoring-nilai").click()
    expect(page.locator("#main-content")).to_contain_text("Akses monitoring tidak tersedia")
    expect(page.locator("#monitoring-hasil")).to_have_count(0)


def login_ditolak(page):
    page.locator("#login-user").fill("cache-simulasi")
    page.locator("#login-pass").fill("sandi-simulasi")
    page.locator("#btn-login").click()
    page.wait_for_function("simulasi.peringatan.includes('Server menolak login.')")
    expect(page.locator("#app-screen")).to_be_hidden()
    assert page.evaluate("syncFromGoogleSheets()") is False


def lab_apps_script(browser):
    halaman = (ROOT / "security/apps-script/Lab.html").read_text()
    context = browser.new_context()
    context.route("**/*", lambda route: route.fulfill(
        status=200, content_type="text/html", body=halaman
    ) if route.request.url == APP_URL else route.abort())
    context.add_init_script("""
      window.uji = {signedIn: false, calls: []};
      window.google = {script: {run: {
        withSuccessHandler(ok) {
          return {withFailureHandler() {
            return {eraporApi(action, request) {
              uji.calls.push([action, request]);
              if (!uji.signedIn) return ok({ok: false, code: 'UNAUTHENTICATED'});
              if (action === 'session') return ok({ok: true, data: {role: 'guru'}});
              ok({ok: true, data: {students: [{name: 'Siswa Lab Simulasi'}]}});
            }};
          }};
        }
      }}};
    """)
    page = context.new_page()
    page.goto(APP_URL)
    assert page.evaluate("uji.calls") == []
    expect(page.get_by_role("button", name="Baca nilai mapel")).to_be_hidden()
    page.get_by_role("button", name="Periksa sesi Google").click()
    expect(page.get_by_role("status")).to_contain_text("UNAUTHENTICATED")
    page.evaluate("uji.signedIn = true")
    page.get_by_role("button", name="Periksa sesi Google").click()
    expect(page.get_by_role("button", name="Baca laporan kelas")).to_be_hidden()
    page.get_by_label("ID kelas").fill("VII-A")
    page.get_by_label("ID mapel").fill("MTK")
    page.get_by_role("button", name="Baca nilai mapel").click()
    expect(page.locator("#result")).to_contain_text("Siswa Lab Simulasi")
    page.evaluate("uji.signedIn = false")
    page.get_by_role("button", name="Baca nilai mapel").click()
    expect(page.get_by_role("status")).to_contain_text("UNAUTHENTICATED")
    expect(page.locator("#result")).to_be_empty()
    expect(page.locator("#actions")).to_be_hidden()
    assert [call[0] for call in page.evaluate("uji.calls")] == ["session", "session", "getAll", "getAll"]
    context.close()
    print("OK: lab_apps_script")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--tailwind", type=Path, required=True)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    html = (ROOT / "index.html").read_text()
    startup = "setSyncBadge('local', GAS_WEB_APP_URL ? 'Menunggu login server' : 'Mode Lokal');"
    assert html.count(startup) == 1
    html = html.replace(startup, """
      db.siswa = []; db.tpList = [];
      db.users = [{username: 'cache-simulasi', password: 'sandi-simulasi', role: 'admin'}];
    """ + startup)
    tailwind = args.tailwind.read_text()
    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=args.chromium, chromium_sandbox=True)
        for check, width, height, mapel in [
            (admin, 1440, 900, None),
            (walas, 390, 844, "Bahasa Indonesia"),
            (guru, 1280, 800, "Matematika"),
            (wali_tanpa_rombel, 390, 844, None),
            (login_ditolak, 1280, 800, None),
        ]:
            page, mutasi, tidak_diharapkan, error, api = sesi(browser, html, tailwind, width, height)
            check(page)
            if check is login_ditolak:
                assert api == ["login"], api
            else:
                assert api[:2] == ["login", "getAll"], api
            assert not tidak_diharapkan, tidak_diharapkan
            assert not error, error
            assert [p["action"] for p in mutasi] == (["saveNilai"] if mapel else [])
            if mapel:
                assert all(i["mapel"] == mapel and i["nis"].startswith("SIM-") for i in mutasi[0]["items"])
                assert any("91" in i["komponen_json"] for i in mutasi[0]["items"])
            page.context.close()
            print(f"OK: {check.__name__} ({width}×{height})")
        lab_apps_script(browser)
        browser.close()
