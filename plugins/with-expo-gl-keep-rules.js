const { withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const KEEP_RULE = `
# expo-gl's GLView does not implement expo.modules.kotlin.views.ExpoView, so
# expo-modules-core's consumer keep rules do not cover it. In minified release
# builds R8 strips its (Context, AppContext) constructor, which
# ViewDefinitionBuilder looks up reflectively when Fabric creates the view
# ("Didn't find a correct constructor"). Keep the constructors explicitly.
-keepclassmembers class expo.modules.gl.GLView {
    public <init>(android.content.Context, expo.modules.kotlin.AppContext);
    public <init>(android.content.Context);
}
`

function withExpoGlKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const proguardPath = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro')
      const current = fs.existsSync(proguardPath) ? fs.readFileSync(proguardPath, 'utf8') : ''
      if (!current.includes('expo.modules.gl.GLView')) {
        fs.writeFileSync(proguardPath, current + KEEP_RULE)
      }
      return cfg
    },
  ])
}

module.exports = withExpoGlKeepRules
