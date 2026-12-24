import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { UtilisateurMoi } from '@/app/services/auth/authService';
import { profilService } from '@/app/services/profil/profilService';
import { Bouton, ChampSaisie, FeuilleModale } from '@/app/components/ui';

import { MESSAGE_TELEPHONE, telephoneValide } from '../../utils/telephone';
import { emailValide, MESSAGE_EMAIL, nomValide } from '../../utils/saisie';
/** Affiche un message (succès ou erreur) via le ConfirmDialog de l'écran parent. */
export type AfficherMessage = (titre: string, message: string, type?: 'success' | 'danger' | 'warning') => void;

interface FeuilleInfosProps {
  visible: boolean;
  onClose: () => void;
  utilisateur: Pick<UtilisateurMoi, 'nom' | 'prenom' | 'email' | 'telephone'> | null;
  /** Appelé avec l'utilisateur renvoyé par l'API après enregistrement. */
  onEnregistre: (utilisateur: UtilisateurMoi) => void;
  message: AfficherMessage;
}

/** Feuille « Informations personnelles » : nom, prénom, email, téléphone. */
export function FeuilleInfosPerso({ visible, onClose, utilisateur, onEnregistre, message }: FeuilleInfosProps) {
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [chargement, setChargement] = useState(false);

  // Repart des valeurs actuelles à chaque ouverture
  useEffect(() => {
    if (visible && utilisateur) {
      setNom(utilisateur.nom || '');
      setPrenom(utilisateur.prenom || '');
      setEmail(utilisateur.email || '');
      setTelephone(utilisateur.telephone || '');
    }
  }, [visible, utilisateur]);

  const enregistrer = async () => {
    if (!utilisateur) return;
    if (!nomValide(prenom)) return message('Prénom trop court', 'Le prénom doit contenir au moins 2 lettres.', 'warning');
    if (!nomValide(nom)) return message('Nom trop court', 'Le nom doit contenir au moins 2 lettres.', 'warning');
    if (!emailValide(email)) return message('Adresse e-mail incorrecte', MESSAGE_EMAIL, 'warning');
    if (!telephoneValide(telephone)) return message('Numéro de téléphone incorrect', MESSAGE_TELEPHONE, 'warning');
    const data: Record<string, string> = {};
    if (nom !== utilisateur.nom) data.nom = nom.trim();
    if (prenom !== utilisateur.prenom) data.prenom = prenom.trim();
    if (email !== utilisateur.email) data.email = email.trim();
    if (telephone !== utilisateur.telephone) data.telephone = telephone;
    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }
    try {
      setChargement(true);
      const response = await profilService.updateProfil(data);
      if (response.statut && response.utilisateur) {
        onEnregistre(response.utilisateur);
        onClose();
        message('Informations enregistrées', 'Vos informations ont été mises à jour.', 'success');
      } else {
        message('Modification impossible', response.message || 'Vos informations n\'ont pas été enregistrées. Réessayez dans un instant.');
      }
    } catch (e: any) {
      const msg = e?.erreurs && Object.keys(e.erreurs).length > 0
        ? Object.values(e.erreurs).flat().join('\n')
        : (e?.message || 'Vos informations n\'ont pas été enregistrées. Vérifiez votre connexion et réessayez.');
      message('Modification impossible', msg);
    } finally {
      setChargement(false);
    }
  };

  return (
    <FeuilleModale visible={visible} onClose={onClose} titre="Informations personnelles" pied={<Bouton titre="Enregistrer" onPress={enregistrer} chargement={chargement} />}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8, gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <ChampSaisie libelle="Prénom" value={prenom} onChangeText={setPrenom} filtre="nom" maxLength={60} autoComplete="given-name" />
          </View>
          <View style={{ flex: 1 }}>
            <ChampSaisie libelle="Nom" value={nom} onChangeText={setNom} filtre="nom" maxLength={60} autoComplete="family-name" />
          </View>
        </View>
        <ChampSaisie libelle="Email" icone="mail-outline" value={email} onChangeText={setEmail} filtre="email" autoComplete="email" />
        <ChampSaisie libelle="Téléphone" icone="call-outline" value={telephone} onChangeText={setTelephone} filtre="telephone" keyboardType="number-pad" autoComplete="tel" />
      </ScrollView>
    </FeuilleModale>
  );
}

interface FeuilleMdpProps {
  visible: boolean;
  onClose: () => void;
  message: AfficherMessage;
}

/** Feuille « Changer le mot de passe » avec vérification pendant la saisie. */
export function FeuilleMotDePasse({ visible, onClose, message }: FeuilleMdpProps) {
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    if (visible) {
      setAncien('');
      setNouveau('');
      setConfirmation('');
    }
  }, [visible]);

  const erreurNouveau = nouveau.length > 0 && nouveau.length < 6 ? 'Au moins 6 caractères.' : undefined;
  const erreurConfirm = confirmation.length > 0 && nouveau !== confirmation ? 'Les deux mots de passe ne correspondent pas.' : undefined;
  const incomplet = !ancien || !nouveau || !confirmation || !!erreurNouveau || !!erreurConfirm;

  const changer = async () => {
    if (incomplet) return;
    try {
      setChargement(true);
      const response = await profilService.changerMotDePasse({
        ancien_mot_de_passe: ancien,
        nouveau_mot_de_passe: nouveau,
        nouveau_mot_de_passe_confirmation: confirmation,
      });
      if (response.statut) {
        onClose();
        message('Mot de passe modifié', 'Utilisez-le lors de votre prochaine connexion.', 'success');
      } else {
        message('Mot de passe non modifié', response.message || 'Vérifiez votre mot de passe actuel, puis réessayez.');
      }
    } catch (e: any) {
      message('Mot de passe non modifié', e?.message || 'Le mot de passe n\'a pas été changé. Vérifiez votre connexion et réessayez.');
    } finally {
      setChargement(false);
    }
  };

  return (
    <FeuilleModale
      visible={visible}
      onClose={onClose}
      titre="Changer le mot de passe"
      pied={<Bouton titre="Changer le mot de passe" onPress={changer} chargement={chargement} desactive={incomplet} />}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8, gap: 14 }}>
        <ChampSaisie libelle="Mot de passe actuel" icone="lock-closed-outline" value={ancien} onChangeText={setAncien} motDePasse autoCapitalize="none" autoComplete="password" />
        <ChampSaisie libelle="Nouveau mot de passe" icone="lock-closed-outline" value={nouveau} onChangeText={setNouveau} motDePasse autoCapitalize="none" autoComplete="new-password" erreur={erreurNouveau} aide="Au moins 6 caractères." />
        <ChampSaisie libelle="Confirmer le nouveau mot de passe" icone="lock-closed-outline" value={confirmation} onChangeText={setConfirmation} motDePasse autoCapitalize="none" autoComplete="new-password" erreur={erreurConfirm} />
      </ScrollView>
    </FeuilleModale>
  );
}
