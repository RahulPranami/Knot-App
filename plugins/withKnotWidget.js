const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins');

const PACKAGE_NAME = 'com.rahulpranami.Knot';

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="#FFF9FA" />
  <stroke android:width="1dp" android:color="#EEDCE2" />
  <corners android:radius="18dp" />
</shape>
`;

const WIDGET_FLAME_VECTOR_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="14dp"
  android:height="14dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#E36064"
    android:pathData="M12,2C9.5,6 6,8.5 6,13.5C6,17.5 8.7,21 12,21C15.3,21 18,17.5 18,13.5C18,10.5 16.5,8.2 14.8,6.5C14.5,8.3 13.5,9.2 12.2,9.5C12.8,7.3 12.6,4.6 12,2Z" />
</vector>
`;

const WIDGET_PET_VECTOR_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="22dp"
  android:height="22dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#79354C"
    android:pathData="M12,11.5C9.5,11.5 7.5,13.4 7.5,15.8C7.5,18.2 9.5,19.8 12,19.8C14.5,19.8 16.5,18.2 16.5,15.8C16.5,13.4 14.5,11.5 12,11.5Z" />
  <path android:fillColor="#E36064" android:pathData="M7.5,7.2A1.8,1.8 0 1,1 7.5,10.8A1.8,1.8 0 1,1 7.5,7.2Z" />
  <path android:fillColor="#E36064" android:pathData="M16.5,7.2A1.8,1.8 0 1,1 16.5,10.8A1.8,1.8 0 1,1 16.5,7.2Z" />
  <path android:fillColor="#E36064" android:pathData="M4.6,10.2A1.6,1.6 0 1,1 4.6,13.4A1.6,1.6 0 1,1 4.6,10.2Z" />
  <path android:fillColor="#E36064" android:pathData="M19.4,10.2A1.6,1.6 0 1,1 19.4,13.4A1.6,1.6 0 1,1 19.4,10.2Z" />
</vector>
`;

const WIDGET_CALENDAR_VECTOR_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="18dp"
  android:height="18dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#55273D"
    android:pathData="M19,4H18V2H16V4H8V2H6V4H5C3.9,4 3,4.9 3,6V20C3,21.1 3.9,22 5,22H19C20.1,22 21,21.1 21,20V6C21,4.9 20.1,4 19,4ZM19,20H5V9H19V20ZM7,12H12V17H7V12Z" />
</vector>
`;

const WIDGET_HEART_VECTOR_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="18dp"
  android:height="18dp"
  android:viewportWidth="24"
  android:viewportHeight="24">
  <path
    android:fillColor="#E36064"
    android:pathData="M12,21.35L10.55,20.03C5.4,15.36 2,12.28 2,8.5C2,5.42 4.42,3 7.5,3C9.24,3 10.91,3.81 12,5.09C13.09,3.81 14.76,3 16.5,3C19.58,3 22,5.42 22,8.5C22,12.28 18.6,15.36 13.45,20.04L12,21.35Z" />
</vector>
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/knot_widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/knot_widget_bg"
  android:orientation="vertical"
  android:padding="14dp">

  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal">

    <TextView
      android:id="@+id/knot_widget_title"
      android:layout_width="0dp"
      android:layout_height="wrap_content"
      android:layout_weight="1"
      android:ellipsize="end"
      android:maxLines="1"
      android:text="Knot"
      android:textColor="#55273D"
      android:textSize="16sp"
      android:textStyle="bold" />

    <LinearLayout
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:background="#FFF1F2"
      android:gravity="center_vertical"
      android:orientation="horizontal"
      android:paddingLeft="8dp"
      android:paddingTop="3dp"
      android:paddingRight="10dp"
      android:paddingBottom="3dp">

      <ImageView
        android:layout_width="13dp"
        android:layout_height="13dp"
        android:layout_marginRight="4dp"
        android:contentDescription="Streak"
        android:src="@drawable/ic_knot_flame" />

      <TextView
        android:id="@+id/knot_widget_streak"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="0"
        android:textColor="#E36064"
        android:textSize="12sp"
        android:textStyle="bold" />
    </LinearLayout>
  </LinearLayout>

  <TextView
    android:id="@+id/knot_widget_mood"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginTop="6dp"
    android:ellipsize="end"
    android:maxLines="1"
    android:text="Mochi is waiting to check in"
    android:textColor="#79354C"
    android:textSize="13sp"
    android:textStyle="bold" />

  <TextView
    android:id="@+id/knot_widget_prompt"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginTop="4dp"
    android:ellipsize="end"
    android:maxLines="2"
    android:text="Open Knot to answer today's daily question together."
    android:textColor="#6B525D"
    android:textSize="12sp" />
