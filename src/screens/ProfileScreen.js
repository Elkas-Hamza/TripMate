import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, Card, InputField, Screen } from '../components/ui';
import {
  BIO_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  validateProfile,
} from '../utils/validation';

function confirmSignOut() {
  const title = 'Se déconnecter';
  const message = 'Voulez-vous vraiment vous déconnecter ?';
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(message));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

function formatMemberSince(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export default function ProfileScreen() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  // La clé réinitialise le formulaire si l'utilisateur connecté change.
  return <ProfileForm key={user.id} user={user} />;
}

function ProfileForm({ user }) {
  const { theme, mode, setMode } = useTheme();
  const { updateProfile, signOut } = useAuth();
  const tabBarHeight = useBottomTabBarHeight();

  const [fullName, setFullName] = useState(user.fullName ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [profilePicture, setProfilePicture] = useState(user.profilePicture ?? null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const savedTimer = useRef(null);

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    []
  );

  const isDirty =
    fullName.trim() !== (user.fullName ?? '').trim() ||
    phoneNumber.trim() !== (user.phoneNumber ?? '').trim() ||
    bio.trim() !== (user.bio ?? '').trim() ||
    (profilePicture ?? null) !== (user.profilePicture ?? null);

  const pickImage = useCallback(async () => {
    setFormError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormError('Autorisez l’accès à vos photos pour choisir une image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setProfilePicture(result.assets[0].uri);
        setSaved(false);
      }
    } catch (error) {
      console.warn('Sélection d’image impossible', error);
      setFormError('Impossible d’ouvrir la galerie pour le moment.');
    }
  }, []);

  const handleSave = async () => {
    if (saving) return;
    setFormError(null);
    setSaved(false);

    const fieldErrors = validateProfile({ fullName, phoneNumber, bio });
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await updateProfile({ fullName, phoneNumber, bio, profilePicture });
      setSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors);
      } else {
        console.warn('Enregistrement du profil impossible', error);
        setFormError('Impossible d’enregistrer les modifications. Réessayez.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    const confirmed = await confirmSignOut();
    if (!confirmed) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      console.warn('Déconnexion impossible', error);
      setSigningOut(false);
    }
  };

  const memberSince = formatMemberSince(user.createdAt);

  return (
    <Screen contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}>
      <Text style={[styles.title, { color: theme.text }]}>Profil</Text>

      <View style={styles.identity}>
        <Avatar uri={profilePicture} name={fullName || user.fullName} size={80} />
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {user.fullName}
        </Text>
        <Text style={[styles.email, { color: theme.textSecondary }]} numberOfLines={1}>
          {user.email}
        </Text>
        {memberSince ? (
          <Text style={[styles.memberSince, { color: theme.textSecondary }]}>
            Membre depuis le {memberSince}
          </Text>
        ) : null}
        <View style={styles.photoActions}>
          <Button
            title="Changer la photo"
            variant="secondary"
            size="sm"
            icon="camera-outline"
            onPress={pickImage}
            fullWidth={false}
          />
          {profilePicture ? (
            <Button
              title="Retirer"
              variant="ghost"
              size="sm"
              onPress={() => {
                setProfilePicture(null);
                setSaved(false);
              }}
              fullWidth={false}
            />
          ) : null}
        </View>
      </View>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Informations personnelles</Text>
        <View style={styles.fields}>
          <InputField
            label="Nom complet"
            value={fullName}
            onChangeText={(value) => {
              setFullName(value);
              setSaved(false);
            }}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            icon="person-outline"
            error={errors.fullName}
          />
          <InputField
            label="Email"
            value={user.email}
            editable={false}
            icon="mail-outline"
            hint="L’email ne peut pas être modifié pour le moment."
          />
          <InputField
            label="Téléphone"
            value={phoneNumber}
            onChangeText={(value) => {
              setPhoneNumber(value);
              setSaved(false);
            }}
            placeholder="+212 6 12 34 56 78"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            icon="call-outline"
            maxLength={PHONE_MAX_LENGTH}
            error={errors.phoneNumber}
          />
          <InputField
            label="Bio"
            value={bio}
            onChangeText={(value) => {
              setBio(value);
              setSaved(false);
            }}
            placeholder="Quelques mots sur vous et vos voyages"
            multiline
            numberOfLines={3}
            maxLength={BIO_MAX_LENGTH}
            autoCapitalize="sentences"
            error={errors.bio}
            hint={`${bio.length}/${BIO_MAX_LENGTH}`}
          />
        </View>

        {formError ? (
          <Text style={[styles.formError, { color: theme.danger }]}>{formError}</Text>
        ) : null}
        {saved ? (
          <Text style={[styles.savedMessage, { color: theme.success }]}>
            Modifications enregistrées.
          </Text>
        ) : null}

        <Button
          title="Enregistrer les modifications"
          onPress={handleSave}
          loading={saving}
          disabled={saving || !isDirty}
          style={styles.saveButton}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Préférences</Text>
        <View style={styles.preferenceRow}>
          <View style={styles.preferenceText}>
            <Text style={[styles.preferenceLabel, { color: theme.text }]}>Thème sombre</Text>
            <Text style={[styles.preferenceHint, { color: theme.textSecondary }]}>
              Applique le thème sombre à toute l’application.
            </Text>
          </View>
          <Switch
            value={mode === 'dark'}
            onValueChange={(enabled) => setMode(enabled ? 'dark' : 'light')}
            trackColor={{ false: theme.chipBorder, true: theme.accent }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Activer le thème sombre"
          />
        </View>
      </Card>

      <Pressable
        onPress={handleSignOut}
        accessibilityRole="button"
        accessibilityLabel="Se déconnecter"
        disabled={signingOut}
        style={({ pressed }) => [
          styles.signOut,
          {
            backgroundColor: theme.dangerSoft,
            borderColor: theme.dangerSoft,
            opacity: signingOut ? 0.55 : pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text style={[styles.signOutText, { color: theme.danger }]}>
          {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 20,
  },
  identity: {
    alignItems: 'center',
    marginBottom: 24,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 12,
  },
  email: {
    fontSize: 14,
    marginTop: 2,
  },
  memberSince: {
    fontSize: 13,
    marginTop: 4,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  card: {
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 14,
  },
  fields: {
    gap: 14,
  },
  formError: {
    fontSize: 13,
    marginTop: 12,
  },
  savedMessage: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },
  saveButton: {
    marginTop: 16,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  preferenceText: {
    flex: 1,
  },
  preferenceLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  preferenceHint: {
    fontSize: 13,
    marginTop: 2,
  },
  signOut: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
