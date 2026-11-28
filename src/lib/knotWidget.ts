import { NativeModules, Platform } from 'react-native';

export interface KnotWidgetSnapshot {
  title?: string;
  mood?: string;
  streak?: string;
  prompt?: string;
  petName?: string;
  treeLabel?: string;
  houseLabel?: string;
  meetupHeadline?: string;
  meetupSubline?: string;
  noteSender?: string;
  noteText?: string;
}

interface NativeKnotWidgetModule {
  updateWidget: (title: string, mood: string, streak: string, prompt: string) => void;
  updateAllWidgets?: (
    title: string,
    mood: string,
    streak: string,
    prompt: string,
    petName: string,
    bondScore: string,
    houseLabel: string,
    meetupHeadline: string,
    meetupSubline: string,
    noteSender: string,
    noteText: string,
  ) => void;
}

const nativeWidgetModule = NativeModules.KnotWidgetModule as NativeKnotWidgetModule | undefined;

/**
 * Pushes couple, Bond Pet, Meetup Countdown, and Love Note updates to all 4 native Android Home Screen AppWidgets.
 */
export function syncAndroidWidget(snapshot: KnotWidgetSnapshot): boolean {
  if (Platform.OS !== 'android' || !nativeWidgetModule) {
    return false;
  }

  const title = snapshot.title ?? 'Knot';
  const mood = snapshot.mood ?? 'Tap to check in';
  const streak = snapshot.streak ?? '0';
  const prompt = snapshot.prompt ?? 'Open Knot to answer today’s daily question.';

  try {
    if (nativeWidgetModule.updateAllWidgets) {
      nativeWidgetModule.updateAllWidgets(
        title,
        mood,
        streak,
        prompt,
        snapshot.petName ?? 'Mochi',
        snapshot.treeLabel ?? 'Sprout tree',
        snapshot.houseLabel ?? mood,
        snapshot.meetupHeadline ?? 'Plan next meetup',
        snapshot.meetupSubline ?? 'Open Calendar or LDR toolkit',
        snapshot.noteSender ?? 'Spark Love Note',
        snapshot.noteText ?? 'Send your partner a quick note today.',
      );
      return true;
    }

    if (nativeWidgetModule.updateWidget) {
      nativeWidgetModule.updateWidget(title, mood, streak, prompt);
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function isNativeAndroidWidgetAvailable(): boolean {
  return Platform.OS === 'android' && Boolean(nativeWidgetModule?.updateWidget);
}