</LinearLayout>
`;

const WIDGET_PET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/knot_pet_widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/knot_widget_bg"
  android:gravity="center_vertical"
  android:orientation="vertical"
  android:padding="14dp">

  <LinearLayout
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal">

    <ImageView
      android:layout_width="22dp"
      android:layout_height="22dp"
      android:layout_marginRight="8dp"
      android:contentDescription="Bond Pet"
      android:src="@drawable/ic_knot_pet" />

    <TextView
      android:id="@+id/knot_pet_name"
      android:layout_width="0dp"
      android:layout_height="wrap_content"
      android:layout_weight="1"
      android:ellipsize="end"
      android:maxLines="1"
      android:text="Mochi"
      android:textColor="#55273D"
      android:textSize="15sp"
      android:textStyle="bold" />

    <TextView
      android:id="@+id/knot_pet_score"
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:background="#FFF1F2"
      android:paddingLeft="8dp"
      android:paddingTop="3dp"
      android:paddingRight="8dp"
      android:paddingBottom="3dp"
      android:text="72/100"
      android:textColor="#E36064"
      android:textSize="12sp"
      android:textStyle="bold" />
  </LinearLayout>

  <TextView
    android:id="@+id/knot_pet_house"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginTop="8dp"
    android:ellipsize="end"
    android:maxLines="2"
    android:text="Cozy &amp; steady home · Tap to care"
    android:textColor="#79354C"
    android:textSize="12sp"
    android:textStyle="bold" />
</LinearLayout>
`;

const WIDGET_COUNTDOWN_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/knot_countdown_widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/knot_widget_bg"
  android:gravity="center_vertical"
  android:orientation="horizontal"
  android:padding="14dp">

  <ImageView
    android:layout_width="22dp"
    android:layout_height="22dp"
    android:layout_marginRight="10dp"
    android:contentDescription="Countdown"
    android:src="@drawable/ic_knot_calendar" />

  <LinearLayout
    android:layout_width="0dp"
    android:layout_height="wrap_content"
    android:layout_weight="1"
    android:orientation="vertical">

    <TextView
      android:id="@+id/knot_countdown_headline"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:ellipsize="end"
      android:maxLines="1"
      android:text="Plan next meetup"
      android:textColor="#55273D"
      android:textSize="14sp"
      android:textStyle="bold" />

    <TextView
      android:id="@+id/knot_countdown_subline"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="2dp"
      android:ellipsize="end"
      android:maxLines="1"
      android:text="Open Calendar or LDR toolkit"
      android:textColor="#6B525D"
      android:textSize="12sp" />
  </LinearLayout>
</LinearLayout>
`;

const WIDGET_NOTE_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/knot_note_widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/knot_widget_bg"
  android:gravity="center_vertical"
  android:orientation="horizontal"
  android:padding="14dp">

  <ImageView
    android:layout_width="20dp"
    android:layout_height="20dp"
    android:layout_marginRight="10dp"
    android:contentDescription="Love Note"
    android:src="@drawable/ic_knot_heart" />

  <LinearLayout
    android:layout_width="0dp"
    android:layout_height="wrap_content"
    android:layout_weight="1"
    android:orientation="vertical">

    <TextView
      android:id="@+id/knot_note_sender"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:ellipsize="end"
      android:maxLines="1"
      android:text="Spark Love Note"
      android:textColor="#79354C"
      android:textSize="12sp"
      android:textStyle="bold" />

    <TextView
      android:id="@+id/knot_note_text"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="2dp"
      android:ellipsize="end"
      android:maxLines="2"
      android:text="Send your partner a quick note today."
      android:textColor="#55273D"
      android:textSize="13sp" />
  </LinearLayout>
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:initialLayout="@layout/knot_status_widget"
  android:minWidth="250dp"
  android:minHeight="110dp"
  android:resizeMode="horizontal|vertical"
  android:targetCellWidth="4"
  android:targetCellHeight="2"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen" />
`;

