# SEEK Agent Rules

## Marker-based AR

- Do not use ViroReact. AR must work on devices without Google ARCore by tracking visual markers.
- Planned native route: `react-native-vision-camera` frame processor for marker detection plus `expo-gl`/Three.js for the 3D overlay. Never use WebViews or wrapped web apps for AR.
- Keep the Camera tab usable as a plain camera preview when marker tracking is unavailable.
