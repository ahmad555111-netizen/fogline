// Run after `cap add android`: Bluetooth permissions and a Health Connect friendly minSdk.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let m = readFileSync(manifestPath, 'utf8');
const add = `
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />
`;
if (!m.includes('BLUETOOTH_SCAN')) {
  m = m.replace(/<\/manifest>\s*$/, add + '</manifest>');
  // tools namespace is needed for usesPermissionFlags on some AGP versions; keep the attribute namespaced to android.
  writeFileSync(manifestPath, m);
}

const vars = 'android/variables.gradle';
if (existsSync(vars)) {
  let v = readFileSync(vars, 'utf8');
  v = v.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 28');
  writeFileSync(vars, v);
}
console.log('android patched');
