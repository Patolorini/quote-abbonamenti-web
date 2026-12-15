// Controllo positivo: sulla versione PRIMA delle correzioni (commit 7e61476) l'XSS da accent funzionava; su quella attuale no.
const { execSync } = require("child_process"); const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("playwright"); const { check, serve, baseData, ROOT } = require("./lib");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-old-"));
  let old; try { old = execSync("git show 7e61476:index.html", { cwd: ROOT, maxBuffer: 1e8 }).toString(); } catch (e) { console.log("INFO  versione vecchia non disponibile: " + e.message); return; }
  fs.writeFileSync(path.join(dir, "index.html"), old);
  const http = require("http");
  const srv = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html" }); r.end(old); }).listen(0);
  const oldUrl = "http://localhost:" + srv.address().port + "/index.html";
  const cur = await serve(); const b = await chromium.launch();
  async function run(url) {
    const p = await (await b.newContext({ locale: "it-CH", serviceWorkers: "block" })).newPage(); const dlg = [];
    p.on("dialog", (d) => { dlg.push(1); d.dismiss(); });
    await p.goto(url); const d = baseData(); d.settings.accent = '"><img src=x onerror="window.__x=1">'; d.settings.tutorialSeen = true;
    await p.evaluate((d) => localStorage.setItem("qa.data.v1", JSON.stringify(d)), d); await p.reload(); await p.waitForTimeout(3300);
    await p.evaluate(() => document.querySelectorAll("#tabbar button")[4].click()); await p.waitForTimeout(300);
    return p.evaluate(() => window.__x === 1);
  }
  const vOld = await run(oldUrl), vNew = await run(cur.url + "index.html");
  check("controllo positivo: la versione 3.5.3 (prima delle correzioni) ERA vulnerabile a XSS da accent (il test sa rilevarla)", vOld === true, String(vOld));
  check("versione attuale 3.6: XSS da accent NON riproducibile", vNew === false, String(vNew));
  await b.close(); srv.close(); cur.close(); fs.rmSync(dir, { recursive: true, force: true });
})().catch((e) => console.log("FAIL  (errore) " + e));
