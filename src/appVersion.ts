// Welke versie van de app dit is.
//  - APP_BUILD: id van de webcode (vite.config.js), bv. 20261218161502-cbadf93. In de Android-app
//    kan dit een live update zijn die nieuwer is dan de APK zelf (src/native/liveUpdate.ts).
//  - NATIVE_VERSION_REQUIRED: de laagste versionCode van de APK (android/app/build.gradle) waar
//    deze webcode op werkt. Ophogen als je iets native verandert (een plugin, Capacitor zelf):
//    oudere APK's krijgen dan geen live update meer, maar de melding een nieuwe APK te installeren.
export const APP_BUILD: string = __APP_BUILD__;
export const APP_BUILT_AT: string = __APP_BUILT_AT__;
export const NATIVE_VERSION_REQUIRED = 1;
