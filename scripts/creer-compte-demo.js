// Crée (ou réinitialise) le compte de DÉMO et le rattache à l'asso.
// À SUPPRIMER avant tout usage réel : voir README.
//
// Prérequis : npm i firebase-admin ; clé de service Firebase (Paramètres > Comptes de service)
// Usage : GOOGLE_APPLICATION_CREDENTIALS=./cle-service.json node scripts/creer-compte-demo.js
const admin = require("firebase-admin");
admin.initializeApp();

const EMAIL = "demo@medflow.fr";
const MDP = "Demo-MedFlow-2026!";
const ASSO = "hirondelles-strasbourg";

(async () => {
  let user;
  try { user = await admin.auth().getUserByEmail(EMAIL); await admin.auth().updateUser(user.uid, { password: MDP }); }
  catch { user = await admin.auth().createUser({ email: EMAIL, password: MDP, displayName: "Compte démo" }); }
  await admin.firestore().doc(`users/${user.uid}`).set({ asso: ASSO, role: "demo" });
  console.log("Compte démo prêt :", EMAIL, "/", MDP, "(uid", user.uid + ")");
})();

// Suppression plus tard :  node -e "..."  ou console Firebase > Authentication > supprimer + supprimer users/{uid}
