// examples/websocket-client.ts
// Exemple d'utilisation du système de pit stop avec WebSocket

import { io, Socket } from 'socket.io-client';

// Configuration
const API_URL = 'http://localhost:3000';
const JWT_TOKEN = 'your-jwt-token-here'; // Obtenir via l'authentification

// ========================================
// CONNEXION
// ========================================

const socket: Socket = io(`${API_URL}/race`, {
  auth: {
    token: JWT_TOKEN,
  },
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
});

socket.on('connect', () => {
  console.log('✅ Connected to WebSocket server');
  console.log('Socket ID:', socket.id);

  // Rejoindre automatiquement la team
  socket.emit('joinTeam', { teamId: 'your-team-uuid' });
});

socket.on('disconnect', () => {
  console.log('❌ Disconnected from WebSocket server');
});

socket.on('error', (error: any) => {
  console.error('❌ WebSocket error:', error);
});

// ========================================
// ÉCOUTEURS D'ÉVÉNEMENTS (pour tous les rôles)
// ========================================

// Nouvel ordre de changement de pneus
socket.on('newTireOrder', (data) => {
  console.log('🔔 NOUVEL ORDRE DE PNEUS:', data);

  // Pour le mécanicien: afficher notification
  if (data.scheduledLap) {
    alert(`PROCHAIN PIT: Lap ${data.scheduledLap} - ${data.notes}`);
  }
});

// Ordre en préparation
socket.on('tireOrderPreparing', (data) => {
  console.log('⚙️ Mécanicien prépare les pneus:', data);
});

// Progression du scan
socket.on('tireScanProgress', (data) => {
  console.log(`📸 SCAN: ${data.scannedCount}/${data.totalCount}`, data);

  // Feedback visuel
  const progress = (data.scannedCount / data.totalCount) * 100;
  console.log(`Progress: ${progress}%`);

  if (data.status === 'COMPLETED') {
    console.log('✅ MONTAGE COMPLET ! Tous les pneus sont montés.');
  }
});

// Pneu démonté
socket.on('tireUnmounted', (data) => {
  console.log('🔧 Pneu démonté:', data);
});

// Alerte pneu
socket.on('tireAlert', (data) => {
  console.log('⚠️ ALERTE PNEU:', data);

  if (data.severity === 'CRITICAL' || data.severity === 'HIGH') {
    alert(`ALERTE PNEU ${data.severity}: ${data.description}`);
  }
});

// Session démarrée
socket.on('sessionStarted', (data) => {
  console.log('🏁 Session démarrée:', data);
});

// Mise à jour usage pneus
socket.on('tireUsageUpdate', (data) => {
  console.log('📊 Lap complété:', data);
});

// Ordre annulé
socket.on('tireOrderCancelled', (data) => {
  console.log('❌ Ordre annulé:', data);
});

// ========================================
// ACTIONS INGÉNIEUR
// ========================================

function engineerCreateTireOrder() {
  console.log('👨‍💼 [ENGINEER] Création ordre changement pneus...');

  socket.emit('orderTireChange', {
    teamId: 'team-uuid',
    vehicleId: 'vehicle-uuid',
    tireSetId: 'tireset-uuid', // Train C
    scheduledLap: 15,
    notes: 'Pit lap 15, monter Train C',
    sessionId: 'session-uuid',
  }, (response: any) => {
    if (response.success) {
      console.log('✅ Ordre créé:', response.orderId);
    } else {
      console.error('❌ Erreur:', response.error);
    }
  });
}

function engineerCancelOrder(orderId: string) {
  console.log('👨‍💼 [ENGINEER] Annulation ordre...');

  socket.emit('cancelTireOrder', {
    teamId: 'team-uuid',
    orderId: orderId,
  }, (response: any) => {
    if (response.success) {
      console.log('✅ Ordre annulé');
    }
  });
}

function engineerStartSession() {
  console.log('👨‍💼 [ENGINEER] Démarrage session...');

  socket.emit('startSession', {
    teamId: 'team-uuid',
    vehicleId: 'vehicle-uuid',
    sessionType: 'RACE', // PRACTICE, QUALIFYING, RACE
    eventId: 'event-uuid',
  }, (response: any) => {
    if (response.success) {
      console.log('✅ Session démarrée:', response.sessionId);
    }
  });
}

function engineerLapCompleted(sessionId: string, lapNumber: number, lapTime: number) {
  socket.emit('lapCompleted', {
    teamId: 'team-uuid',
    sessionId: sessionId,
    lapNumber: lapNumber,
    lapTime: lapTime, // en secondes
    conditions: {
      trackTemp: 42.5,
      airTemp: 28.3,
    },
  });
}

// ========================================
// ACTIONS MÉCANICIEN
// ========================================

