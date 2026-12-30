import { useState } from 'react';

import { FIELD_ERRORS, type SignupDetails } from '@/api';
import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { useSession } from '@/session';

type FieldErrors = Partial<Record<keyof SignupDetails, string>>;

/** The same rules as the backend, checked early for quick feedback. */
function findErrors(details: SignupDetails): FieldErrors {
  const valid: Record<keyof SignupDetails, boolean> = {
    full_name: details.full_name.length > 0,
    email: /^\S+@\S+\.\S+$/.test(details.email),
    phone: /^\+?[0-9]{10,15}$/.test(details.phone.replace(/[\s()-]/g, '')),
    password: details.password.length >= 8 && details.password.length <= 128,
  };
  const errors: FieldErrors = {};
  for (const field of Object.keys(valid) as (keyof SignupDetails)[]) {
    if (!valid[field]) errors[field] = FIELD_ERRORS[field];
  }
  return errors;
}

export default function SignupScreen() {
  const { signUp } = useSession();
  const [details, setDetails] = useState<SignupDetails>({
    full_name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  function field(name: keyof SignupDetails) {
    return {
      value: details[name],
      error: fieldErrors[name],
      onChangeText: (value: string) => {
        setDetails((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  }

  async function submit() {
    if (loading) return;
    const cleaned = {
      ...details,
      full_name: details.full_name.trim(),
      email: details.email.trim(),
    };
    const errors = findErrors(cleaned);
    setFieldErrors(errors);
    setError(undefined);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      await signUp(cleaned);
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <FormScreen title="Create account" subtitle="It only takes a minute." error={error}>
      <TextField label="Full name" autoComplete="name" maxLength={100} {...field('full_name')} />
      <TextField
        label="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        {...field('email')}
      />
      <TextField
        label="Phone number"
        keyboardType="phone-pad"
        autoComplete="tel"
        {...field('phone')}
      />
      <TextField
        label="Password"
        placeholder="At least 8 characters"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        onSubmitEditing={submit}
        {...field('password')}
      />
      <Button title="Create account" onPress={submit} loading={loading} />
      <TextLink href="/login" title="Already have an account? Log in" />
    </FormScreen>
  );
}
