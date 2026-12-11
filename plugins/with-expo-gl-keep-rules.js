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

# expo-gl's C++ JNI glue (EXGLJniApi.cpp) looks GLContext.flush() up by name
# via GetMethodID("flush", "()V") and calls it with the returned jmethodID.
# R8 renames the method in minified builds, the lookup returns null, and
# CallVoidMethodV aborts the process ("mid == null" in EXGLContextPrepare).
# Keep the method name intact.
-keepclassmembers class expo.modules.gl.GLContext {
    public void flush();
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
