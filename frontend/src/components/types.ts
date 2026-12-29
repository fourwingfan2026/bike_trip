import type { Session } from '../auth/api';

export type ProviderButtonProps = {
  onSignedIn: (session: Session) => void;
  /** Called with an empty string to clear an earlier message. */
  onError: (message: string) => void;
};
