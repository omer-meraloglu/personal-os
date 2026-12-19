const brand = require("../desktop/brand.json");
// Build a script-free, current-user macOS installer. Never relocate an existing
// development build with the same bundle ID into the install destination.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync: run } = require("node:child_process");
const { version } = require("../package.json");
if (process.platform !== "darwin" || process.arch !== "arm64")
  throw Error("Requires Apple Silicon macOS");
const build = path.resolve("build");
const name = brand.product + ".app";
const source = path.join(build, name);
const target = path.join(build, "Install " + brand.product + ".pkg");
run("codesign", ["--verify", "--deep", "--strict", source]);
const temp = fs.mkdtempSync(path.join(build, "installer-"));
try {
  const root = path.join(temp, "payload");
  const components = path.join(temp, "components.plist");
  fs.mkdirSync(root);
  run("ditto", [source, path.join(root, name)]);
  const id = brand.identity + ".pkg";
  const part = "PersonalOS.pkg";
  fs.writeFileSync(
    components,
    `<?xml version="1.0" encoding="UTF-8"?>
 <plist version="1.0"><array><dict>
 <key>RootRelativeBundlePath</key><string>${name}</string>
 <key>BundleIsRelocatable</key><false/>
 <key>BundleIsVersionChecked</key><true/>
 <key>BundleOverwriteAction</key><string>upgrade</string>
 <key>BundleHasStrictIdentifier</key><true/>
 </dict></array></plist>`,
  );
  run("pkgbuild", [
    "--root",
    root,
    "--component-plist",
    components,
    "--install-location",
    "/Applications",
    "--identifier",
    id,
    "--version",
    version,
    "--ownership",
    "recommended",
    path.join(temp, part),
  ]);
  const xml = path.join(temp, "Distribution.xml");
  fs.writeFileSync(
    xml,
    `<?xml version="1.0" encoding="UTF-8"?>
 <installer-gui-script minSpecVersion="2">
 <title>${brand.product}</title>
 <options customize="never" require-scripts="false" hostArchitectures="arm64"/>
 <domains enable_anywhere="false" enable_currentUserHome="true" enable_localSystem="false"/>
 <choices-outline><line choice="desktop"/></choices-outline>
 <choice id="desktop" visible="false"><pkg-ref id="${id}"/></choice>
 <pkg-ref id="${id}" version="${version}" onConclusion="none">${part}</pkg-ref>
 </installer-gui-script>`,
  );
  const pkg = path.join(temp, "product.pkg");
  run("productbuild", ["--distribution", xml, "--package-path", temp, pkg]);
  const expanded = path.join(temp, "expanded");
  run("pkgutil", ["--expand-full", pkg, expanded]);
  const installed = path.join(expanded, part, "Payload", name);
  run("codesign", ["--verify", "--deep", "--strict", installed]);
  fs.renameSync(pkg, target);
  console.log(target);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
