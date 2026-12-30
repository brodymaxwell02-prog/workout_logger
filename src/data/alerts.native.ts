import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { restAlerts, type AlertState } from './rest-alerts';

const ID = 'rest';

// With the app open, it says so itself.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});

export const alertState = async (): Promise<AlertState> => {
  const { granted, canAskAgain, status } = await Notifications.getPermissionsAsync();
  return granted ? 'on' : status === 'undetermined' && canAskAgain ? 'ask' : 'off';
};

export const askForAlerts = async (): Promise<void> => {
  await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
};

/** Plans the alert for the end of the rest, in place of any other. Null takes it back. */
export const setRestAlert = restAlerts({
  state: alertState,
  ask: askForAlerts,
  // Other people can see a locked phone, so it does not say which exercise.
  plan: async (end) => {
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { title: 'Rest is over', body: 'Time for your next set.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: end },
    });
  },
  cancel: () => Notifications.cancelScheduledNotificationAsync(ID),
});

/** Removes an alert that already appeared. */
export const clearRestAlert = () => void Notifications.dismissNotificationAsync(ID).catch(() => {});

export const openAlertSettings = () => void Linking.openSettings().catch(() => {});
