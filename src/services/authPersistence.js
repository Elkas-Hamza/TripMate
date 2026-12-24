import { browserLocalPersistence } from 'firebase/auth';

export function getAuthPersistence() {
  return browserLocalPersistence;
}
