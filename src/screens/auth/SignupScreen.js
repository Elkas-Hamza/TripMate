import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useAuth, AUTH_ERRORS } from '../../context/AuthContext';
import { Button, InputField } from '../../components/ui';
import { PASSWORD_MIN_LENGTH } from '../../utils/validation';

export default function SignupScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const handleSubmit = async () => {
    if (submitting) return;
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      await signUp({ fullName, email, password, confirmPassword });
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors);
      } else if (error.code === AUTH_ERRORS.CONFIGURATION) {
        setFormError(error.message);
      } else if (error.code !== AUTH_ERRORS.EMAIL_TAKEN) {
        console.warn('Inscription impossible', error);
        setFormError(error.message || 'Inscription impossible pour le moment. Réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={10}
          style={[styles.back, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>Créer un compte</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Quelques informations suffisent pour commencer à planifier vos voyages.
        </Text>

        <View style={styles.form}>
          <InputField
            label="Nom complet"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Prénom et nom"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            icon="person-outline"
            error={errors.fullName}
            onSubmitEditing={() => emailRef.current?.focus()}
          />
          <InputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="vous@exemple.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            icon="mail-outline"
            error={errors.email}
            inputRef={emailRef}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <InputField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            placeholder="Choisissez un mot de passe"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            icon="lock-closed-outline"
            hint={`${PASSWORD_MIN_LENGTH} caractères minimum.`}
            error={errors.password}
            inputRef={passwordRef}
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <InputField
            label="Confirmer le mot de passe"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Saisissez-le à nouveau"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            icon="shield-checkmark-outline"
            error={errors.confirmPassword}
            inputRef={confirmRef}
            onSubmitEditing={handleSubmit}
          />

          {formError ? (
            <Text style={[styles.formError, { color: theme.danger }]}>{formError}</Text>
          ) : null}

          <Button
            title="Créer mon compte"
            onPress={handleSubmit}
            loading={submitting}
            loadingTitle="Création du compte…"
            disabled={submitting}
            style={styles.submit}
          />
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            Déjà un compte ?
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Connexion')}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text style={[styles.footerLink, { color: theme.link }]}>Se connecter</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 6,
    marginBottom: 24,
  },
  form: {
    gap: 16,
  },
  formError: {
    fontSize: 14,
    textAlign: 'center',
  },
  submit: {
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '600',
  },
});
