import { Alert } from 'react-native';

/** Asks before doing something that can't be undone, and reports a failure. */
export function confirm(
  title: string,
  message: string,
  action: string,
  onConfirm: () => Promise<void>,
) {
  Alert.alert(title, message, [
    { text: 'Go back', style: 'cancel' },
    {
      text: action,
      style: 'destructive',
      onPress: () => {
        onConfirm().catch((error: Error) => Alert.alert('That did not work', error.message));
      },
    },
  ]);
}
