const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const PROVIDER_KT = (pkg) => `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * Home-screen widget: a GeoDrop Map shortcut tile. Tapping it opens the
 * SEEK app (the launcher activity), from where the map is one tab away.
 */
class GeoDropMapWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    for (appWidgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.geodrop_map_widget)
      val intent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      }
      val pendingIntent = PendingIntent.getActivity(
        context,
        0,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      views.setOnClickPendingIntent(R.id.geodrop_map_widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }
}
`

const LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/geodrop_map_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/geodrop_widget_bg"
    android:gravity="center_vertical"
    android:orientation="vertical"
    android:padding="16dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="GeoDrop Map"
        android:textColor="#FFFFFF"
        android:textSize="18sp"
        android:textStyle="bold" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:text="Nearby drops, points &amp; notes — tap to open"
        android:textColor="#B8BDC7"
        android:textSize="12sp" />
</LinearLayout>
`
const DRAWABLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#14171C" />
    <corners android:radius="20dp" />
</shape>
`

const INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/geodrop_map_widget_description"
    android:initialLayout="@layout/geodrop_map_widget"
    android:minHeight="110dp"
    android:minWidth="180dp"
    android:previewLayout="@layout/geodrop_map_widget"
    android:resizeMode="horizontal|vertical"
    android:targetCellHeight="2"
    android:targetCellWidth="4"
    android:updatePeriodMillis="1800000" />
`

const STRINGS_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="geodrop_map_widget_description">Open the GeoDrop map</string>
</resources>
`

/**
 * Local config plugin: registers a home-screen AppWidget ("GeoDrop Map")
 * whose tap opens the SEEK app. No extra npm dependency — the provider,
 * layout, and manifest entry are written during prebuild.
 */
function withGeoDropMapWidget(config) {
  const pkg = config.android?.package || 'app.seek.mobile'

  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest
    const application = manifest.application[0]
    application.receiver = application.receiver || []
    const exists = application.receiver.some((receiver) =>
      receiver.$?.['android:name']?.includes('GeoDropMapWidgetProvider'),
    )
    if (!exists) {
      application.receiver.push({
        $: {
          'android:description': '@string/geodrop_map_widget_description',
          'android:exported': 'false',
          'android:label': 'GeoDrop Map',
          'android:name': '.GeoDropMapWidgetProvider',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/geodrop_map_widget_info',
            },
          },
        ],
      })
    }
    return cfg
  })

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const root = cfg.modRequest.platformProjectRoot
      const writeFile = (relativePath, content) => {
        const target = path.join(root, relativePath)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, content)
      }
      const packagePath = pkg.replace(/\./g, '/')
      writeFile(`app/src/main/java/${packagePath}/GeoDropMapWidgetProvider.kt`, PROVIDER_KT(pkg))
      writeFile('app/src/main/res/layout/geodrop_map_widget.xml', LAYOUT_XML)
      writeFile('app/src/main/res/drawable/geodrop_widget_bg.xml', DRAWABLE_XML)
      writeFile('app/src/main/res/xml/geodrop_map_widget_info.xml', INFO_XML)
      writeFile('app/src/main/res/values/geodrop_widget_strings.xml', STRINGS_XML)
      return cfg
    },
  ])

  return config
}

module.exports = withGeoDropMapWidget
