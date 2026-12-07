// Configuration du site MedFlow pour UNE association.
// Pour une nouvelle asso : dupliquer le dossier, changer ASSO, et (idéalement) utiliser son propre projet Firebase.

export const ASSO = {
  id: "hirondelles-strasbourg",      // identifiant technique (doit correspondre au champ "asso" du document users/{uid})
  nom: "Hirondelles Strasbourg",
};

// À remplacer par la config de ton projet Firebase :
// Console Firebase > Paramètres du projet > Vos applications > Application Web > Configuration
export const firebaseConfig = {
  apiKey: "REMPLACE_MOI",
  authDomain: "REMPLACE_MOI.firebaseapp.com",
  projectId: "REMPLACE_MOI",
  storageBucket: "REMPLACE_MOI.appspot.com",
  messagingSenderId: "REMPLACE_MOI",
  appId: "REMPLACE_MOI",
};
