#!/usr/bin/env node
// Sincroniza versión, fecha, tamaño y SHA-256 del sitio con el último release
// público de GitHub (ventiladortactico/Diagnostico-PC).
//
// Uso:
//   node scripts/actualizar-release.mjs          # actualiza index.html
//   node scripts/actualizar-release.mjs --check  # solo verifica (exit 1 si hay cambios)
//
// Fuente de datos: GitHub API (usa GITHUB_TOKEN o GH_TOKEN si existen) y, como
// alternativa, el CLI de GitHub autenticado (`gh api`).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const REPO = 'ventiladortactico/Diagnostico-PC';
const ASSET = 'OptiChek.exe';
const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = path.join(SITE_DIR, 'index.html');
const CHECK_ONLY = process.argv.includes('--check');

async function fetchFromApi() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'optichek-web-actualizar-release',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers });
  if (!response.ok) throw new Error(`GitHub API respondió HTTP ${response.status}`);
  return response.json();
}

function fetchFromGh() {
  const output = execFileSync(
    'gh',
    ['api', `repos/${REPO}/releases/latest`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return JSON.parse(output);
}

async function getLatestRelease() {
  try {
    return await fetchFromApi();
  } catch (apiError) {
    try {
      return fetchFromGh();
    } catch (ghError) {
      throw new Error(
        `No se pudo consultar el último release.\n- API: ${apiError.message}\n- gh: ${ghError.message}\n` +
        'Instalá y autenticá GitHub CLI (`gh auth login`) o definí GITHUB_TOKEN.',
      );
    }
  }
}

function formatDate(iso) {
  const parts = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const pick = (type) => parts.find((part) => part.type === type)?.value;
  return `${pick('day')}/${pick('month')}/${pick('year')}`;
}

function formatBytes(bytes) {
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(bytes);
}

function formatMegabytes(bytes) {
  return (bytes / 1_000_000).toFixed(1).replace('.', ',');
}

function replaceExactly(html, pattern, replacement, expected, label) {
  const globalPattern = pattern.global
    ? pattern
    : new RegExp(pattern.source, `${pattern.flags}g`);
  const count = (html.match(globalPattern) || []).length;
  if (count !== expected) {
    throw new Error(`Se esperaban ${expected} coincidencia(s) para "${label}" y se encontraron ${count}.`);
  }
  return html.replace(globalPattern, replacement);
}

function applyRelease(html, release) {
  const version = String(release.tag_name || '').replace(/^v/i, '');
  if (!/^\d+(\.\d+)*$/.test(version)) throw new Error(`Tag inesperado: ${release.tag_name}`);

  const asset = (release.assets || []).find((item) => item.name === ASSET);
  if (!asset) throw new Error(`El release ${release.tag_name} no tiene el archivo ${ASSET}.`);
  if (!asset.size) throw new Error(`El release ${release.tag_name} no informa tamaño para ${ASSET}.`);

  const digest = String(asset.digest || '');
  const digestMatch = /^sha256:([a-f0-9]{64})$/i.exec(digest);
  if (!digestMatch) {
    throw new Error(`El release ${release.tag_name} no informa un digest SHA-256 válido para ${ASSET}.`);
  }

  const sha = digestMatch[1].toUpperCase();
  const sizeBytes = Number(asset.size);
  const sizeDots = formatBytes(sizeBytes);
  const sizeMb = formatMegabytes(sizeBytes);
  const date = formatDate(release.published_at || asset.updated_at || release.created_at);
  let output = html;

  output = replaceExactly(output, /("softwareVersion":\s*")[^"]+(")/, `$1${version}$2`, 1, 'JSON-LD softwareVersion');
  output = replaceExactly(output, /("fileSize":\s*")[^"]+(")/, `$1${sizeBytes}$2`, 1, 'JSON-LD fileSize');
  output = replaceExactly(
    output,
    /(<span>OptiChek v)[^<]*?(\s+ya disponible:)/,
    `$1${version}$2`,
    1,
    'anuncio superior',
  );
  output = replaceExactly(output, /(<span class="version-pill">)v[^<]+(<\/span>)/, `$1v${version}$2`, 1, 'versión del encabezado');
  output = replaceExactly(
    output,
    /(<strong>v)[^<]+(<\/strong> · )\d{2}\/\d{2}\/\d{4}/,
    `$1${version}$2${date}`,
    1,
    'versión y fecha de descarga',
  );
  output = replaceExactly(output, /(<strong>)[\d.]+( bytes<\/strong>)/, `$1${sizeDots}$2`, 1, 'tamaño en bytes');
  output = replaceExactly(output, /(<strong>)[\d,]+( MB<\/strong> sin instalación)/, `$1${sizeMb}$2`, 1, 'tamaño del hero');
  output = replaceExactly(output, /(≈ )[\d,]+( MB · portable)/, `$1${sizeMb}$2`, 1, 'tamaño de la tarjeta de archivo');
  output = replaceExactly(output, /(<span>SHA-256 · v)[^<]+(<\/span>)/, `$1${version}$2`, 1, 'versión del hash');
  output = replaceExactly(output, /(data-copy=")[A-F0-9]{64}(")/, `$1${sha}$2`, 1, 'hash del botón copiar');
  output = replaceExactly(output, /(<code>)[A-F0-9]{64}(<\/code>)/, `$1${sha}$2`, 1, 'hash visible');
  output = replaceExactly(output, /(<small>v)[^<]+( · Windows 10\/11<\/small>)/, `$1${version}$2`, 1, 'versión del cierre');
  output = replaceExactly(
    output,
    /(<span class="footer-version">v)[^<]+( · release del )\d{2}\/\d{2}\/\d{4}(<\/span>)/,
    `$1${version}$2${date}$3`,
    1,
    'versión del pie de página',
  );

  return {
    html: output,
    summary: { version, date, sizeBytes, sizeDots, sizeMb, sha },
  };
}

async function main() {
  const release = await getLatestRelease();
  const original = fs.readFileSync(INDEX, 'utf8');
  const { html, summary } = applyRelease(original, release);
  const changed = html !== original;

  console.log(`Último release: v${summary.version} (${summary.date})`);
  console.log(`Tamaño: ${summary.sizeDots} bytes (${summary.sizeMb} MB)`);
  console.log(`SHA-256: ${summary.sha}`);

  if (CHECK_ONLY) {
    if (changed) {
      const before = original.split(/\r?\n/);
      const after = html.split(/\r?\n/);
      before.forEach((line, index) => {
        if (line !== after[index]) console.error(`Línea ${index + 1}:\n  antes: ${line.trim()}\n  ahora: ${after[index]?.trim()}`);
      });
      console.error('El sitio NO está sincronizado con el último release. Ejecutá: node scripts/actualizar-release.mjs');
      process.exit(1);
    }
    console.log('OK: index.html ya está sincronizado.');
    return;
  }

  if (!changed) {
    console.log('Sin cambios: index.html ya estaba sincronizado.');
    return;
  }

  fs.writeFileSync(INDEX, html, 'utf8');
  console.log('index.html actualizado. Revisá los cambios y desplegá en Vercel.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
