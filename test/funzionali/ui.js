// Azioni d'interfaccia riusabili
const L = require("./lib.js");
async function newSub(page, { name, total, cycle, people = [], equal = false, start, renewal, split, pastPaid, remDay }) {
  await L.tab(page, "Abbonamenti");
  await page.click('button[aria-label="Nuovo abbonamento"]');
  await page.fill("#fName", name);
  if (cycle && cycle !== 1) await page.click(`#shBody .seg button:text-is("${{ 3: "3 mesi", 6: "6 mesi", 12: "Anno" }[cycle]}")`);
  await page.fill('input[aria-label="Costo"]', String(total));
  if (renewal) await page.selectOption("#shBody select >> nth=0", String(renewal));
  if (split === "unica") await page.click('#shBody button:text-is("Tutto al rinnovo")');
  for (let i = 0; i < people.length; i++) {
    if (i > 0 || (await page.locator('input[aria-label="Nome persona"]').count()) <= i) await page.click("text=+ Aggiungi persona");
    await page.locator('input[aria-label="Nome persona"]').nth(i).fill(people[i][0]);
    if (people[i][1] != null) await page.locator('input[aria-label="Quota"]').nth(i).fill(String(people[i][1]));
  }
  if (equal) await page.click("text=Dividi in parti uguali");
  if (start) { await page.fill("#fStart", start); await page.dispatchEvent("#fStart", "change"); if (pastPaid === false) { await page.uncheck("#swPastPaid"); } }
  if (remDay) { await page.check("#swOwnRem"); await page.selectOption("#remDay", String(remDay)); }
}
const save = (page) => page.click("#shSave");
module.exports = { newSub, save };
