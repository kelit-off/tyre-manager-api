# Race & Tire Management WebSocket API

Système de gestion de pit stops avec scan QR en temps réel.

## Workflow Complet

### 1. Ingénieur crée l'ordre de changement de pneus

```typescript
// Event: orderTireChange
socket.emit('orderTireChange', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  tireSetId: 'tireset-uuid', // Ex: "Train C"
  scheduledLap: 15,
  notes: 'Pit prévu lap 15, monter Train C'
});

// Réponse:
{ success: true, orderId: 'order-uuid' }

// Broadcast à toute la team:
Event: 'newTireOrder'
{
  orderId: 'order-uuid',
  vehicleId: 'vehicle-uuid',
  tireSetId: 'tireset-uuid',
  scheduledLap: 15,
  notes: 'Pit prévu lap 15, monter Train C',
  orderedBy: 'user-uuid',
  timestamp: '2024-01-15T10:30:00Z'
}
```

### 2. Mécanicien reçoit la notification et prépare

```typescript
// Event: prepareTireOrder
socket.emit('prepareTireOrder', {
  teamId: 'team-uuid',
  orderId: 'order-uuid'
});

// Broadcast à la team:
Event: 'tireOrderPreparing'
{
  orderId: 'order-uuid',
  preparedBy: 'mechanic-user-uuid',
  timestamp: '2024-01-15T10:32:00Z'
}
```

### 3. En pit: Mécanicien scanne chaque pneu

```typescript
// AVG (Front-Left)
socket.emit('scanTireMount', {
  teamId: 'team-uuid',
  orderId: 'order-uuid',
  qrCode: 'TIRE-C-001',
  position: 'FL',
  pressure: 2.1,
  temperature: 85
});

// Réponse:
{
  success: true,
  tire: { id: 'tire-uuid', qrCode: 'TIRE-C-001', ... },
  progress: '1/4',
  completed: false
}

// Broadcast à la team:
Event: 'tireScanProgress'
{
  orderId: 'order-uuid',
  position: 'FL',
  tireId: 'tire-uuid',
  tireName: 'Train C-FL',
  scannedCount: 1,
  totalCount: 4,
  status: 'IN_PROGRESS',
  scannedBy: 'mechanic-user-uuid',
  timestamp: '2024-01-15T10:35:00Z'
}

// Répéter pour AVD (FR), ARG (RL), ARD (RR)...
```

### 4. Validation automatique quand 4/4 pneus scannés

```typescript
// Au 4ème scan, le statut devient automatiquement COMPLETED

// Broadcast final:
Event: 'tireScanProgress'
{
  orderId: 'order-uuid',
  position: 'RR',
  tireId: 'tire-uuid',
  tireName: 'Train C-RR',
  scannedCount: 4,
  totalCount: 4,
  status: 'COMPLETED', // ✅ Ordre complet
  scannedBy: 'mechanic-user-uuid',
  timestamp: '2024-01-15T10:36:00Z'
}
```

### 5. Démontage des pneus usagés (traçabilité)

```typescript
// Scan des pneus démontés
socket.emit('scanTireUnmount', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  qrCode: 'TIRE-A-001',
  position: 'FL',
  finalPressure: 1.8,
  finalTemp: 95,
  wearLevel: 75, // 0-100%
  notes: 'Usure importante bord extérieur'
});

// Broadcast:
Event: 'tireUnmounted'
{
  unmountId: 'unmount-uuid',
  vehicleId: 'vehicle-uuid',
  position: 'FL',
  tireId: 'tire-uuid',
  wearLevel: 75,
  scannedBy: 'mechanic-user-uuid',
  timestamp: '2024-01-15T10:37:00Z'
}
```

## Positions des pneus

- **FL**: Front-Left (AVG - Avant Gauche)
- **FR**: Front-Right (AVD - Avant Droit)
- **RL**: Rear-Left (ARG - Arrière Gauche)
- **RR**: Rear-Right (ARD - Arrière Droit)

## Statuts d'ordre

- **PENDING**: Ordre créé, en attente
- **PREPARING**: Mécanicien prépare les pneus
- **IN_PROGRESS**: Scan en cours (1/4, 2/4, 3/4)
- **COMPLETED**: 4/4 pneus scannés et montés
- **CANCELLED**: Ordre annulé

## Gestion de session

### Démarrer une session

```typescript
socket.emit('startSession', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  sessionType: 'RACE', // PRACTICE, QUALIFYING, RACE
  eventId: 'event-uuid'
});
```

### Tour complété (incrémente automatiquement les compteurs de pneus)

```typescript
socket.emit('lapCompleted', {
  teamId: 'team-uuid',
  sessionId: 'session-uuid',
  lapNumber: 15,
  lapTime: 87.234, // en secondes
  conditions: {
    trackTemp: 42,
    airTemp: 28
  }
});

// Broadcast:
Event: 'tireUsageUpdate'
{
  sessionId: 'session-uuid',
  lapNumber: 15,
  lapTime: 87.234,
  timestamp: '2024-01-15T11:00:00Z'
}
```

### Terminer une session

```typescript
socket.emit('endSession', {
  teamId: 'team-uuid',
  sessionId: 'session-uuid'
});
```

## Rapporter un problème de pneu

```typescript
socket.emit('reportTireIssue', {
  teamId: 'team-uuid',
  vehicleId: 'vehicle-uuid',
  tireId: 'tire-uuid',
  issueType: 'WEAR', // WEAR, DAMAGE, PUNCTURE, PRESSURE
  severity: 'HIGH', // LOW, MEDIUM, HIGH, CRITICAL
  description: 'Usure anormale détectée'
});

// Broadcast:
Event: 'tireAlert'
{
  issueId: 'issue-uuid',
  vehicleId: 'vehicle-uuid',
  tireId: 'tire-uuid',
  issueType: 'WEAR',
  severity: 'HIGH',
  description: 'Usure anormale détectée',
  reportedBy: 'user-uuid',
  timestamp: '2024-01-15T11:05:00Z'
}
```

## Connexion WebSocket

```typescript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/race', {
  auth: {
    token: 'your-jwt-token'
  }
});

// Rejoindre une team
socket.emit('joinTeam', { teamId: 'team-uuid' });

// Écouter les événements
socket.on('newTireOrder', (data) => {
  console.log('Nouvel ordre:', data);
  // Afficher notification au mécanicien
});

socket.on('tireScanProgress', (data) => {
  console.log(`Scan: ${data.scannedCount}/4`, data);
  // Mettre à jour l'interface en temps réel
});

socket.on('tireAlert', (data) => {
  console.log('ALERTE PNEU:', data);
  // Afficher alerte urgente
});
```

## Permissions

| Rôle | Permissions |
|------|-------------|
| **ADMIN** | Tous les droits |
| **TEAM_MANAGER** | Tous les droits |
| **ENGINEER** | `tire:order`, `tire:view`, `tire:update`, `session:*` |
| **DRIVER** | `tire:view`, `session:view` |
| **VIEWER** | `tire:view`, `session:view` |

## Base de données

Voir `prisma/schema.prisma` pour le schéma complet.

Modèles principaux:
- **TireSet**: Train de pneus (4 pneus)
- **Tire**: Pneu individuel avec QR code unique
- **TireOrder**: Ordre de changement de pneus
- **TireMount**: Historique des montages avec position
- **TireUnmount**: Historique des démontages pour traçabilité
- **Session**: Session de piste (Practice, Qualifying, Race)
- **TireIssue**: Problèmes signalés sur les pneus
