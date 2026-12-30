import { Alert } from 'react-native';

/** Asks before deleting, and reports a delete that fails. */
export function confirmDelete(title: string, message: string, onDelete: () => Promise<void>) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete',
      style: 'destructive',
      onPress: () => {
        onDelete().catch((error: Error) => Alert.alert('Not deleted', error.message));
      },
    },
  ]);
}
