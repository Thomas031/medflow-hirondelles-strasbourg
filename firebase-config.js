// Configuration du site MedFlow pour UNE association.
// Pour une nouvelle asso : dupliquer le dossier, changer ASSO, et (idéalement) utiliser son propre projet Firebase.

export const ASSO = {
  id: "hirondelles-strasbourg",      // identifiant technique (doit correspondre au champ "asso" du document users/{uid})
  nom: "Hirondelles Strasbourg",
};

// À remplacer par la config de ton projet Firebase :
// Console Firebase > Paramètres du projet > Vos applications > Application Web > Configuration
export const firebaseConfig = {
  apiKey: "AIzaSyAqqoR2W4PFNgIpfmTp_31F4vgjnW7jZSY",
  authDomain: "medflow-hirondelles.firebaseapp.com",
  projectId: "medflow-hirondelles",
  storageBucket: "medflow-hirondelles.firebasestorage.app",
  messagingSenderId: "825222255360",
  appId: "1:825222255360:web:0771d1d1c0dadf5ded19e5",
};
