/* eslint-disable */
/**
 * Copy .proto assets from src/ into dist/ preserving directory structure.
 *
 * The backend build is plain `tsc` (not `nest build`), so nest-cli.json asset
 * rules do not apply. The native OTLP/gRPC receiver loads vendored
 * opentelemetry-proto files at runtime relative to the compiled module
 * (dist/.../grpc/proto/**), and the production Docker image ships only dist/,
 * so the .proto files must be copied into dist as part of the build.
 */
const fs = require("fs");
const path = require("path");

const srcRoot = path.resolve(__dirname, "..", "src");
const distRoot = path.resolve(__dirname, "..", "dist");

/** Recursively collect every *.proto file under a directory. */
function collectProtos(dir, acc) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectProtos(full, acc);
    } else if (entry.isFile() && entry.name.endsWith(".proto")) {
      acc.push(full);
    }
  }
  return acc;
}

function main() {
  if (!fs.existsSync(distRoot)) {
    console.error(
      "[copy-proto-assets] dist/ not found — run the TypeScript build first.",
    );
    process.exit(1);
  }

  const protos = collectProtos(srcRoot, []);
  let copied = 0;
  for (const srcFile of protos) {
    const rel = path.relative(srcRoot, srcFile);
    const destFile = path.join(distRoot, rel);
    fs.mkdirSync(path.dirname(destFile), { recursive: true });
    fs.copyFileSync(srcFile, destFile);
    copied += 1;
  }
  console.log(`[copy-proto-assets] copied ${copied} .proto file(s) into dist/`);
}

main();
