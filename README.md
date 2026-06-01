
# Mini-Projet BidNow

BidNow est une plateforme d'encheres en temps reel developpee pour le module R401 Programmation Web Avancee. 
Ce projet integre un backend Node.js / Express adosse a MongoDB via son driver natif (sans ODM Mongoose), et exploite les WebSockets (Socket.IO) pour la diffusion en direct des encheres. Le frontend consomme l'API REST et le flux en temps reel via Vue.js.

## Choix de la strategie d'authentification
J'ai opte pour l'**Option A — JWT (stateless)**. 
- Les mots de passe sont haches via bcryptjs.
- Le token est delivre a la connexion et stocke cote client (localStorage), puis renvoye via le header (Authorization: Bearer) pour l'API REST.
- Cote WebSocket (Socket.IO), le token est envoye dans le payload (auth) du client et valide par le middleware du serveur d'encheres (io.use).

## Instructions d'installation et de lancement

### 1. Variables d'environnement
Un fichier backend/.env.example est mis a disposition.
Copiez backend/.env.example en backend/.env et configurez si besoin votre instance MongoDB locale. L'URI et le SECRET par défaut fonctionnent.

### 2. Installations des dependances
Ouvrez deux terminaux et executez dans chacun :
cd backend && npm install
cd frontend && npm install

### 3. Lancement des serveurs
Backend : cd backend && npm run dev
Frontend : cd frontend && npm run dev

### 4. URLs d'acces
- Frontend : http://localhost:5173
- Backend API & WebSockets : ecoutent sur http://localhost:3000

## Court scenario de demonstration (Jury)
1. Inscription/Creation du Compte A (Alice) et du Compte B (Bob).
2. Connexion avec Alice et creation d'un article en vente (ex: Velo antique) avec un prix de depart et de duree courte (1 minute).
3. Connexion avec Bob (fenetre de navigation privee), et navigation sur la page details de 'Velo antique'.
4. Bob encherit et observe en temps reel le montant qui s'actualise. Le form refuse toute mise inferieure.
5. Attente de l'expiration du minuteur : l'etat s'actualise unilatéralement en 'termine' via socket pour Bob et Alice. Alice depuis l'item peut maintenant le supprimer de la base de donnees.

