const fs = require("fs");
const path = require("path");
function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const s = fs.statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (/\.(css|tsx?|md)$/.test(f)) out.push([p, fs.readFileSync(p, "utf8").split("\n").length]);
  }
  return out;
}
const targets = [
  "frontend/src/styles/dashboard-unified",
  "frontend/src/pages/dashboard/student",
  "frontend/src/pages/dashboard/teacher",
  "frontend/src/pages/dashboard/admin",
  "frontend/src/pages/dashboard/shared",
  "frontend/src/components",
];
for (const t of targets) {
  console.log("\n== " + t);
  for (const [p, n] of walk(path.join("C:/Users/Lucas/Desktop/St", t))) {
    if (p.includes("node_modules")) continue;
    console.log(String(n).padStart(5) + "  " + p.replace("C:/Users/Lucas/Desktop/St/", ""));
  }
}
