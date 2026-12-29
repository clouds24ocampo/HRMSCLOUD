/* eslint-disable @typescript-eslint/no-require-imports -- run directly by node */
// Builds the PowerPoint from src/app/presentation/deck.json (the same text the /presentation page shows)
// and the screenshots in public/tour/. From hrms/:
//   npm i --no-save pptxgenjs && node scripts/build-presentation.cjs
//   powershell -File scripts/export-presentation.ps1     (needs Microsoft PowerPoint: makes the PDF)
const fs = require("node:fs");
const path = require("node:path");
const PptxGenJS = require("pptxgenjs");

const root = path.join(__dirname, "..");
const out = path.join(root, "public", "presentation");
const deck = require(path.join(root, "src", "app", "presentation", "deck.json"));
const shot = (id) => path.join(root, "public", "tour", `${id}-desktop.jpg`);
// Brand colors, as in globals.css.
const BG = "050816", SURFACE = "0B1226", LINE = "1B2644", INK = "F4F1E8", MUTED = "A8B0C6", GOLD = "E0B04A", GOLD_INK = "1A1405";

const pres = new PptxGenJS();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
pres.title = "Quantum Cloud H.R.M.S.: features, benefits and functions";
pres.theme = { headFontFace: "Cambria", bodyFontFace: "Calibri" };
pres.defineSlideMaster({
  title: "CONTENT", background: { color: BG },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.8, fontSize: 32, bold: true, color: INK, align: "left", margin: 0 }, text: "" } }],
  slideNumber: { x: 12.75, y: 7.05, w: 0.5, h: 0.3, fontSize: 11, color: MUTED },
});
pres.defineSlideMaster({
  title: "COVER", background: { color: BG },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.3, w: 5.6, h: 2.6, fontSize: 44, bold: true, color: INK, align: "left", margin: 0 }, text: "" } }],
});

const text = (s, value, o) => s.addText(value, { isTextBox: true, margin: 0, valign: "top", color: INK, fontSize: 16, ...o });
const picture = (s, id, x, y, w, name) => s.addImage({ path: shot(id), x, y, w, h: w / 1.6, altText: `${name} screen` });
const box = (s, x, y, w, h, fill) => s.addShape("roundRect", { x, y, w, h, fill: { color: fill }, line: { color: LINE, width: 1 }, rectRadius: 0.1 });

for (const d of deck) {
  const s = pres.addSlide({ masterName: d.type === "cover" ? "COVER" : "CONTENT" });
  s.addText(d.title, { placeholder: "title" });
  if (d.type === "cover") {
    text(s, d.lead, { x: 0.6, y: 4.2, w: 5.4, h: 1.4, fontSize: 20, color: GOLD });
    picture(s, d.shot, 6.5, 1.6, 6.3, "Payroll");
    continue;
  }
  text(s, d.lead, { x: 0.6, y: 1.2, w: 12.1, h: 0.4, color: MUTED });
  if (d.items) {
    const cols = d.items.length > 4 ? 3 : 2, rows = Math.ceil(d.items.length / cols), gap = 0.25;
    const w = (12.1 - gap * (cols - 1)) / cols, h = ((d.foot ? 4.6 : 5.0) - gap * (rows - 1)) / rows;
    d.items.forEach(([head, body], i) => {
      const x = 0.6 + (i % cols) * (w + gap), y = 1.85 + Math.floor(i / cols) * (h + gap);
      box(s, x, y, w, h, SURFACE);
      text(s, head, { x: x + 0.25, y: y + 0.22, w: w - 0.5, h: 0.45, fontSize: 22, bold: true, color: GOLD });
      text(s, body, { x: x + 0.25, y: y + 0.8, w: w - 0.5, h: h - 0.95, fontSize: 20 });
    });
    if (d.foot) text(s, d.foot, { x: 0.6, y: 6.65, w: 11.4, h: 0.3, fontSize: 12, color: MUTED });
  }
  if (d.type === "savings") {
    box(s, 0.6, 1.85, 5.9, 4.9, SURFACE);
    text(s, "50 employees\n10 minutes overstated per person each day\n₱80 per hour\n26 working days a month", { x: 0.95, y: 2.3, w: 5.2, h: 3, fontSize: 22, paraSpaceAfter: 16 });
    box(s, 6.8, 1.85, 5.9, 4.9, GOLD);
    text(s, "₱17,333", { x: 7.1, y: 2.5, w: 5.3, h: 1.2, fontSize: 66, bold: true, color: GOLD_INK, align: "center" });
    text(s, "a month, about ₱208,000 a year\n\nAn example, not a measured or promised result.\nUse your own numbers.", { x: 7.1, y: 4.0, w: 5.3, h: 2, fontSize: 18, color: GOLD_INK, align: "center" });
  }
  if (d.rows) {
    const h = 5.3 / d.rows.length;
    d.rows.forEach(([tab, what, buttons], i) => {
      text(s, [
        { text: tab, options: { bold: true, color: GOLD, fontSize: 17, breakLine: true } },
        { text: what, options: { fontSize: 13, breakLine: true } },
        { text: buttons, options: { fontSize: 11, color: MUTED } },
      ], { x: 0.6, y: 1.85 + i * h, w: 5.0, h });
    });
    // One large screen for the first tab (4.06 in tall), small ones for the next three.
    picture(s, d.rows[0][3], 6.2, 1.85, 6.5, d.rows[0][0]);
    d.rows.slice(1, 4).forEach((r, i) => picture(s, r[3], 6.2 + i * 2.2, 6.03, 2.1, r[0]));
  }
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await pres.writeFile({ fileName: path.join(out, "Quantum-Cloud-HRMS-Presentation.pptx") });
  console.log(`${deck.length} slides`);
})();
