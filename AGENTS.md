# SEEK Agent Rules

## ViroReact AR

- Use native `@reactvision/react-viro` only—never use WebViews or wrapped web apps for AR.
- Configure `@reactvision/react-viro` in `app.json` with `"ar": "optional"`.
- Always check `ViroUtils.isARSupportedOnDevice()` before launching AR, falling back to `<ViroSceneNavigator>` (non-AR 3D stage) on devices without Google ARCore support so the app works on both the Solana Seeker and non-ARCore Android test phones.
- Always query the `reactvision` MCP server to verify current ViroReact component props before writing AR/3D scene code.
