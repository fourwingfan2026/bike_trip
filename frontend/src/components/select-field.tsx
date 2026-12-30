import { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { FieldButton } from '@/components/field-button';
import { colors } from '@/theme';

const MAX_LENGTH = 50;

type Props = {
  label: string;
  value: string;
  options: string[];
  error?: string;
  onChange: (value: string) => void;
};

/** A searchable list that also accepts a typed value that isn't in it. */
export function SelectField({ label, value, options, error, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const typed = search.trim();
  const query = typed.toLowerCase();
  const matches = options.filter((option) => option.toLowerCase().includes(query));
  const isListed = options.some((option) => option.toLowerCase() === query);

  function close() {
    setOpen(false);
    setSearch('');
  }

  function choose(choice: string) {
    onChange(choice);
    close();
  }

  return (
    <>
      <FieldButton
        label={label}
        value={value}
        placeholder={`Choose ${label.toLowerCase()}`}
        error={error}
        onPress={() => setOpen(true)}
      />
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaProvider>
          <SafeAreaView style={styles.screen}>
            <KeyboardAvoidingView behavior="padding" style={styles.screen}>
              <View style={styles.header}>
                <Text style={styles.title} accessibilityRole="header">
                  {label}
                </Text>
                <Pressable accessibilityRole="button" onPress={close} hitSlop={12}>
                  <Text style={styles.action}>Close</Text>
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel={`Search or type a ${label.toLowerCase()}`}
                placeholder="Search, or type your own"
                placeholderTextColor={colors.mutedText}
                value={search}
                onChangeText={setSearch}
                maxLength={MAX_LENGTH}
                autoCorrect={false}
                style={styles.search}
              />
              <FlatList
                data={matches}
                keyExtractor={(option) => option}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => choose(item)}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                    <Text style={[styles.rowText, item === value && styles.action]}>{item}</Text>
                  </Pressable>
                )}
                ListFooterComponent={
                  typed && !isListed ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => choose(typed)}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                      <Text style={styles.action}>Use “{typed}”</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.hint}>Other? Type the name in the box above.</Text>
                  )
                }
              />
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  action: { fontSize: 16, fontWeight: '600', color: colors.primary },
  search: {
    minHeight: 48,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    fontSize: 16,
    color: colors.text,
  },
  row: { minHeight: 52, paddingHorizontal: 20, justifyContent: 'center' },
  pressed: { backgroundColor: colors.card },
  rowText: { fontSize: 16, color: colors.text },
  hint: { padding: 20, fontSize: 15, color: colors.mutedText },
});
