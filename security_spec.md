# Spécification de Sécurité — DAVID LUSÓFONO

## 1. Invariants de données
- Chaque profil `users/{userId}` est strictement privé (lisible/modifiable uniquement par son propriétaire `request.auth.uid == userId` ou par un administrateur vérifié).
- Aucun utilisateur ordinaire ne peut s'attribuer de droits administrateur (`admins/{uid}` en lecture restreinte au propriétaire/admin et écriture interdite depuis les comptes non-admin).
- L'administrateur initial est vérifié par adresse e-mail vérifiée (`request.auth.token.email == 'doedavid456@gmail.com' && request.auth.token.email_verified == true`) ou par présence dans `/admins/{uid}`.
- Les contenus pédagogiques (`courses`, `modules`, `lessons`, `exercises`) ne sont lisibles publiquement que lorsque `published == true` ; la création, modification, publication et suppression sont réservées aux administrateurs.
- Les enregistrements `progress/{progressId}` et `results/{resultId}` sont strictement rattachés à `userId == request.auth.uid` et horodatés via `request.time`.
- Les champs immuables (`createdAt`, `userId`, `uid`, `createdBy`) ne peuvent jamais être modifiés après création.
- Les identifiants de documents (`isValidId`) respectent `^[a-zA-Z0-9_\-]+$` et une taille maximale de 128 caractères.

## 2. Scénarios d'attaque couverts
1. Création d'un profil avec un champ parasite (`role: 'admin'`) -> rejeté par `hasOnly`.
2. Usurpation d'identité sur `progress` (`userId != request.auth.uid`) -> rejeté par `incoming().userId == request.auth.uid`.
3. Modification d'un cours par un apprenant standard -> rejeté par `isAdmin()`.
4. Lecture d'un brouillon (`published == false`) par un visiteur -> rejeté par `resource.data.published == true || isAdmin()`.
5. Spoofing d'e-mail administrateur non vérifié (`email_verified == false`) -> rejeté par `request.auth.token.email_verified == true`.
6. Lecture du profil (PII) d'un autre utilisateur -> rejeté par `isOwner(userId) || isAdmin()`.
7. Listing global de `/results` par un apprenant -> rejeté par `resource.data.userId == request.auth.uid || isAdmin()`.
8. Altération de `createdAt` lors d'une mise à jour -> rejeté par `incoming().createdAt == existing().createdAt`.
9. Horodatage client falsifié sur `updatedAt` -> rejeté par `incoming().updatedAt == request.time`.
10. Injection d'un ID surdimensionné (>128 chars) -> rejeté par `isValidId()`.
11. Injection d'un tableau `vocabulary` ou `options` hors limite -> rejeté par `.size() <= MAX`.
12. Score d'exercice hors intervalle (`scorePercent > 100`) -> rejeté par validation numérique `0..100`.
