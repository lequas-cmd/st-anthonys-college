const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "src");
const pagesDir = path.join(root, "pages/dashboard/student-v2");
const cssDir = path.join(root, "styles/dashboard-v2");
const used = new Set();

function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const s = fs.statSync(p);
    if (s.isDirectory()) {
      walk(p);
    } else if (/\.tsx?$/.test(f)) {
      const t = fs.readFileSync(p, "utf8");
      for (const m of t.matchAll(/className="([^"]+)"/g)) {
        m[1].split(/\s+/).forEach((c) => c.startsWith("sv-") && used.add(c));
      }
      for (const m of t.matchAll(/className=\{`([^`]+)`\}/g)) {
        m[1].split(/\s+/).forEach((c) => c.startsWith("sv-") && used.add(c));
      }
    }
  }
}
walk(pagesDir);

let css = "";
function walkCss(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const s = fs.statSync(p);
    if (s.isDirectory()) walkCss(p);
    else if (f.endsWith(".css")) css += fs.readFileSync(p, "utf8");
  }
}
walkCss(cssDir);

const missing = [...used].filter((c) => !css.includes("." + c));
console.log("used:", used.size);
console.log("missing:");
console.log(missing.sort().join("\n"));
