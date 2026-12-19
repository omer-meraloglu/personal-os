const brand = require("../desktop/brand.json");
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync: run } = require("node:child_process");
if (process.platform !== "darwin") throw Error("Build on macOS");
const root = "build";
fs.mkdirSync(root, { recursive: true });
const temp = fs.mkdtempSync(path.resolve(root, "stage-"));
const contents = path.join(temp, brand.product + ".app/Contents");
const resources = contents + "/Resources",
  app = resources + "/app";
const src = "node_modules/electron/dist";
const copy = (a, b) =>
  fs.cpSync(a, b, { recursive: true, verbatimSymlinks: true });
const bundle = path.dirname(contents);
run("ditto", [src + "/Electron.app", bundle]);
fs.mkdirSync(app, { recursive: true });
for (const file of [
  "desktop",
  "dist",
  "package.json",
  "node_modules/node-pty",
  "node_modules/node-addon-api",
])
  copy(file, app + "/" + file);
for (const file of ["LICENSE", "LICENSES.chromium.html"])
  copy(src + "/" + file, resources + "/" + file);
for (const lib of [
  "react",
  "react-dom",
  "scheduler",
  "zod",
  "lucide-react",
  "@xterm/xterm",
  "@xterm/addon-fit",
  "@xterm/addon-search",
]) {
  const folder = "node_modules/" + lib;
  const file = fs.readdirSync(folder).find((n) => /^licen[cs]e/i.test(n));
  if (!file) throw Error("Missing license " + lib);
  copy(
    folder + "/" + file,
    resources + "/" + lib.replace("/", "-") + "-LICENSE.txt",
  );
}
fs.chmodSync(
  app +
    "/node_modules/node-pty/prebuilds/darwin-" +
    process.arch +
    "/spawn-helper",
  0o755,
);
const icon = temp + "/Personal.iconset";
fs.mkdirSync(icon);
run("swift", [
  "-module-cache-path",
  path.resolve(root, "swift-cache"),
  brand.iconSource,
  icon,
]);
// Encode standard ICNS PNG chunks directly, independent of IconServices.
function chunk(name, data) {
  const header = Buffer.alloc(8);
  header.write(name);
  header.writeUInt32BE(data.length + 8, 4);
  return Buffer.concat([header, data]);
}
const sizes = {
  icp4: 16,
  icp5: 32,
  icp6: 64,
  ic07: 128,
  ic08: 256,
  ic09: 512,
  ic10: 1024,
};
const parts = Object.entries(sizes).map(([tag, n]) => {
  const base = n === 64 || n === 1024 ? n / 2 : n;
  return chunk(
    tag,
    fs.readFileSync(
      icon + "/icon_" + base + "x" + base + (base === n ? "" : "@2x") + ".png",
    ),
  );
});
fs.writeFileSync(
  path.join(resources, brand.icon),
  chunk("icns", Buffer.concat(parts)),
);
for (const [key, value] of Object.entries({
  CFBundleName: brand.product,
  CFBundleDisplayName: brand.product,
  CFBundleIdentifier: brand.identity,
  CFBundleShortVersionString: require("../package.json").version,
  CFBundleVersion: require("../package.json").version,
})) {
  run("plutil", ["-replace", key, "-string", value, contents + "/Info.plist"]);
}
run("swiftc", [
  "-O",
  "-module-cache-path",
  path.resolve(root, "swift-cache"),
  "scripts/extract.swift",
  "-o",
  app + "/dist/extract",
]);
run("codesign", ["--force", "--deep", "--sign", "-", bundle]);
run("codesign", ["--verify", "--deep", "--strict", bundle]);
const dest = path.resolve(root, brand.product + ".app");
if (fs.existsSync(dest)) fs.renameSync(dest, temp + "/previous.app");
fs.renameSync(bundle, dest);
console.log(dest);
