#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// scripts/add-maps-key.js
//
// Run this ONCE after `npx expo prebuild` to inject your
// Google Maps API key into AndroidManifest.xml automatically.
//
// Usage:
//   MAPS_KEY=AIza...YourKey... node scripts/add-maps-key.js
//
// Or set it in .env and run:
//   node scripts/add-maps-key.js
// ─────────────────────────────────────────────────────────────

const fs   = require('fs');
const path = require('path');

const MANIFEST_PATH = path.join(
  __dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml'
);

const API_KEY = process.env.MAPS_KEY || process.env.GOOGLE_MAPS_API_KEY || '';

if (!API_KEY) {
  console.error('❌  No API key found.');
  console.error('   Set MAPS_KEY env var:  MAPS_KEY=AIza... node scripts/add-maps-key.js');
  console.error('   Get a key at: https://console.cloud.google.com/');
  process.exit(1);
}

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error('❌  AndroidManifest.xml not found at:', MANIFEST_PATH);
  console.error('   Run `npx expo prebuild` first.');
  process.exit(1);
}

let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');

const META_TAG = `<meta-data android:name="com.google.android.geo.API_KEY" android:value="${API_KEY}"/>`;
const PLACEHOLDER = `<meta-data android:name="com.google.android.geo.API_KEY"`;

if (manifest.includes(PLACEHOLDER)) {
  // Replace existing key
  manifest = manifest.replace(
    /<meta-data android:name="com.google.android.geo.API_KEY"[^\/]*\/>/,
    META_TAG
  );
  console.log('✅  Updated existing Google Maps API key in AndroidManifest.xml');
} else {
  // Inject before closing </application>
  manifest = manifest.replace(
    '</application>',
    `    ${META_TAG}\n    </application>`
  );
  console.log('✅  Injected Google Maps API key into AndroidManifest.xml');
}

fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
console.log('   Key:', API_KEY.slice(0, 8) + '...' + API_KEY.slice(-4));
console.log('\nNow rebuild:  cd android && ./gradlew assembleRelease');