const WIDGET_PET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:initialLayout="@layout/knot_pet_widget"
  android:minWidth="140dp"
  android:minHeight="100dp"
  android:resizeMode="horizontal|vertical"
  android:targetCellWidth="2"
  android:targetCellHeight="2"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen" />
`;

const WIDGET_COUNTDOWN_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:initialLayout="@layout/knot_countdown_widget"
  android:minWidth="250dp"
  android:minHeight="56dp"
  android:resizeMode="horizontal|vertical"
  android:targetCellWidth="4"
  android:targetCellHeight="1"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen" />
`;

const WIDGET_NOTE_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:initialLayout="@layout/knot_note_widget"
  android:minWidth="250dp"
  android:minHeight="56dp"
  android:resizeMode="horizontal|vertical"
  android:targetCellWidth="4"
  android:targetCellHeight="1"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen" />
`;

const WIDGET_SUPPORT_KT = `package ${PACKAGE_NAME}

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

object KnotWidgetSupport {
  const val PREFS_NAME = "knot_widget_prefs"

  fun createDeepLinkPendingIntent(context: Context, uriString: String, requestCode: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString), context, MainActivity::class.java)
    intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    return PendingIntent.getActivity(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }
}
`;

const WIDGET_PROVIDER_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class KnotStatusWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val prefs = context.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    val title = prefs.getString("title", "Knot") ?: "Knot"
    val mood = prefs.getString("mood", "Tap to check in with your partner") ?: "Tap to check in with your partner"
    val streakRaw = prefs.getString("streak", "0") ?: "0"
    val streak = streakRaw.replace(Regex("[^0-9]"), "").ifEmpty { "0" }
    val prompt = prefs.getString("prompt", "Today's daily question awaits") ?: "Today's daily question awaits"
    val pendingIntent = KnotWidgetSupport.createDeepLinkPendingIntent(context, "knot:///(tabs)/home", 101)

    for (appWidgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.knot_status_widget)
      views.setTextViewText(R.id.knot_widget_title, title)
      views.setTextViewText(R.id.knot_widget_mood, mood)
      views.setTextViewText(R.id.knot_widget_streak, streak)
      views.setTextViewText(R.id.knot_widget_prompt, prompt)
      views.setOnClickPendingIntent(R.id.knot_widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

const WIDGET_PET_PROVIDER_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class KnotPetWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val prefs = context.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    val petName = prefs.getString("petName", "Mochi") ?: "Mochi"
    val bondScore = prefs.getString("bondScore", "Sprout tree") ?: "Sprout tree"
    val houseLabel = prefs.getString("houseLabel", "Cozy & steady home") ?: "Cozy & steady home"
    val pendingIntent = KnotWidgetSupport.createDeepLinkPendingIntent(context, "knot:///modules/bond", 102)

    for (appWidgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.knot_pet_widget)
      views.setTextViewText(R.id.knot_pet_name, petName)
      views.setTextViewText(R.id.knot_pet_score, bondScore)
      views.setTextViewText(R.id.knot_pet_house, houseLabel)
      views.setOnClickPendingIntent(R.id.knot_pet_widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

const WIDGET_COUNTDOWN_PROVIDER_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class KnotCountdownWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val prefs = context.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    val headline = prefs.getString("meetupHeadline", "Plan next meetup") ?: "Plan next meetup"
    val subline = prefs.getString("meetupSubline", "Open Calendar or LDR toolkit") ?: "Open Calendar or LDR toolkit"
    val pendingIntent = KnotWidgetSupport.createDeepLinkPendingIntent(context, "knot:///(tabs)/calendar", 103)

    for (appWidgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.knot_countdown_widget)
      views.setTextViewText(R.id.knot_countdown_headline, headline)
      views.setTextViewText(R.id.knot_countdown_subline, subline)
      views.setOnClickPendingIntent(R.id.knot_countdown_widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

const WIDGET_NOTE_PROVIDER_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class KnotNoteWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val prefs = context.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    val sender = prefs.getString("noteSender", "Spark Love Note") ?: "Spark Love Note"
    val noteText = prefs.getString("noteText", "Send your partner a quick note today.") ?: "Send your partner a quick note today."
    val pendingIntent = KnotWidgetSupport.createDeepLinkPendingIntent(context, "knot:///modules/spark", 104)

    for (appWidgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.knot_note_widget)
      views.setTextViewText(R.id.knot_note_sender, sender)
      views.setTextViewText(R.id.knot_note_text, noteText)
      views.setOnClickPendingIntent(R.id.knot_note_widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

const WIDGET_MODULE_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KnotWidgetModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "KnotWidgetModule"

  @ReactMethod
  fun updateWidget(title: String, mood: String, streak: String, prompt: String) {
    val prefs = reactContext.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString("title", title)
      .putString("mood", mood)
      .putString("streak", streak)
      .putString("prompt", prompt)
      .apply()
    refreshProvider(KnotStatusWidgetProvider::class.java, KnotStatusWidgetProvider())
  }

  @ReactMethod
  fun updateAllWidgets(
    title: String,
    mood: String,
    streak: String,
    prompt: String,
    petName: String,
    bondScore: String,
    houseLabel: String,
    meetupHeadline: String,
    meetupSubline: String,
    noteSender: String,
    noteText: String
  ) {
    val prefs = reactContext.getSharedPreferences(KnotWidgetSupport.PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString("title", title)
      .putString("mood", mood)
      .putString("streak", streak)
      .putString("prompt", prompt)
      .putString("petName", petName)
      .putString("bondScore", bondScore)
      .putString("houseLabel", houseLabel)
      .putString("meetupHeadline", meetupHeadline)
      .putString("meetupSubline", meetupSubline)
      .putString("noteSender", noteSender)
      .putString("noteText", noteText)
      .apply()

    refreshProvider(KnotStatusWidgetProvider::class.java, KnotStatusWidgetProvider())
    refreshProvider(KnotPetWidgetProvider::class.java, KnotPetWidgetProvider())
    refreshProvider(KnotCountdownWidgetProvider::class.java, KnotCountdownWidgetProvider())
    refreshProvider(KnotNoteWidgetProvider::class.java, KnotNoteWidgetProvider())
  }

  private fun refreshProvider(cls: Class<out AppWidgetProvider>, provider: AppWidgetProvider) {
    try {
      val manager = AppWidgetManager.getInstance(reactContext) ?: return
      val component = ComponentName(reactContext, cls)
      val ids = manager.getAppWidgetIds(component)
      if (ids.isNotEmpty()) {
        provider.onUpdate(reactContext, manager, ids)
      }
    } catch (_: Throwable) {
      // Never crash the JS bridge if launcher AppWidgetManager throws on OEM devices.
    }
  }
}
`;

