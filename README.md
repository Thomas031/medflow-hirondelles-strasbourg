# MedFlow – Site de bilans : Hirondelles Strasbourg

## Mise en place (≈ 15 min)

1. **Créer le projet Firebase** (console.firebase.google.com). Idéalement un projet par association (cloisonnement total des données).
2. **Activer** : *Authentication* → méthode « Email/Mot de passe » ; *Firestore Database* (région `eur3` ou `europe-west`).
3. **Application Web** : Paramètres du projet → « Ajouter une application » → copier la config dans `firebase-config.js`.
4. **Déployer** (une fois `npm i -g firebase-tools` fait) :
   ```
   firebase login
   firebase init   # choisir le projet, garder les fichiers existants
   firebase deploy --only hosting,firestore
   ```
5. **Créer les comptes** : Authentication → Utilisateurs → Ajouter. Pour chaque compte, créer dans Firestore le document
   `users/{UID du compte}` avec le champ `asso` = `hirondelles-strasbourg` (string).
   Sans ce document, la personne ne peut rien lire ni écrire.
6. Désactiver l'inscription libre : il n'y a pas de page d'inscription, et seuls les comptes ayant un document `users/{uid}` ont accès.

## Utilisation (secouristes)
- Le bilan se remplit comme une fiche papier : puces à toucher, compteurs + / −, bouton « Maintenant » pour les heures, schéma du corps à toucher pour les lésions, score de Glasgow calculé automatiquement.
- Un brouillon est enregistré en continu sur l'appareil : on peut fermer la page et reprendre.
- Hors ligne, le bilan est gardé sur l'appareil et envoyé tout seul au retour du réseau (la page doit avoir été ouverte au moins une fois en ligne).
- Les valeurs hors repères adultes (pouls, FR, SpO₂, tension, température, glycémie) passent en orange. C'est un repère visuel, pas un diagnostic.
- La fiche d'un bilan enregistré se consulte et s'imprime en PDF depuis « Bilans enregistrés ».

## Nouvelle association
Dupliquer le dossier, modifier `ASSO` (id + nom) et la config Firebase, redéployer.

## Données de santé : à valider avant usage réel
Les bilans sont des données de santé (RGPD art. 9). Avant de saisir de vrais patients :
- hébergement conforme (HDS en France) : Firebase/Google Cloud n'est pas certifié HDS à ce jour, à vérifier avec l'asso / un DPO ;
- registre de traitement, information des personnes, durée de conservation ;
- les règles Firestore fournies interdisent modification/suppression : prévoir un processus d'administration.

## Compte de démo (temporaire)
- Email : `demo@medflow.fr` — Mot de passe : `Demo-MedFlow-2026!`
- Création : `GOOGLE_APPLICATION_CREDENTIALS=./cle-service.json node scripts/creer-compte-demo.js`
- **À supprimer avant usage réel** : Authentication → supprimer l'utilisateur, puis supprimer le document `users/{uid}`, puis supprimer `scripts/creer-compte-demo.js` et cette section. Ne jamais publier ce dépôt tant que le compte existe.
