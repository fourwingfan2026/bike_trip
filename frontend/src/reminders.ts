import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { describeService, parseDate } from '@/format';
import type { Vehicle } from '@/vehicles';

/** The local time of day that reminders arrive. */
const REMINDER_TIME = { hour: 9, minute: 0 };

const CHANNEL_ID = 'service-reminders';
const SATURDAY = 6;
/** The same as the backend's "due soon" distance. */
const DUE_SOON_KM = 500;
/** How far ahead the Saturday reminders go if the app isn't opened. */
const SATURDAYS_AHEAD = 8;
/** iOS keeps at most 64 scheduled notifications per app. */
const MAX_REMINDERS = 60;

type Reminder = { date: Date; title: string; body: string };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Reminder time on a day, moved by a number of days. */
function reminderTime(day: Date, addDays = 0): Date {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() + addDays,
    REMINDER_TIME.hour,
    REMINDER_TIME.minute,
  );
}

/** Whole days between two dates, ignoring the time of day. */
function daysBetween(from: Date, to: Date): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return (day(to) - day(from)) / 86_400_000;
}

/** The next Saturdays after `now`, none earlier than `from`. */
function nextSaturdays(from: Date, now: Date): Date[] {
  const start = from > now ? from : now;
  const first = reminderTime(start, SATURDAY - start.getDay());
  const skip = first > now ? 0 : 7;
  return Array.from({ length: SATURDAYS_AHEAD }, (_, week) =>
    reminderTime(first, skip + week * 7),
  );
}

/** Works out every upcoming reminder, soonest first. */
export function planReminders(vehicles: Vehicle[], now: Date): Reminder[] {
  const reminders = vehicles.flatMap((vehicle) => {
    const { service_status: status } = vehicle;
    const dueDate = parseDate(status.due_date);

    const dates = [
      reminderTime(dueDate, -7),
      reminderTime(dueDate),
      ...nextSaturdays(reminderTime(dueDate, 1), now),
    ];
    if (status.km_left <= DUE_SOON_KM) dates.push(...nextSaturdays(now, now));

    // The same moment can come up twice, such as when the due date is a Saturday.
    const times = new Set(dates.filter((date) => date > now).map((date) => date.getTime()));
    return [...times].map((time) => {
      const date = new Date(time);
      return {
        date,
        title: `${vehicle.brand} ${vehicle.model}`,
        body: describeService({ ...status, days_left: daysBetween(date, dueDate) }),
      };
    });
  });
  return reminders
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_REMINDERS);
}

async function isAllowed(): Promise<boolean> {
  let permission = await Notifications.getPermissionsAsync();
  // Ask only once. After that, the choice is changed in the phone's settings.
  if (permission.status === 'undetermined') {
    permission = await Notifications.requestPermissionsAsync();
  }
  return permission.granted;
}

async function replaceReminders(vehicles: Vehicle[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (vehicles.length === 0) return;

  if (Platform.OS === 'android') {
    // Android wants a channel before asking for permission. Creating it fails on
    // some phones, but reminders then arrive on the package's fallback channel.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Service reminders',
      // The lint rule can't see how the package exports this, but it exists.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch((error) => console.warn('Could not create the reminder channel', error));
  }
  if (!(await isAllowed())) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Update your km',
      body: 'Enter the latest odometer reading so your service reminders stay correct.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
      day: 1,
      ...REMINDER_TIME,
      channelId: CHANNEL_ID,
    },
  });
  for (const { date, title, body } of planReminders(vehicles, new Date())) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  }
}

let lastUpdate: Promise<void> = Promise.resolve();

/**
 * Replaces all reminders on this phone. Pass no vehicles to remove them all.
 * Updates run one at a time, so that two close together can't leave duplicates.
 */
export function updateReminders(vehicles: Vehicle[]): void {
  lastUpdate = lastUpdate
    .then(() => replaceReminders(vehicles))
    // The app still works without reminders.
    .catch((error) => console.warn('Could not update reminders', error));
}
