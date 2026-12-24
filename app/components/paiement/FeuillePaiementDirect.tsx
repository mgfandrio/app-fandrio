import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Bouton, ChampSaisie, FeuilleModale, Texte } from '@/app/components/ui';
import { couleurs, formatAriary } from '@/app/theme/ocean';
import { reservationService } from '@/app/services/reservations/reservationService';
import { MESSAGE_TELEPHONE, saisirTelephone, telephoneValide } from '@/app/utils/telephone';

/**
 * Paiement direct (passerelle FANDRIO) :
 *  1. le client indique le numéro qui paie ;
 *  2. il reçoit la demande sur son téléphone et valide avec son code secret ;
 *  3. l'application suit le paiement jusqu'au résultat (reçu, refusé, temps dépassé).
 * L'argent arrive chez FANDRIO, qui envoie aussitôt sa part à la compagnie.
 */

/** Préfixes des numéros de chaque opérateur (Madagascar). */
const PREFIXES: { mot: string; prefixes: string[] }[] = [
    { mot: 'mvola', prefixes: ['034', '038'] },
    { mot: 'orange', prefixes: ['032', '037'] },
    { mot: 'airtel', prefixes: ['033'] },
];
const prefixesDe = (operateur: string) => PREFIXES.find((p) => operateur.toLowerCase().includes(p.mot))?.prefixes || [];

type Phase = 'saisie' | 'attente' | 'refuse';

export interface ResultatPaiementDirect {
    reference: string;
    montant: number;
    operateur: string;
}

interface Props {
    visible: boolean;
    onClose: () => void;
    resId: number;
    mode: { type_paie_id: number; nom_paie?: string; type_paie?: string };
    compagnie: string;
    montant: number;
    partPayee: 50 | 100;
    resteAuGuichet: number;
    /** Numéro proposé par défaut (celui du compte, s'il est du bon opérateur). */
    numeroParDefaut?: string;
    /** La demande est partie : les sièges sont gardés jusqu'à cette heure. */
    onAttente: (expireLe: string | null) => void;
    onReussi: (r: ResultatPaiementDirect) => void;
    /** Payé trop tard (sièges déjà libérés) : FANDRIO rembourse. */
    onARembourser: (message: string) => void;
}

