// Bundled by esbuild into www/native.js; exposes the native plugins to the page.
import { BleClient, numberToUUID } from '@capacitor-community/bluetooth-le';
import { HealthFitness } from '@capacitor/health-fitness';
import { Capacitor } from '@capacitor/core';

window.FogNative = { BleClient, numberToUUID, HealthFitness, isNative: Capacitor.isNativePlatform() };
