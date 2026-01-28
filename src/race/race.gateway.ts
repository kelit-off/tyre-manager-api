// src/race/race.gateway.ts
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RaceService } from './race.service';

interface AuthenticatedSocket extends Socket {
  userId: string;
  tenantId: string;
  teamId?: string;
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/race',
})
export class RaceGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private logger: Logger = new Logger('RaceGateway');

  constructor(
    private jwtService: JwtService,
    private raceService: RaceService,
  ) {}

  // ========================================
  // LIFECYCLE HOOKS
  // ========================================

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Extraire le token JWT depuis handshake
      const token = client.handshake.auth.token || 
                    client.handshake.headers.authorization?.split(' ')[1];

      if (!token) {
        this.logger.warn(`Client ${client.id} rejected: No token`);
        client.disconnect();
        return;
      }

      // Valider le token
      const payload = this.jwtService.verify(token);
      client.userId = payload.sub;
      client.tenantId = payload.tenantId;

      this.logger.log(
        `Client connected: ${client.id} | User: ${client.userId} | Tenant: ${client.tenantId}`,
      );

      // Joindre la room du tenant automatiquement
      client.join(`tenant:${client.tenantId}`);

    } catch (error) {
      this.logger.error(`Connection error: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(
      `Client disconnected: ${client.id} | User: ${client.userId}`,
    );
  }

  // ========================================
  // ROOM MANAGEMENT
  // ========================================

  @SubscribeMessage('joinTeam')
  async handleJoinTeam(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { teamId: string },
  ) {
    try {
      // Vérifier que le user a accès à cette team
      const hasAccess = await this.raceService.checkTeamAccess(
        client.userId,
        data.teamId,
      );

      if (!hasAccess) {
        client.emit('error', { message: 'Access denied to this team' });
        return { success: false };
      }

      // Quitter l'ancienne team room si existante
      if (client.teamId) {
        client.leave(`team:${client.teamId}`);
      }

      // Joindre la nouvelle team room
      client.teamId = data.teamId;
      client.join(`team:${data.teamId}`);

      this.logger.log(
        `User ${client.userId} joined team room: ${data.teamId}`,
      );

      // Envoyer l'état actuel de la team
      const teamState = await this.raceService.getTeamState(data.teamId);
      client.emit('teamState', teamState);

      return { success: true, teamId: data.teamId };
    } catch (error) {
      this.logger.error(`Error joining team: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('leaveTeam')
  handleLeaveTeam(@ConnectedSocket() client: AuthenticatedSocket) {
    if (client.teamId) {
      client.leave(`team:${client.teamId}`);
      this.logger.log(
        `User ${client.userId} left team room: ${client.teamId}`,
      );
      client.teamId = undefined;
    }
    return { success: true };
  }

  // ========================================
  // TIRE MANAGEMENT EVENTS
  // ========================================

  @SubscribeMessage('orderTireChange')
  async handleOrderTireChange(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      vehicleId: string;
      tireSetId: string;
      scheduledLap?: number;
      notes?: string;
    },
  ) {
    try {
      // Vérifier permissions (doit être ENGINEER ou ADMIN)
      const hasPermission = await this.raceService.checkPermission(
        client.userId,
        data.teamId,
        'tire:order',
      );

      if (!hasPermission) {
        client.emit('error', { message: 'Insufficient permissions' });
        return { success: false };
      }

      // Créer l'ordre dans la DB
      const order = await this.raceService.createTireOrder({
        ...data,
        createdById: client.userId,
      });

      // Broadcast à toute la team
      this.server.to(`team:${data.teamId}`).emit('newTireOrder', {
        orderId: order.id,
        vehicleId: data.vehicleId,
        tireSetId: data.tireSetId,
        scheduledLap: data.scheduledLap,
        notes: data.notes,
        orderedBy: client.userId,
        timestamp: new Date(),
      });

      this.logger.log(
        `Tire order created: ${order.id} | Team: ${data.teamId}`,
      );

      return { success: true, orderId: order.id };
    } catch (error) {
      this.logger.error(`Error ordering tire change: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('prepareTireOrder')
  async handlePrepareTireOrder(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { teamId: string; orderId: string },
  ) {
    try {
      // Marquer l'ordre comme "en préparation"
      await this.raceService.prepareTireOrder(data.orderId);

      // Broadcast à la team que le mécano prépare
      this.server.to(`team:${data.teamId}`).emit('tireOrderPreparing', {
        orderId: data.orderId,
        preparedBy: client.userId,
        timestamp: new Date(),
      });

      this.logger.log(`Tire order preparing: ${data.orderId} by ${client.userId}`);

      return { success: true };
    } catch (error) {
      this.logger.error(`Error preparing order: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('scanTireMount')
  async handleScanTireMount(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      orderId: string;
      qrCode: string;
      position: 'FL' | 'FR' | 'RL' | 'RR';
      pressure?: number;
      temperature?: number;
    },
  ) {
    try {
      // Valider le scan et enregistrer le montage
      const result = await this.raceService.scanTireMount({
        orderId: data.orderId,
        qrCode: data.qrCode,
        position: data.position,
        pressure: data.pressure,
        temperature: data.temperature,
        scannedById: client.userId,
      });

      // Broadcast progression en temps réel
      this.server.to(`team:${data.teamId}`).emit('tireScanProgress', {
        orderId: data.orderId,
        position: data.position,
        tireId: result.tire.id,
        tireName: `${result.tireSet.name}-${data.position}`,
        scannedCount: result.scannedCount,
        totalCount: 4,
        status: result.scannedCount === 4 ? 'COMPLETED' : 'IN_PROGRESS',
        scannedBy: client.userId,
        timestamp: new Date(),
      });

      this.logger.log(
        `Tire scanned: ${data.qrCode} | Position: ${data.position} | Progress: ${result.scannedCount}/4`,
      );

      return {
        success: true,
        tire: result.tire,
        progress: `${result.scannedCount}/4`,
        completed: result.scannedCount === 4,
      };
    } catch (error) {
      this.logger.error(`Error scanning tire: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('scanTireUnmount')
  async handleScanTireUnmount(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      vehicleId: string;
      qrCode: string;
      position: 'FL' | 'FR' | 'RL' | 'RR';
      finalPressure?: number;
      finalTemp?: number;
      wearLevel?: number;
      notes?: string;
    },
  ) {
    try {
      // Enregistrer le démontage pour traçabilité
      const unmount = await this.raceService.scanTireUnmount({
        vehicleId: data.vehicleId,
        qrCode: data.qrCode,
        position: data.position,
        finalPressure: data.finalPressure,
        finalTemp: data.finalTemp,
        wearLevel: data.wearLevel,
        notes: data.notes,
        scannedById: client.userId,
      });

      // Broadcast démontage
      this.server.to(`team:${data.teamId}`).emit('tireUnmounted', {
        unmountId: unmount.id,
        vehicleId: data.vehicleId,
        position: data.position,
        tireId: unmount.tireId,
        wearLevel: data.wearLevel,
        scannedBy: client.userId,
        timestamp: new Date(),
      });

      this.logger.log(
        `Tire unmounted: ${data.qrCode} | Position: ${data.position}`,
      );

      return { success: true, unmountId: unmount.id };
    } catch (error) {
      this.logger.error(`Error unmounting tire: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('confirmTireMount')
  async handleConfirmTireMount(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      vehicleId: string;
      orderId: string;
      tires: {
        position: 'FL' | 'FR' | 'RL' | 'RR';
        tireId: string;
        pressure?: number;
        temperature?: number;
      }[];
    },
  ) {
    try {
      // Enregistrer le montage dans la DB
      const mount = await this.raceService.confirmTireMount(data);

      // Broadcast mise à jour à la team
      this.server.to(`team:${data.teamId}`).emit('tireStatusUpdate', {
        orderId: data.orderId,
        vehicleId: data.vehicleId,
        status: 'mounted',
        tires: data.tires,
        confirmedBy: client.userId,
        timestamp: new Date(),
      });

      this.logger.log(
        `Tire mount confirmed: Vehicle ${data.vehicleId} | Team: ${data.teamId}`,
      );

      return { success: true, mountId: mount.id };
    } catch (error) {
      this.logger.error(`Error confirming tire mount: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('cancelTireOrder')
  async handleCancelTireOrder(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { teamId: string; orderId: string },
  ) {
    try {
      await this.raceService.cancelTireOrder(data.orderId);

      // Broadcast annulation
      this.server.to(`team:${data.teamId}`).emit('tireOrderCancelled', {
        orderId: data.orderId,
        cancelledBy: client.userId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      this.logger.error(`Error cancelling order: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // ========================================
  // LIVE SESSION TRACKING
  // ========================================

  @SubscribeMessage('startSession')
  async handleStartSession(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      vehicleId: string;
      sessionType: 'PRACTICE' | 'QUALIFYING' | 'RACE';
      eventId?: string;
    },
  ) {
    try {
      const session = await this.raceService.startSession(data);

      this.server.to(`team:${data.teamId}`).emit('sessionStarted', {
        sessionId: session.id,
        vehicleId: data.vehicleId,
        sessionType: data.sessionType,
        startTime: new Date(),
      });

      return { success: true, sessionId: session.id };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('lapCompleted')
  async handleLapCompleted(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      sessionId: string;
      lapNumber: number;
      lapTime: number; // en secondes
      conditions?: {
        trackTemp?: number;
        airTemp?: number;
      };
    },
  ) {
    try {
      // Incrémenter compteur tours pour les pneus actuels
      await this.raceService.incrementTireLaps(data.sessionId);

      // Broadcast mise à jour live
      this.server.to(`team:${data.teamId}`).emit('tireUsageUpdate', {
        sessionId: data.sessionId,
        lapNumber: data.lapNumber,
        lapTime: data.lapTime,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @SubscribeMessage('endSession')
  async handleEndSession(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { teamId: string; sessionId: string },
  ) {
    try {
      await this.raceService.endSession(data.sessionId);

      this.server.to(`team:${data.teamId}`).emit('sessionEnded', {
        sessionId: data.sessionId,
        endTime: new Date(),
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // ========================================
  // ALERTS & NOTIFICATIONS
  // ========================================

  @SubscribeMessage('reportTireIssue')
  async handleTireIssue(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      teamId: string;
      vehicleId: string;
      tireId: string;
      issueType: 'WEAR' | 'DAMAGE' | 'PUNCTURE' | 'PRESSURE';
      severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      description?: string;
    },
  ) {
    try {
      const issue = await this.raceService.reportTireIssue({
        ...data,
        reportedById: client.userId,
      });

      // Broadcast alerte à la team
      this.server.to(`team:${data.teamId}`).emit('tireAlert', {
        issueId: issue.id,
        vehicleId: data.vehicleId,
        tireId: data.tireId,
        issueType: data.issueType,
        severity: data.severity,
        description: data.description,
        reportedBy: client.userId,
        timestamp: new Date(),
      });

      return { success: true, issueId: issue.id };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // ========================================
  // ADMIN HELPERS (pour déclencher depuis le backend)
  // ========================================

  /**
   * Envoyer une notification à toute une team
   */
  notifyTeam(teamId: string, event: string, data: any) {
    this.server.to(`team:${teamId}`).emit(event, {
      ...data,
      timestamp: new Date(),
    });
  }

  /**
   * Envoyer une notification à un tenant entier (toutes teams)
   */
  notifyTenant(tenantId: string, event: string, data: any) {
    this.server.to(`tenant:${tenantId}`).emit(event, {
      ...data,
      timestamp: new Date(),
    });
  }

  /**
   * Envoyer à un utilisateur spécifique (tous ses devices)
   */
  notifyUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, {
      ...data,
      timestamp: new Date(),
    });
  }
}