export function FeuillePaiementDirect({ visible, onClose, resId, mode, compagnie, montant, partPayee, resteAuGuichet, numeroParDefaut, onAttente, onReussi, onARembourser }: Props) {
    const operateur = mode.nom_paie || mode.type_paie || 'Mobile money';
    const prefixes = prefixesDe(operateur);
    const [numero, setNumero] = useState('');
    const [erreur, setErreur] = useState<string | null>(null);
    const [phase, setPhase] = useState<Phase>('saisie');
    const [envoi, setEnvoi] = useState(false);
    const [refus, setRefus] = useState('');
    const [secondes, setSecondes] = useState(0);
    const [connexionInstable, setConnexionInstable] = useState(false);
    const suivi = useRef<ReturnType<typeof setInterval> | null>(null);
    const compte = useRef<ReturnType<typeof setInterval> | null>(null);

    // À l'ouverture : numéro du compte s'il correspond à l'opérateur choisi
    useEffect(() => {
        if (!visible || phase !== 'saisie') return;
        const n = saisirTelephone(numeroParDefaut || '');
        setNumero(prefixes.some((p) => n.startsWith(p)) ? n : '');
        setErreur(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, mode.type_paie_id]);

    const arreter = () => {
        if (suivi.current) clearInterval(suivi.current);
        if (compte.current) clearInterval(compte.current);
        suivi.current = null;
        compte.current = null;
    };
    useEffect(() => arreter, []);

    const verifierNumero = (n: string): string | null => {
        if (!telephoneValide(n)) return MESSAGE_TELEPHONE;
        if (prefixes.length && !prefixes.some((p) => n.startsWith(p))) return `Un numéro ${operateur} commence par ${prefixes.join(' ou ')}.`;
        return null;
    };

    /** Suit le paiement toutes les 3 secondes jusqu'au résultat. */
    const suivre = (reference: string, expireLe: string | null) => {
        arreter();
        const fin = expireLe ? new Date(expireLe).getTime() : Date.now() + 5 * 60_000;
        const tic = () => setSecondes(Math.max(0, Math.round((fin - Date.now()) / 1000)));
        tic();
        compte.current = setInterval(tic, 1000);
        let occupe = false;
        let echecs = 0;
        setConnexionInstable(false);
        suivi.current = setInterval(async () => {
            if (occupe) return;
            occupe = true;
            try {
                const r = await reservationService.etatPaiementMobile(reference);
                echecs = 0;
                setConnexionInstable(false);
                const d = r?.data || {};
                if (d.statut === 'reussie') {
                    arreter();
                    setPhase('saisie');
                    onReussi({ reference, montant: Number(d.montant) || montant, operateur });
                } else if (d.statut === 'echouee' || d.statut === 'expiree') {
                    arreter();
                    setRefus(d.statut === 'expiree'
                        ? 'Le paiement n’a pas été validé à temps (code secret non saisi). Aucun montant n’a été prélevé.'
                        : `Paiement refusé par ${operateur}. Vérifiez votre solde et votre code secret, puis réessayez ou utilisez un autre numéro.`);
                    setPhase('refuse');
                } else if (d.statut === 'a_rembourser') {
                    arreter();
                    setPhase('saisie');
                    onARembourser(d.message || '');
                }
            } catch {
                // Connexion instable : on réessaie au prochain tour, et on le dit après 3 échecs
                echecs += 1;
                if (echecs >= 3) setConnexionInstable(true);
            } finally {
                occupe = false;
            }
        }, 3000);
    };

    const envoyer = async () => {
        const n = saisirTelephone(numero);
        const e = verifierNumero(n);
        if (e) return setErreur(e);
        setErreur(null);
        setEnvoi(true);
        try {
            const r = await reservationService.payerMobile(resId, { type_paie_id: mode.type_paie_id, numero: n, part_payee: partPayee });
            const d = r?.data || {};
            if (!r?.statut || !d.reference) {
                setErreur(r?.message || 'La demande n’a pas pu être envoyée. Réessayez.');
            } else if (d.statut === 'echouee') {
                setRefus(`Paiement refusé par ${operateur}. Vérifiez votre solde et votre numéro, puis réessayez ou utilisez un autre numéro.`);
                setPhase('refuse');
            } else {
                setPhase('attente');
                onAttente(d.expire_le || null);
                suivre(d.reference, d.expire_le || null);
            }
        } catch (err: any) {
            setErreur(err?.response?.data?.message || err?.message || 'La demande n’a pas pu être envoyée. Vérifiez votre connexion.');
        } finally {
            setEnvoi(false);
        }
    };

    const fermer = () => {
        // Pendant la validation, on cache seulement la fenêtre : le suivi du paiement continue
        if (phase !== 'attente') setPhase('saisie');
        onClose();
    };

    const minutes = `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;

    const pied =
        phase === 'saisie' ? (
            <Bouton titre={`Payer ${formatAriary(montant)} Ar`} icone="phone-portrait-outline" onPress={envoyer} chargement={envoi} desactive={numero.length < 10} />
        ) : phase === 'refuse' ? (
            <View style={{ gap: 6 }}>
                <Bouton titre="Réessayer" icone="refresh" onPress={() => { setPhase('saisie'); setRefus(''); }} />
                <Bouton titre="Choisir un autre moyen" variante="lien" compact onPress={fermer} />
            </View>
        ) : undefined;

    return (
        <FeuilleModale visible={visible} onClose={fermer} titre={`Payer par ${operateur}`} sousTitre={`Paiement sécurisé par FANDRIO pour ${compagnie}`} pied={pied}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
                <View style={{ alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: couleurs.ocean50 }}>
                    <Texte variante="etiquette" couleur={couleurs.ocean800}>Montant à payer</Texte>
                    <Texte variante="montant" taille={30} couleur={couleurs.ocean950}>{formatAriary(montant)} Ar</Texte>
                    {partPayee === 50 && (
                        <Texte graisse="gras" taille={12.5} couleur={couleurs.encreDouce} centre>
                            La moitié. Le reste ({formatAriary(resteAuGuichet)} Ar) se paie au guichet le jour du voyage.
                        </Texte>
                    )}
                </View>

                {phase === 'saisie' && (
                    <>
                        <ChampSaisie
                            libelle={`Votre numéro ${operateur}`}
                            icone="phone-portrait-outline"
                            placeholder={`${prefixes[0] || '03'}X XX XXX XX`}
                            keyboardType="phone-pad"
                            value={numero}
                            onChangeText={(t) => { setNumero(saisirTelephone(t)); if (erreur) setErreur(null); }}
                            maxLength={10}
                            erreur={erreur || undefined}
                            aide="Le numéro qui paie. Gardez ce téléphone près de vous."
                        />
                        <Etape icone="notifications-outline" texte={`Vous recevez une demande de paiement ${operateur} sur ce téléphone.`} />
                        <Etape icone="keypad-outline" texte="Validez-la avec votre code secret." />
                        <Etape icone="ticket-outline" texte="Votre billet est prêt aussitôt, sans référence à recopier." />
                        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: couleurs.dangerFond }}>
                            <Ionicons name="alert-circle-outline" size={18} color={couleurs.danger} style={{ marginTop: 1 }} />
                            <Texte graisse="gras" taille={13} couleur={couleurs.danger} style={{ flex: 1, lineHeight: 19 }}>
                                Pas de remboursement si vous annulez.
                            </Texte>
                        </View>
                    </>
                )}

                {phase === 'attente' && (
                    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 10 }} accessibilityLiveRegion="polite">
                        <ActivityIndicator size="large" color={couleurs.ocean800} />
                        <Texte variante="titre" taille={19} centre>Validez sur votre téléphone</Texte>
                        <Texte graisse="moyen" taille={14} couleur={couleurs.encreDouce} centre style={{ lineHeight: 20, maxWidth: 300 }}>
                            Une demande de {formatAriary(montant)} Ar a été envoyée au {numero}. Tapez votre code secret {operateur} pour payer.
                        </Texte>
                        {connexionInstable && (
                            <Texte graisse="gras" taille={13} couleur={couleurs.danger} centre style={{ maxWidth: 300 }}>
                                Connexion instable : nous vérifions toujours votre paiement. Ne payez pas une deuxième fois.
                            </Texte>
                        )}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: couleurs.alerteFond }}>
                            <Ionicons name="hourglass-outline" size={16} color={couleurs.alerte} />
                            <Texte graisse="gras" taille={13} couleur={couleurs.alerte}>Temps restant {minutes}</Texte>
                        </View>
                        <Texte variante="legende" centre style={{ maxWidth: 300 }}>
                            Rien reçu ? Vérifiez que le téléphone a du réseau. Vous serez prévenu dès que le paiement est reçu, même si vous fermez l’application.
                        </Texte>
                    </View>
                )}

                {phase === 'refuse' && (
                    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 10 }} accessibilityLiveRegion="polite">
                        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: couleurs.dangerFond, alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="close" size={34} color={couleurs.danger} />
                        </View>
                        <Texte variante="titre" taille={19} centre>Paiement non effectué</Texte>
                        <Texte graisse="moyen" taille={14} couleur={couleurs.encreDouce} centre style={{ lineHeight: 20, maxWidth: 300 }}>
                            {refus} Aucun argent n’a été pris. Vous pouvez réessayer tant que vos sièges sont gardés.
                        </Texte>
                    </View>
                )}

            </ScrollView>
        </FeuilleModale>
    );
}

function Etape({ icone, texte }: { icone: keyof typeof Ionicons.glyphMap; texte: string }) {
    return (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: couleurs.ocean50, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icone} size={17} color={couleurs.ocean800} />
            </View>
            <Texte graisse="moyen" taille={13.5} couleur={couleurs.encre} style={{ flex: 1, lineHeight: 19 }}>{texte}</Texte>
        </View>
    );
}