function mechanicPrepareTires(orderId: string) {
  console.log('🔧 [MECHANIC] Préparation des pneus...');

  socket.emit('prepareTireOrder', {
    teamId: 'team-uuid',
    orderId: orderId,
  }, (response: any) => {
    if (response.success) {
      console.log('✅ Préparation confirmée');
    }
  });
}

function mechanicScanTireMount(orderId: string, qrCode: string, position: 'FL' | 'FR' | 'RL' | 'RR') {
  console.log(`🔧 [MECHANIC] Scan pneu ${position}:`, qrCode);

  socket.emit('scanTireMount', {
    teamId: 'team-uuid',
    orderId: orderId,
    qrCode: qrCode,
    position: position,
    pressure: 2.1, // bar
    temperature: 85, // °C
  }, (response: any) => {
    if (response.success) {
      console.log(`✅ ${qrCode} scanné: ${response.progress}`);

      if (response.completed) {
        console.log('🎉 MONTAGE COMPLET !');
      }
    } else {
      console.error('❌ Erreur scan:', response.error);
    }
  });
}

function mechanicScanTireUnmount(vehicleId: string, qrCode: string, position: 'FL' | 'FR' | 'RL' | 'RR') {
  console.log(`🔧 [MECHANIC] Démontage pneu ${position}:`, qrCode);

  socket.emit('scanTireUnmount', {
    teamId: 'team-uuid',
    vehicleId: vehicleId,
    qrCode: qrCode,
    position: position,
    finalPressure: 1.8,
    finalTemp: 95,
    wearLevel: 75, // 0-100%
    notes: 'Usure importante bord extérieur',
  }, (response: any) => {
    if (response.success) {
      console.log('✅ Démontage enregistré:', response.unmountId);
    }
  });
}

// ========================================
// WORKFLOW COMPLET SIMULÉ
// ========================================

function simulateCompletePitStop() {
  console.log('\n🏁 === SIMULATION WORKFLOW COMPLET ===\n');

  const teamId = 'team-uuid';
  const vehicleId = 'vehicle-uuid';
  const tireSetId = 'tireset-c-uuid';
  let orderId: string;

  // ÉTAPE 1: Ingénieur crée l'ordre
  setTimeout(() => {
    console.log('📋 ÉTAPE 1: Ingénieur décide du pit stop');
    socket.emit('orderTireChange', {
      teamId,
      vehicleId,
      tireSetId,
      scheduledLap: 15,
      notes: 'Pit lap 15, monter Train C',
    }, (response: any) => {
      orderId = response.orderId;
      console.log('✅ Ordre créé:', orderId);
    });
  }, 1000);

  // ÉTAPE 2: Mécanicien reçoit et prépare
  setTimeout(() => {
    console.log('\n🔧 ÉTAPE 2: Mécanicien prépare les pneus');
    mechanicPrepareTires(orderId);
  }, 3000);

  // ÉTAPE 3: Scan AVG (Front-Left)
  setTimeout(() => {
    console.log('\n📸 ÉTAPE 3: Scan des pneus en pit');
    mechanicScanTireMount(orderId, 'Train C-FL', 'FL');
  }, 5000);

  // ÉTAPE 3b: Scan AVD (Front-Right)
  setTimeout(() => {
    mechanicScanTireMount(orderId, 'Train C-FR', 'FR');
  }, 6000);

  // ÉTAPE 3c: Scan ARG (Rear-Left)
  setTimeout(() => {
    mechanicScanTireMount(orderId, 'Train C-RL', 'RL');
  }, 7000);

  // ÉTAPE 3d: Scan ARD (Rear-Right) - COMPLET !
  setTimeout(() => {
    mechanicScanTireMount(orderId, 'Train C-RR', 'RR');
  }, 8000);

  // ÉTAPE 4: Démontage des anciens pneus
  setTimeout(() => {
    console.log('\n♻️ ÉTAPE 4: Scan des pneus démontés (traçabilité)');
    mechanicScanTireUnmount(vehicleId, 'Train A-FL', 'FL');
    mechanicScanTireUnmount(vehicleId, 'Train A-FR', 'FR');
    mechanicScanTireUnmount(vehicleId, 'Train A-RL', 'RL');
    mechanicScanTireUnmount(vehicleId, 'Train A-RR', 'RR');
  }, 10000);

  setTimeout(() => {
    console.log('\n✅ === PIT STOP TERMINÉ ===\n');
  }, 12000);
}

// ========================================
// EXPORT POUR UTILISATION
// ========================================

export {
  socket,
  engineerCreateTireOrder,
  engineerCancelOrder,
  engineerStartSession,
  engineerLapCompleted,
  mechanicPrepareTires,
  mechanicScanTireMount,
  mechanicScanTireUnmount,
  simulateCompletePitStop,
};

// Pour tester directement:
// simulateCompletePitStop();