const WIDGET_PACKAGE_KT = `package ${PACKAGE_NAME}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class KnotWidgetPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(KnotWidgetModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

const WIDGET_RECEIVERS = [
  { name: '.KnotStatusWidgetProvider', label: 'Knot Daily & Bond', resource: '@xml/knot_widget_info' },
  { name: '.KnotPetWidgetProvider', label: 'Knot Pet & Bond Score', resource: '@xml/knot_pet_widget_info' },
  { name: '.KnotCountdownWidgetProvider', label: 'Knot Meetup & Plans', resource: '@xml/knot_countdown_widget_info' },
  { name: '.KnotNoteWidgetProvider', label: 'Knot Love Note', resource: '@xml/knot_note_widget_info' },
];

/**
 * Expo config plugin injecting all 4 Knot Android Home Screen AppWidgets & React Native bridge.
 */
module.exports = function withKnotWidget(config) {
  config = withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    app.receiver = app.receiver || [];
    for (const receiver of WIDGET_RECEIVERS) {
      const alreadyExists = app.receiver.some((item) => item.$?.['android:name'] === receiver.name);
      if (!alreadyExists) {
        app.receiver.push({
          $: {
            'android:name': receiver.name,
            'android:exported': 'true',
            'android:label': receiver.label,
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
                'android:resource': receiver.resource,
              },
            },
          ],
        });
      }
    }

    return modConfig;
  });

  config = withMainApplication(config, (modConfig) => {
    let src = modConfig.modResults.contents;
    if (!src.includes('KnotWidgetPackage()')) {
      src = src.replace(
        '// add(MyReactNativePackage())',
        '// add(MyReactNativePackage())\n          add(KnotWidgetPackage())',
      );
      modConfig.modResults.contents = src;
    }
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const javaDir = path.join(androidRoot, 'app', 'src', 'main', 'java', ...PACKAGE_NAME.split('.'));
      const resDir = path.join(androidRoot, 'app', 'src', 'main', 'res');

      ensureDir(javaDir);
      ensureDir(path.join(resDir, 'layout'));
      ensureDir(path.join(resDir, 'drawable'));
      ensureDir(path.join(resDir, 'xml'));

      fs.writeFileSync(path.join(javaDir, 'KnotWidgetSupport.kt'), WIDGET_SUPPORT_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotStatusWidgetProvider.kt'), WIDGET_PROVIDER_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotPetWidgetProvider.kt'), WIDGET_PET_PROVIDER_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotCountdownWidgetProvider.kt'), WIDGET_COUNTDOWN_PROVIDER_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotNoteWidgetProvider.kt'), WIDGET_NOTE_PROVIDER_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotWidgetModule.kt'), WIDGET_MODULE_KT);
      fs.writeFileSync(path.join(javaDir, 'KnotWidgetPackage.kt'), WIDGET_PACKAGE_KT);

      fs.writeFileSync(path.join(resDir, 'layout', 'knot_status_widget.xml'), WIDGET_LAYOUT_XML);
      fs.writeFileSync(path.join(resDir, 'layout', 'knot_pet_widget.xml'), WIDGET_PET_LAYOUT_XML);
      fs.writeFileSync(path.join(resDir, 'layout', 'knot_countdown_widget.xml'), WIDGET_COUNTDOWN_LAYOUT_XML);
      fs.writeFileSync(path.join(resDir, 'layout', 'knot_note_widget.xml'), WIDGET_NOTE_LAYOUT_XML);

      fs.writeFileSync(path.join(resDir, 'drawable', 'knot_widget_bg.xml'), WIDGET_BG_XML);
      fs.writeFileSync(path.join(resDir, 'drawable', 'ic_knot_flame.xml'), WIDGET_FLAME_VECTOR_XML);
      fs.writeFileSync(path.join(resDir, 'drawable', 'ic_knot_pet.xml'), WIDGET_PET_VECTOR_XML);
      fs.writeFileSync(path.join(resDir, 'drawable', 'ic_knot_calendar.xml'), WIDGET_CALENDAR_VECTOR_XML);
      fs.writeFileSync(path.join(resDir, 'drawable', 'ic_knot_heart.xml'), WIDGET_HEART_VECTOR_XML);

      fs.writeFileSync(path.join(resDir, 'xml', 'knot_widget_info.xml'), WIDGET_INFO_XML);
      fs.writeFileSync(path.join(resDir, 'xml', 'knot_pet_widget_info.xml'), WIDGET_PET_INFO_XML);
      fs.writeFileSync(path.join(resDir, 'xml', 'knot_countdown_widget_info.xml'), WIDGET_COUNTDOWN_INFO_XML);
      fs.writeFileSync(path.join(resDir, 'xml', 'knot_note_widget_info.xml'), WIDGET_NOTE_INFO_XML);

      const proguardPath = path.join(androidRoot, 'app', 'proguard-rules.pro');
      if (fs.existsSync(proguardPath)) {
        const existingProguard = fs.readFileSync(proguardPath, 'utf8');
        if (!existingProguard.includes('com.rahulpranami.Knot.**')) {
          fs.writeFileSync(
            proguardPath,
            `${existingProguard.trimEnd()}\n\n# Knot native modules, widgets, worklets, SVG & Clerk\n-keep class com.rahulpranami.Knot.** { *; }\n-keep class com.swmansion.worklets.** { *; }\n-keep class com.swmansion.gesturehandler.** { *; }\n-keep class com.horcrux.svg.** { *; }\n-keep class expo.modules.** { *; }\n-keep class com.clerk.** { *; }\n`,
          );
        }
      }

      return modConfig;
    },
  ]);

  return config;
};
