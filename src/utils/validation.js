export const PASSWORD_MIN_LENGTH = 8;
export const FULL_NAME_MAX_LENGTH = 80;
export const BIO_MAX_LENGTH = 160;
export const PHONE_MAX_LENGTH = 20;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9\s().-]{6,20}$/;

export function validateFullName(fullName) {
  const value = String(fullName || '').trim();
  if (!value) return 'Le nom complet est obligatoire.';
  if (value.length > FULL_NAME_MAX_LENGTH) {
    return `Le nom complet ne doit pas dépasser ${FULL_NAME_MAX_LENGTH} caractères.`;
  }
  return null;
}

export function validateEmail(email) {
  const value = String(email || '').trim();
  if (!value) return 'L’email est obligatoire.';
  if (!EMAIL_PATTERN.test(value)) return 'Adresse email invalide.';
  return null;
}

export function validatePassword(password) {
  const value = String(password || '');
  if (!value) return 'Le mot de passe est obligatoire.';
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  return null;
}

export function validatePhoneNumber(phoneNumber) {
  const value = String(phoneNumber || '').trim();
  if (!value) return null;
  if (!PHONE_PATTERN.test(value)) return 'Numéro de téléphone invalide.';
  return null;
}

export function validateBio(bio) {
  const value = String(bio || '');
  if (value.length > BIO_MAX_LENGTH) {
    return `La biographie ne doit pas dépasser ${BIO_MAX_LENGTH} caractères.`;
  }
  return null;
}

export function validateSignup({ fullName, email, password, confirmPassword }) {
  const errors = {};
  const nameError = validateFullName(fullName);
  if (nameError) errors.fullName = nameError;
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;
  if (!confirmPassword) {
    errors.confirmPassword = 'Confirmez le mot de passe.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
  }
  return errors;
}

export function validateLogin({ email, password }) {
  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = 'Le mot de passe est obligatoire.';
  return errors;
}

export function validateProfile({ fullName, phoneNumber, bio }) {
  const errors = {};
  const nameError = validateFullName(fullName);
  if (nameError) errors.fullName = nameError;
  const phoneError = validatePhoneNumber(phoneNumber);
  if (phoneError) errors.phoneNumber = phoneError;
  const bioError = validateBio(bio);
  if (bioError) errors.bio = bioError;
  return errors;
}
