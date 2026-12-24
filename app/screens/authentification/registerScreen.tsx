import config from '@/app/config/env';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConfirmDialog } from '../../components/common/ConfirmDialog';
import { Bouton, BoutonIcone, CaseACocher, ChampSaisie, Etapes, Texte } from '../../components/ui';
import { couleurs } from '../../theme/ocean';

import { telephoneValide, MESSAGE_TELEPHONE } from '../../utils/telephone';
import { ageDepuis, dateVersIso, emailValide, isoVersDate, isoVersFr, MESSAGE_EMAIL, nomValide } from '../../utils/saisie';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as WebBrowser from 'expo-web-browser';

/** Ouvre une page légale du site FANDRIO dans l'application (navigateur intégré). */
function ouvrirPageLegale(page: 'conditions' | 'confidentialite') {
  WebBrowser.openBrowserAsync(`${config.SITE_URL}/${page}`, {
    toolbarColor: couleurs.ocean950,
    controlsColor: couleurs.surface,
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => {});
}
const ETAPES = ['Identité', 'Sécurité', 'Vérification'];

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showDialog, DialogComponent } = useConfirmDialog();
  const [currentTab, setCurrentTab] = useState(0);
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [telephone, setTelephone] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmMotDePasse, setConfirmMotDePasse] = useState('');
  const [acceptConditions, setAcceptConditions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [choixDate, setChoixDate] = useState(false);
  const naissance = isoVersDate(dateNaissance);
  const age = naissance ? ageDepuis(naissance) : null;
  const aujourdHui = new Date();
  const dateMin = new Date(aujourdHui.getFullYear() - 120, 0, 1);

  // États pour les erreurs
  const [errors, setErrors] = useState({
    nom: '',
    prenom: '',
    email: '',
    telephone: '',
    dateNaissance: '',
    motDePasse: '',
    confirmMotDePasse: '',
  });

  const clearFieldError = (field: string) => {
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validateStep = (step: number) => {
    const isEmpty = (s?: string) => !s || s.trim() === '';
    const newErrors = { ...errors };
    let isValid = true;

    if (step === 0) {
      // Validation Nom
      if (isEmpty(nom)) {
        newErrors.nom = 'Écrivez votre nom de famille.';
        isValid = false;
      } else if (!nomValide(nom)) {
        newErrors.nom = 'Le nom doit contenir au moins 2 lettres.';
        isValid = false;
      } else {
        newErrors.nom = '';
      }

      // Validation Prénom
      if (isEmpty(prenom)) {
        newErrors.prenom = 'Écrivez votre prénom.';
        isValid = false;
      } else if (!nomValide(prenom)) {
        newErrors.prenom = 'Le prénom doit contenir au moins 2 lettres.';
        isValid = false;
      } else {
        newErrors.prenom = '';
      }

      // Validation Email
      if (isEmpty(email)) {
        newErrors.email = 'Écrivez votre adresse e-mail.';
        isValid = false;
      } else {
        if (!emailValide(email)) {
          newErrors.email = MESSAGE_EMAIL;
          isValid = false;
        } else {
          newErrors.email = '';
        }
      }

      // Validation Téléphone
      if (isEmpty(telephone)) {
        newErrors.telephone = 'Écrivez votre numéro de téléphone (10 chiffres, ex. 034 12 345 67).';
        isValid = false;
      } else if (!telephoneValide(telephone)) {
        newErrors.telephone = MESSAGE_TELEPHONE;
        isValid = false;
      } else {
        newErrors.telephone = '';
      }

    } else if (step === 1) {
      // Validation Date de naissance
      if (isEmpty(dateNaissance)) {
        newErrors.dateNaissance = 'Touchez le champ pour choisir votre date de naissance.';
        isValid = false;
      } else {
        if (!naissance || naissance > aujourdHui || naissance < dateMin) {
          newErrors.dateNaissance = 'Cette date de naissance n\'est pas possible. Choisissez-la à nouveau.';
          isValid = false;
        } else {
          newErrors.dateNaissance = '';
        }
      }

      // Validation Mot de passe
      if (isEmpty(motDePasse)) {
        newErrors.motDePasse = 'Choisissez un mot de passe.';
        isValid = false;
      } else if (motDePasse.length < 6) {
        newErrors.motDePasse = 'Le mot de passe est trop court : au moins 6 caractères.';
        isValid = false;
      } else {
        newErrors.motDePasse = '';
      }

      // Validation Confirmation mot de passe
      if (isEmpty(confirmMotDePasse)) {
        newErrors.confirmMotDePasse = 'Retapez le même mot de passe pour le confirmer.';
        isValid = false;
      } else if (motDePasse !== confirmMotDePasse) {
        newErrors.confirmMotDePasse = 'Les deux mots de passe sont différents. Retapez-le à l\'identique.';
        isValid = false;
      } else {
        newErrors.confirmMotDePasse = '';
      }
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleNext = () => {
    if (validateStep(currentTab)) {
      setCurrentTab(currentTab + 1);
    }
  };

  const handleRegister = async () => {
    if (!acceptConditions) {
      showDialog({
        title: 'Conditions d\'utilisation',
        message: 'Cochez la case pour accepter les conditions d\'utilisation avant de créer votre compte.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {},
        onCancel: () => {}
      });
      return;
    }

    setLoading(true);
    try {
      await axios.post(
        `${config.API_URL}/api/inscription`,
        {
          nom: nom.trim(),
          prenom: prenom.trim(),
          email: email.trim(),
          telephone: telephone.trim(),
          motDePasse,
          dateNaissance: dateNaissance.trim(),
        },
        {
          timeout: 20000,
          headers: {
            // Clé lue depuis la configuration (elle était écrite en dur ici)
            'X-API-KEY': config.X_API_KEY,
          },
        }
      );

      showDialog({
        title: 'Compte créé',
        message: 'Votre compte est prêt. Connectez-vous avec votre e-mail (ou numéro) et votre mot de passe.',
        type: 'success',
        confirmText: 'OK',
        onConfirm: () => router.push('/screens/authentification/loginScreen'),
        onCancel: () => router.push('/screens/authentification/loginScreen')
      });

    } catch (error) {
      if (axios.isAxiosError(error)) {
        const resp = error.response;
        if (resp?.status === 422 && resp.data?.erreurs) {
          const errs = resp.data.erreurs;
          const newErrors = { ...errors };

          // Mapper les erreurs du serveur aux champs
          for (const key of Object.keys(errs)) {
            const arr = errs[key];
            const errorMsg = Array.isArray(arr) ? arr[0] : arr;

            if (key === 'nom') newErrors.nom = errorMsg;
            else if (key === 'prenom') newErrors.prenom = errorMsg;
            else if (key === 'email') newErrors.email = errorMsg;
            else if (key === 'telephone') newErrors.telephone = errorMsg;
            else if (key === 'dateNaissance') newErrors.dateNaissance = errorMsg;
            else if (key === 'motDePasse') newErrors.motDePasse = errorMsg;
          }

          setErrors(newErrors);
          // Retourner à l'étape qui contient la première erreur
          const erreurEtape1 = newErrors.dateNaissance || newErrors.motDePasse;
          const erreurEtape0 = newErrors.nom || newErrors.prenom || newErrors.email || newErrors.telephone;
          setCurrentTab(erreurEtape0 || !erreurEtape1 ? 0 : 1);
        } else {
          const doublon = /existe déjà/i.test(resp?.data?.message ?? '');
          showDialog({
            title: doublon ? 'Compte déjà existant' : !resp ? 'Pas de connexion' : 'Inscription impossible',
            message: doublon
              ? 'Cet e-mail ou ce numéro de téléphone a déjà un compte FANDRIO. Connectez-vous, ou utilisez un autre e-mail et un autre numéro.'
              : !resp
                ? 'Pas de connexion internet. Vérifiez vos données mobiles ou le Wi-Fi, puis réessayez.'
                : resp.status >= 500
                  ? 'Le serveur a rencontré un problème. Réessayez dans un instant.'
                  : resp.data?.message || 'Votre compte n\'a pas pu être créé. Réessayez dans un instant.',
            type: 'danger',
            confirmText: 'OK',
            onConfirm: () => {},
            onCancel: () => {}
          });
        }
      } else {
        showDialog({
          title: 'Inscription impossible',
          message: 'Votre compte n\'a pas pu être créé. Réessayez dans un instant.',
          type: 'danger',
          confirmText: 'OK',
          onConfirm: () => {},
          onCancel: () => {}
        });
      }
      console.error('Register error:', error);
    } finally {
      setLoading(false);
    }
  };

  const titres = [
    { titre: 'Créer un compte', sousTitre: 'Ces informations figureront sur vos billets.' },
    { titre: 'Sécurisez votre compte', sousTitre: 'Date de naissance et mot de passe.' },
    { titre: 'Vérifiez vos informations', sousTitre: 'Vous pourrez les modifier ensuite dans votre compte.' },
  ][currentTab];

  const recap: { icone: keyof typeof Ionicons.glyphMap; libelle: string; valeur: string }[] = [
    { icone: 'person-outline', libelle: 'Nom complet', valeur: `${prenom} ${nom}`.trim() },
    { icone: 'mail-outline', libelle: 'Email', valeur: email },
    { icone: 'call-outline', libelle: 'Téléphone', valeur: telephone },
    { icone: 'calendar-outline', libelle: 'Date de naissance', valeur: naissance ? `${isoVersFr(dateNaissance)} · ${age} ans` : '' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.surface }}>
      <DialogComponent />
      <StatusBar barStyle="dark-content" backgroundColor={couleurs.surface} />

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, gap: 22 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Retour + progression */}
          <View style={{ gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <BoutonIcone
                icone="chevron-back"
                libelle={currentTab === 0 ? 'Retour à la connexion' : 'Étape précédente'}
                onPress={() => (currentTab === 0 ? router.back() : setCurrentTab(currentTab - 1))}
              />
              <Texte graisse="gras" taille={13} couleur={couleurs.gris} style={{ marginLeft: 'auto' }}>
                {currentTab + 1}/{ETAPES.length}
              </Texte>
            </View>
            <Etapes etapes={ETAPES} courante={currentTab} />
          </View>

          <View style={{ gap: 6 }}>
            <Texte variante="titre">{titres.titre}</Texte>
            <Texte graisse="moyen" taille={14} couleur={couleurs.gris}>{titres.sousTitre}</Texte>
          </View>

          {/* Étape 1 : identité */}
          {currentTab === 0 && (
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <ChampSaisie
                    libelle="Prénom"
                    placeholder="Votre prénom"
                    value={prenom}
                    onChangeText={(text) => { setPrenom(text); clearFieldError('prenom'); }}
                    filtre="nom"
                    maxLength={60}
                    autoComplete="given-name"
                    erreur={errors.prenom}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ChampSaisie
                    libelle="Nom"
                    placeholder="Votre nom"
                    value={nom}
                    onChangeText={(text) => { setNom(text); clearFieldError('nom'); }}
                    filtre="nom"
                    maxLength={60}
                    autoComplete="family-name"
                    erreur={errors.nom}
                  />
                </View>
              </View>
              <ChampSaisie
                libelle="Email"
                icone="mail-outline"
                placeholder="exemple@email.com"
                value={email}
                onChangeText={(text) => { setEmail(text); clearFieldError('email'); }}
                filtre="email"
                autoComplete="email"
                erreur={errors.email}
                aide="Vous recevrez vos factures à cette adresse."
              />
              <ChampSaisie
                libelle="Téléphone"
                icone="call-outline"
                placeholder="03X XX XXX XX"
                value={telephone}
                onChangeText={(text) => { setTelephone(text); clearFieldError('telephone'); }}
                filtre="telephone"
                keyboardType="number-pad"
                autoComplete="tel"
                erreur={errors.telephone}
                aide="Pour la confirmation de paiement mobile money."
              />
            </View>
          )}

          {/* Étape 2 : sécurité */}
          {currentTab === 1 && (
            <View style={{ gap: 14 }}>
              <Pressable
                onPress={() => setChoixDate(true)}
                accessibilityRole="button"
                accessibilityLabel="Choisir la date de naissance"
              >
                <View pointerEvents="none">
                  <ChampSaisie
                    libelle="Date de naissance"
                    icone="calendar-outline"
                    placeholder="Touchez pour choisir"
                    value={isoVersFr(dateNaissance)}
                    editable={false}
                    erreur={errors.dateNaissance}
                    aide={age !== null ? `Vous avez ${age} ans.` : 'Choisissez le jour, le mois et l\'année.'}
                  />
                </View>
              </Pressable>
              {choixDate && (
                <DateTimePicker
                  value={naissance ?? new Date(aujourdHui.getFullYear() - 25, 0, 1)}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  maximumDate={aujourdHui}
                  minimumDate={dateMin}
                  locale="fr-FR"
                  onChange={(event, date) => {
                    if (Platform.OS !== 'ios') setChoixDate(false);
                    if (event.type === 'set' && date) {
                      setDateNaissance(dateVersIso(date));
                      clearFieldError('dateNaissance');
                    }
                    if (event.type === 'dismissed') setChoixDate(false);
                  }}
                />
              )}
              {choixDate && Platform.OS === 'ios' && (
                <Bouton titre="Valider la date" onPress={() => { if (!dateNaissance) setDateNaissance(dateVersIso(naissance ?? new Date(aujourdHui.getFullYear() - 25, 0, 1))); setChoixDate(false); clearFieldError('dateNaissance'); }} />
              )}
              <ChampSaisie
                libelle="Mot de passe"
                icone="lock-closed-outline"
                placeholder="Minimum 6 caractères"
                value={motDePasse}
                onChangeText={(text) => { setMotDePasse(text); clearFieldError('motDePasse'); }}
                motDePasse
                autoComplete="new-password"
                erreur={errors.motDePasse}
              />
              <ChampSaisie
                libelle="Confirmer le mot de passe"
                icone="lock-closed-outline"
                placeholder="Retapez votre mot de passe"
                value={confirmMotDePasse}
                onChangeText={(text) => { setConfirmMotDePasse(text); clearFieldError('confirmMotDePasse'); }}
                motDePasse
                autoComplete="new-password"
                erreur={errors.confirmMotDePasse}
              />
            </View>
          )}

          {/* Étape 3 : vérification */}
          {currentTab === 2 && (
            <View style={{ gap: 14 }}>
              <View style={{ backgroundColor: couleurs.fond, borderRadius: 16, padding: 14, gap: 14 }}>
                {recap.map((ligne) => (
                  <View key={ligne.libelle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={ligne.icone} size={19} color={couleurs.ocean800} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Texte variante="legende">{ligne.libelle}</Texte>
                      <Texte graisse="gras" taille={15} numberOfLines={1}>{ligne.valeur || '—'}</Texte>
                    </View>
                  </View>
                ))}
              </View>
              <CaseACocher
                coche={acceptConditions}
                onChange={setAcceptConditions}
                desactive={loading}
                libelle={
                  <Texte graisse="moyen" taille={13.5} couleur={couleurs.encreDouce} style={{ flexShrink: 1 }}>
                    J'accepte les{' '}
                    <Texte graisse="tresGras" taille={13.5} couleur={couleurs.ocean800} style={{ textDecorationLine: 'underline' }} onPress={() => ouvrirPageLegale('conditions')} accessibilityRole="link">
                      conditions d'utilisation
                    </Texte>
                    {' '}et la{' '}
                    <Texte graisse="tresGras" taille={13.5} couleur={couleurs.ocean800} style={{ textDecorationLine: 'underline' }} onPress={() => ouvrirPageLegale('confidentialite')} accessibilityRole="link">
                      politique de confidentialité
                    </Texte>
                    {' '}de FANDRIO.
                  </Texte>
                }
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => ouvrirPageLegale('conditions')}
                  accessibilityRole="link"
                  style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 1.5, borderColor: couleurs.ocean100, backgroundColor: couleurs.surface }}
                >
                  <Ionicons name="document-text-outline" size={17} color={couleurs.ocean800} />
                  <Texte graisse="gras" taille={13} couleur={couleurs.ocean800}>Lire les conditions</Texte>
                </Pressable>
                <Pressable
                  onPress={() => ouvrirPageLegale('confidentialite')}
                  accessibilityRole="link"
                  style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 1.5, borderColor: couleurs.ocean100, backgroundColor: couleurs.surface }}
                >
                  <Ionicons name="shield-checkmark-outline" size={17} color={couleurs.ocean800} />
                  <Texte graisse="gras" taille={13} couleur={couleurs.ocean800}>Lire la confidentialité</Texte>
                </Pressable>
              </View>
            </View>
          )}

          <View style={{ flex: 1, minHeight: 8 }} />

          {/* Actions */}
          <View style={{ gap: 14 }}>
            {currentTab < 2 ? (
              <Bouton titre="Continuer" onPress={handleNext} />
            ) : (
              <>
                {/* Grisé tant que les conditions ne sont pas acceptées */}
                <Bouton titre="Créer mon compte" onPress={handleRegister} chargement={loading} desactive={!acceptConditions} />
                {!acceptConditions && (
                  <Texte graisse="moyen" taille={12.5} couleur={couleurs.gris} centre>
                    Cochez la case ci-dessus pour créer votre compte.
                  </Texte>
                )}
              </>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
              <Texte graisse="moyen" taille={14} couleur={couleurs.gris}>Déjà inscrit ? </Texte>
              <Pressable
                onPress={() => router.push('/screens/authentification/loginScreen')}
                accessibilityRole="link"
                hitSlop={8}
              >
                <Texte graisse="tresGras" taille={14} couleur={couleurs.ocean800}>Se connecter</Texte>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
