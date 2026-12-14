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
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/geodrop_map_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/geodrop_widget_bg">

    <ImageView
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:contentDescription="GeoDrop map preview"
        android:scaleType="centerCrop"
        android:src="@drawable/geodrop_widget_map" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="bottom"
        android:orientation="vertical"
        android:padding="16dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="GeoDrop Map"
            android:textColor="#14171C"
            android:textSize="18sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:text="Nearby drops, points &amp; notes — tap to open"
            android:textColor="#5B6472"
            android:textSize="12sp" />
    </LinearLayout>
</FrameLayout>
`

// Static map preview for the widget (Android widgets host RemoteViews only —
// a live WebView cannot be embedded). Light cartography with the same
// category pins the in-app map uses. NOTE: the vector attribute is
// android:strokeLineCap (capital C) — aapt2 rejects strokeLinecap at link time.
const MAP_DRAWABLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="400dp"
    android:height="220dp"
    android:viewportWidth="400"
    android:viewportHeight="220">
    <clipPath android:pathData="M20,0H380A20,20 0,0 1,400 20V200A20,20 0,0 1,380 220H20A20,20 0,0 1,0 200V20A20,20 0,0 1,20 0Z" />
    <path android:fillColor="#E9E7E3" android:pathData="M0,0h400v220H0z" />
    <path android:fillColor="#BFE0F2" android:pathData="M0,182Q110,160 210,188T400,172V220H0Z" />
    <path android:fillColor="#D8EAD2" android:pathData="M42,60a28,28 0 1,0 56,0a28,28 0 1,0 -56,0" />
    <path android:fillColor="#D8EAD2" android:pathData="M284,50a36,36 0 1,0 72,0a36,36 0 1,0 -72,0" />
    <path android:fillColor="#D8EAD2" android:pathData="M226,150a24,24 0 1,0 48,0a24,24 0 1,0 -48,0" />
    <path android:fillColor="#00000000" android:pathData="M-10,70L410,40M60,230L170,-10M0,140L410,120M300,230L250,-10" android:strokeColor="#FFFFFF" android:strokeLineCap="round" android:strokeWidth="14" />
    <path android:fillColor="#00000000" android:pathData="M0,100L400,90M120,220L140,0M230,220L210,0M330,220L350,0M0,202L400,192" android:strokeColor="#F7F5F0" android:strokeLineCap="round" android:strokeWidth="6" />
    <group android:translateX="90" android:translateY="80">
        <path android:fillColor="#33000000" android:pathData="M-15,3a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <path android:fillColor="#8DC63F" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <path android:fillColor="#00000000" android:pathData="M-6.5,0a6.5,6.5 0 1,0 13,0a6.5,6.5 0 1,0 -13,0" android:strokeColor="#FFFFFF" android:strokeWidth="3" />
    </group>
    <group android:translateX="308" android:translateY="58">
        <path android:fillColor="#15181D" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <path android:fillColor="#FFFFFF" android:pathData="M-4.5,0a4.5,4.5 0 1,0 9,0a4.5,4.5 0 1,0 -9,0" />
    </group>
    <group android:translateX="198" android:translateY="118">
        <path android:fillColor="#4BCC00" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <group android:scaleX="0.62" android:scaleY="0.62" android:translateX="-12" android:translateY="-12">
            <path android:fillColor="#FFFFFF" android:pathData="M12,2l2.9,6.6 7.1,0.6 -5.4,4.7 1.6,7 -6.2,-3.7 -6.2,3.7 1.6,-7L2,9.2l7.1,-0.6z" />
        </group>
    </group>
    <group android:translateX="128" android:translateY="150">
        <group android:translateX="-128" android:translateY="-150">
            <path android:fillColor="#9333EA" android:pathData="M118.2,138h19.6a4.2,4.2 0 0,1 4.2,4.2v19.6a4.2,4.2 0 0,1 -4.2,4.2h-19.6a4.2,4.2 0 0,1 -4.2,-4.2v-19.6a4.2,4.2 0 0,1 4.2,-4.2z" />
        </group>
        <group android:scaleX="0.55" android:scaleY="0.55" android:translateX="-12" android:translateY="-12">
            <path android:fillColor="#FFFFFF" android:pathData="M20,2H4a2,2 0 0,0 -2,2v18l4,-4h14a2,2 0 0,0 2,-2V4a2,2 0 0,0 -2,-2z" />
        </group>
    </group>
    <group android:translateX="268" android:translateY="148">
        <path android:fillColor="#F472B6" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <group android:scaleX="0.58" android:scaleY="0.58" android:translateX="-12" android:translateY="-12">
            <path android:fillColor="#FFFFFF" android:pathData="M5,7.5h16a2,2 0 0,1 2,2v10a2,2 0 0,1 -2,2H5a2,2 0 0,1 -2,-2v-10a2,2 0 0,1 2,-2z" />
            <path android:fillColor="#FFFFFF" android:pathData="M9.7,3.5h4.6a1.2,1.2 0 0,1 1.2,1.2v2.8H8.5V4.7a1.2,1.2 0 0,1 1.2,-1.2z" />
        </group>
    </group>
    <group android:translateX="348" android:translateY="118">
        <path android:fillColor="#FB923C" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <group android:scaleX="0.58" android:scaleY="0.58" android:translateX="-12" android:translateY="-12">
            <path android:fillColor="#FFFFFF" android:pathData="M3,10v4h4l9,4.6V5.4L7,10H3z" />
        </group>
    </group>
    <group android:translateX="168" android:translateY="42">
        <path android:fillColor="#38BDF8" android:pathData="M-15,0a15,15 0 1,0 30,0a15,15 0 1,0 -30,0" />
        <group android:scaleX="0.58" android:scaleY="0.58" android:translateX="-12" android:translateY="-12">
            <path android:fillColor="#FFFFFF" android:pathData="M13,2L4.5,13.5H11L9.5,22 19,10h-6.5L13,2z" />
        </group>
    </group>
</vector>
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
      writeFile('app/src/main/res/drawable/geodrop_widget_map.xml', MAP_DRAWABLE_XML)
      writeFile('app/src/main/res/drawable/geodrop_widget_bg.xml', DRAWABLE_XML)
      writeFile('app/src/main/res/xml/geodrop_map_widget_info.xml', INFO_XML)
      writeFile('app/src/main/res/values/geodrop_widget_strings.xml', STRINGS_XML)
      return cfg
    },
  ])

  return config
}

module.exports = withGeoDropMapWidget
