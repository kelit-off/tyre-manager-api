# 🏁 Tyre Manager API - Quick Start

Système de gestion de pit stops avec scan QR en temps réel pour le sport automobile.

## 📋 Prérequis

- Node.js 18+ et pnpm
- PostgreSQL 14+
- Git

## 🚀 Installation

### 1. Cloner et installer les dépendances

```bash
cd tyre-manager-api
pnpm install
```

### 2. Configuration de la base de données

Créer un fichier `.env` à la racine :

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/tyre_manager"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"

# Server
PORT=3000
FRONTEND_URL="http://localhost:3000"

# Node
NODE_ENV="development"
```

### 3. Créer et migrer la base de données

```bash
# Créer la migration
pnpm prisma migrate dev --name init

# Générer le client Prisma
pnpm prisma generate
```

### 4. Seed de la base de données (données de test)

```bash
pnpm prisma db seed
```

Cela va créer:
- ✅ Un tenant "Formula Racing Team"
- ✅ Une équipe "Team Red Bull"
- ✅ 3 utilisateurs (engineer, mechanic, driver)
- ✅ Un véhicule "RB-01"
- ✅ 5 trains de pneus (A, B, C, D, E) avec 4 pneus chacun
- ✅ Un événement "GP de Monaco 2024"
- ✅ Une session de test

**Identifiants de test:**
- Engineer: `engineer@formula.com` / `password123`
- Mechanic: `mechanic@formula.com` / `password123`
- Driver: `driver@formula.com` / `password123`

### 5. Démarrer le serveur

```bash
# Mode développement
pnpm start:dev

# Mode production
pnpm build
pnpm start:prod
```

Le serveur démarre sur `http://localhost:3000`

## 🔌 Connexion WebSocket

### Avec Socket.IO Client (TypeScript/JavaScript)

```typescript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/race', {
  auth: {
    token: 'your-jwt-token' // Obtenir via authentification
  }
});

// Rejoindre une team
socket.emit('joinTeam', { teamId: 'team-uuid' });

// Écouter les événements
socket.on('newTireOrder', (data) => {
  console.log('Nouvel ordre:', data);
});
```

Voir `examples/websocket-client.ts` pour un exemple complet.

## 📖 Workflow Principal

### 1. Ingénieur: Créer un ordre de changement de pneus

```typescript
socket.emit('orderTireChange', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  tireSetId: 'tireset-uuid',
  scheduledLap: 15,
  notes: 'Pit lap 15, monter Train C'
});
```

### 2. Mécanicien: Préparer les pneus

```typescript
socket.emit('prepareTireOrder', {
  teamId: 'team-uuid',
  orderId: 'order-uuid'
});
```

### 3. Mécanicien: Scanner chaque pneu (AVG, AVD, ARG, ARD)

```typescript
// AVG (Front-Left)
socket.emit('scanTireMount', {
  teamId: 'team-uuid',
  orderId: 'order-uuid',
  qrCode: 'Train C-FL',
  position: 'FL',
  pressure: 2.1,
  temperature: 85
});

// Répéter pour FR, RL, RR...
```

### 4. Validation automatique à 4/4 pneus scannés

Le système passe automatiquement l'ordre à `COMPLETED` quand les 4 pneus sont scannés.

### 5. Traçabilité: Scanner les pneus démontés

```typescript
socket.emit('scanTireUnmount', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  qrCode: 'Train A-FL',
  position: 'FL',
  finalPressure: 1.8,
  finalTemp: 95,
  wearLevel: 75
});
```

## 📚 Documentation complète

- **API WebSocket**: Voir `src/race/README.md`
- **Schéma Prisma**: Voir `prisma/schema.prisma`
- **Exemple client**: Voir `examples/websocket-client.ts`

## 🗂️ Structure du projet

```
tyre-manager-api/
├── prisma/
│   ├── schema.prisma       # Schéma de la base de données
│   └── seed.ts             # Données de test
├── src/
│   ├── race/               # Module principal
│   │   ├── race.gateway.ts # WebSocket Gateway
│   │   ├── race.service.ts # Business logic
│   │   ├── race.dto.ts     # DTOs de validation
│   │   └── README.md       # Documentation API
│   ├── prisma/             # Module Prisma
│   ├── auth/               # Authentification (à implémenter)
│   └── app.module.ts
├── examples/
│   └── websocket-client.ts # Exemple d'utilisation
└── QUICKSTART.md           # Ce fichier
```

## 🛠️ Commandes utiles

```bash
# Prisma
pnpm prisma studio          # Interface graphique DB
pnpm prisma migrate dev     # Créer une migration
pnpm prisma generate        # Générer le client Prisma
pnpm prisma db seed         # Réinitialiser avec données de test

# Développement
pnpm start:dev              # Mode watch
pnpm build                  # Build production
pnpm start:prod             # Démarrer en production

# Tests
pnpm test                   # Tests unitaires
pnpm test:e2e               # Tests E2E
```

## 🔐 Authentification

Pour obtenir un JWT token, vous devrez implémenter le module `auth`.

Exemple de payload JWT attendu:

```json
{
  "sub": "user-uuid",
  "email": "engineer@formula.com",
  "tenantId": "tenant-uuid",
  "role": "ENGINEER"
}
```

## 🎯 Événements WebSocket disponibles

| Événement | Émetteur | Description |
|-----------|----------|-------------|
| `orderTireChange` | Ingénieur | Créer un ordre de changement |
| `prepareTireOrder` | Mécanicien | Préparer les pneus |
| `scanTireMount` | Mécanicien | Scanner un pneu à monter |
| `scanTireUnmount` | Mécanicien | Scanner un pneu démonté |
| `cancelTireOrder` | Ingénieur | Annuler un ordre |
| `startSession` | Ingénieur | Démarrer une session |
| `lapCompleted` | Système | Tour complété |
| `endSession` | Ingénieur | Terminer une session |
| `reportTireIssue` | Tous | Signaler un problème |

## 🔔 Notifications temps réel

Les événements suivants sont broadcastés à toute la team:

- `newTireOrder` - Nouvel ordre créé
- `tireOrderPreparing` - Ordre en préparation
- `tireScanProgress` - Progression du scan (1/4, 2/4, 3/4, 4/4)
- `tireUnmounted` - Pneu démonté
- `tireOrderCancelled` - Ordre annulé
- `tireAlert` - Alerte problème pneu
- `sessionStarted` - Session démarrée
- `tireUsageUpdate` - Mise à jour usage
- `sessionEnded` - Session terminée

## 🏆 Positions des pneus

- **FL**: Front-Left (AVG - Avant Gauche)
- **FR**: Front-Right (AVD - Avant Droit)
- **RL**: Rear-Left (ARG - Arrière Gauche)
- **RR**: Rear-Right (ARD - Arrière Droit)

## ❓ Support

Pour toute question, voir la documentation complète dans `src/race/README.md` ou ouvrir une issue sur GitHub.

## 📝 TODO

- [ ] Implémenter le module d'authentification (`src/auth/`)
- [ ] Ajouter des tests E2E pour les WebSockets
- [ ] Implémenter les notifications push/email
- [ ] Ajouter des graphiques de performance pneus
- [ ] Implémenter l'export PDF des rapports

---

**Développé avec ❤️ pour le sport automobile**
