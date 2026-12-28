#!/usr/bin/env node
// Refresh bucket/rustgrid.json from the latest GitHub release of yisier/rustgrid.
//
// The workflow's GITHUB_TOKEN cannot write to another repository, so this bucket polls the
// release instead of being pushed to by the main repository. Run by hand (or dispatched by
// the main release workflow when a DISTRIBUTION_TOKEN secret is configured) to skip the wait.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const REPO = "yisier/rustgrid";
const MANIFEST = "bucket/rustgrid.json";
const API = `https://api.github.com/repos/${REPO}`;

function headers(accept = "application/vnd.github+json") {
  const result = {
    Accept: accept,
    "User-Agent": "rustgrid-scoop-bucket",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) result.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return result;
}

async function sha256(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "rustgrid-scoop-bucket" },
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}`);
  const hash = createHash("sha256");
  for await (const chunk of response.body) hash.update(chunk);
  return hash.digest("hex");
}

async function digestOf(asset) {
  if (typeof asset.digest === "string" && asset.digest.startsWith("sha256:")) {
    return asset.digest.slice("sha256:".length);
  }
  return sha256(asset.browser_download_url);
}

async function main() {
  const response = await fetch(`${API}/releases/latest`, { headers: headers() });
  if (!response.ok) throw new Error(`GET ${API}/releases/latest -> HTTP ${response.status}`);
  const release = await response.json();
  if (release.draft || release.prerelease) {
    throw new Error(`Latest release ${release.tag_name} is a draft or prerelease`);
  }
  const version = String(release.tag_name || "").replace(/^v/, "");
  if (!/^\d+(?:\.\d+)+$/.test(version)) {
    throw new Error(`Unexpected release tag: ${release.tag_name}`);
  }

  const assets = new Map(release.assets.map((asset) => [asset.name, asset]));
  const pick = (suffix) => {
    const name = `RustGrid-${version}-${suffix}`;
    const asset = assets.get(name);
    if (!asset) throw new Error(`Release ${release.tag_name} has no ${name} asset`);
    return asset;
  };
  const x64 = pick("windows-x64.zip");
  const arm64 = pick("windows-arm64.zip");

  const manifest = {
    version,
    description: "A lightweight, high-performance native database tool built in Rust",
    homepage: "https://rustgrid.dev/",
    license: "Apache-2.0",
    architecture: {
      "64bit": {
        url: x64.browser_download_url,
        hash: await digestOf(x64),
      },
      arm64: {
        url: arm64.browser_download_url,
        hash: await digestOf(arm64),
      },
    },
    bin: "RustGrid.exe",
    shortcuts: [["RustGrid.exe", "RustGrid"]],
    checkver: {
      github: "https://github.com/yisier/rustgrid",
    },
    autoupdate: {
      architecture: {
        "64bit": {
          url: `https://github.com/yisier/rustgrid/releases/download/v$version/RustGrid-$version-windows-x64.zip`,
        },
        arm64: {
          url: `https://github.com/yisier/rustgrid/releases/download/v$version/RustGrid-$version-windows-arm64.zip`,
        },
      },
    },
  };

  const next = `${JSON.stringify(manifest, null, 4)}\n`;
  let current = "";
  try {
    current = readFileSync(MANIFEST, "utf8");
  } catch {
    // First run: the manifest does not exist yet.
  }
  if (current === next) {
    console.log(`${MANIFEST} is already at ${version}`);
    return;
  }
  mkdirSync(dirname(MANIFEST), { recursive: true });
  writeFileSync(MANIFEST, next);
  console.log(`Updated ${MANIFEST} to ${version}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
