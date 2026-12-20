// Builds ./www from ./web (the planner page + data) and bundles the native plugins.
import { cpSync, copyFileSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
cpSync('web', 'www', { recursive: true });

// Bundle the Capacitor plugins for the page.
execSync('npx esbuild src/native.js --bundle --format=iife --minify --outfile=www/native.js', { stdio: 'inherit' });

// Ship the map library inside the app so the planner works without a CDN.
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl.js', 'www/maplibre-gl.js');
let html = readFileSync('www/index.html', 'utf8');
const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.0/maplibre-gl.min.js';
if (!html.includes(cdn)) throw new Error('maplibre script tag not found in index.html');
html = html.replace(cdn, 'maplibre-gl.js');
writeFileSync('www/index.html', html);
console.log('www ready');
