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

export default function LoginScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef(null);

  const handleSubmit = async () => {
    if (submitting) return;
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      await signIn({ email, password });
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors);
      } else if (error.code === AUTH_ERRORS.CONFIGURATION) {
        setFormError(error.message);
      } else if (error.code !== AUTH_ERRORS.INVALID_CREDENTIALS) {
        console.warn('Connexion impossible', error);
        setFormError(error.message || 'Connexion impossible pour le moment. Réessayez.');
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
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={[styles.logo, { backgroundColor: theme.accentSoft }]}>
            <Ionicons name="airplane-outline" size={30} color={theme.accentSoftText} />
          </View>
          <Text style={[styles.appName, { color: theme.text }]}>TripMate</Text>
          <Text style={[styles.title, { color: theme.text }]}>Bon retour</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Connectez-vous pour retrouver vos voyages.
          </Text>
        </View>

        <View style={styles.form}>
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
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <InputField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            placeholder="Votre mot de passe"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            icon="lock-closed-outline"
            error={errors.password}
            inputRef={passwordRef}
            onSubmitEditing={handleSubmit}
          />

          {formError || errors.form ? (
            <Text style={[styles.formError, { color: theme.danger }]}>
              {formError || errors.form}
            </Text>
          ) : null}

          <Button
            title="Se connecter"
            onPress={handleSubmit}
            loading={submitting}
            loadingTitle="Connexion…"
            disabled={submitting}
            style={styles.submit}
          />
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            Pas encore de compte ?
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Inscription')}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text style={[styles.footerLink, { color: theme.link }]}>Créer un compte</Text>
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
    justifyContent: 'center',
  },
  brand: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  appName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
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
    marginTop: 28,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '600',
  },
});
