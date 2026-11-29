export interface Voiture {
  voit_id: number;
  voit_matricule: string;
  voit_marque: string;
  voit_modele: string;
  voit_places: number;
  voit_statut: number;
  comp_id: number;
  chauff_id: number;
  /** 1 à la compagnie, 2 à un particulier. */
  voit_proprietaire?: number;
  /** Voiture de particulier — part de la compagnie : 1 pourcentage par place vendue, 2 montant fixe par voyage. */
  voit_mode_part?: 1 | 2;
  /** Mode 1 : pourcentage pris sur chaque place vendue. */
  voit_taux_compagnie?: number | null;
  /** Mode 2 : montant fixe (Ar) pris à chaque voyage. */
  voit_montant_compagnie?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateVoitureDTO {
  voit_matricule: string;
  voit_marque: string;
  voit_modele: string;
  voit_places: number;
  voit_statut: number;
  comp_id: number;
  chauff_id: number;
  /** 1 à la compagnie, 2 à un particulier. */
  voit_proprietaire?: number;
  /** Voiture de particulier — part de la compagnie : 1 pourcentage par place vendue, 2 montant fixe par voyage. */
  voit_mode_part?: 1 | 2;
  /** Mode 1 : pourcentage pris sur chaque place vendue. */
  voit_taux_compagnie?: number | null;
  /** Mode 2 : montant fixe (Ar) pris à chaque voyage. */
  voit_montant_compagnie?: number | null;
}

export interface UpdateVoitureDTO {
  voit_matricule?: string;
  voit_marque?: string;
  voit_modele?: string;
  voit_places?: number;
  voit_statut?: number;
  comp_id?: number;
  chauff_id?: number;
  /** 1 à la compagnie, 2 à un particulier. */
  voit_proprietaire?: number;
  /** Voiture de particulier — part de la compagnie : 1 pourcentage par place vendue, 2 montant fixe par voyage. */
  voit_mode_part?: 1 | 2;
  /** Mode 1 : pourcentage pris sur chaque place vendue. */
  voit_taux_compagnie?: number | null;
  /** Mode 2 : montant fixe (Ar) pris à chaque voyage. */
  voit_montant_compagnie?: number | null;
}
