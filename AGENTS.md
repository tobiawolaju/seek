# SEEK Agent Rules

## Marker-based AR

- Do not use ViroReact. AR must work on devices without Google ARCore by tracking visual markers.
- Native route (GeoDrop Milestone 1): `react-native-vision-camera` frame processor + ML Kit barcode scanner (`react-native-vision-camera-barcode-scanner`) for QR corner detection, homography pose estimation in `src/features/ar/marker/`, and Three.js on `expo-gl` for the 3D cube. Never use WebViews or wrapped web apps for AR. Requires a dev/preview EAS build — Expo Go cannot run frame processors.
- Keep the Camera tab usable as a plain camera preview when marker tracking is unavailable.
