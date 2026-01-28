import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { UserRole, TireOrderStatus, TirePosition } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class RaceService {
  constructor(private prisma: PrismaService) {}

  // ========================================
  // PERMISSIONS & ACCESS CONTROL
  // ========================================

  async checkTeamAccess(userId: string, teamId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { teamId: true },
    });

    return user?.teamId === teamId;
  }

  async checkPermission(
    userId: string,
    teamId: string,
    permission: string,
  ): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, teamId: true },
    });

    if (!user || user.teamId !== teamId) return false;

    const PERMISSIONS: Record<UserRole, string[]> = {
      [UserRole.ADMIN]: ['*'],
      [UserRole.TEAM_MANAGER]: ['*'],
      [UserRole.ENGINEER]: [
        'tire:order',
        'tire:view',
        'tire:update',
        'session:*',
      ],
      [UserRole.DRIVER]: ['tire:view', 'session:view'],
      [UserRole.VIEWER]: ['tire:view', 'session:view'],
    };

    const userPermissions = PERMISSIONS[user.role] || [];
    return (
      userPermissions.includes('*') || userPermissions.includes(permission)
    );
  }

  async getTeamState(teamId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          where: { isActive: true },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        vehicles: {
          select: {
            id: true,
            name: true,
            number: true,
          },
        },
        tireSets: {
          where: { isAvailable: true },
          select: {
            id: true,
            name: true,
            compound: true,
            totalLaps: true,
          },
        },
      },
    });

    return {
      team,
      timestamp: new Date(),
    };
  }

  // ========================================
  // TIRE ORDER MANAGEMENT
  // ========================================

  async createTireOrder(data: {
    teamId: string;
    vehicleId: string;
    tireSetId: string;
    scheduledLap?: number;
    notes?: string;
    createdById: string;
    sessionId?: string;
  }) {
    // Vérifier que le tire set existe et est disponible
    const tireSet = await this.prisma.tireSet.findUnique({
      where: { id: data.tireSetId },
      include: { tires: true },
    });

    if (!tireSet) {
      throw new NotFoundException('Tire set not found');
    }

    if (!tireSet.isAvailable) {
      throw new BadRequestException('Tire set is not available');
    }

    if (tireSet.tires.length !== 4) {
      throw new BadRequestException('Tire set must have exactly 4 tires');
    }

    // Créer l'ordre
    const order = await this.prisma.tireOrder.create({
      data: {
        teamId: data.teamId,
        vehicleId: data.vehicleId,
        tireSetId: data.tireSetId,
        sessionId: data.sessionId,
        scheduledLap: data.scheduledLap,
        notes: data.notes,
        createdById: data.createdById,
        status: TireOrderStatus.PENDING,
        scannedCount: 0,
      },
      include: {
        tireSet: {
          include: { tires: true },
        },
        vehicle: true,
      },
    });

    return order;
  }

  async prepareTireOrder(orderId: string) {
    const order = await this.prisma.tireOrder.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Tire order not found');
    }

    if (order.status !== TireOrderStatus.PENDING) {
      throw new BadRequestException('Order is not in PENDING status');
    }

    // Marquer comme en préparation
    return await this.prisma.tireOrder.update({
      where: { id: orderId },
      data: { status: TireOrderStatus.PREPARING },
    });
  }

  async scanTireMount(data: {
    orderId: string;
    qrCode: string;
    position: 'FL' | 'FR' | 'RL' | 'RR';
    pressure?: number;
    temperature?: number;
    scannedById: string;
  }) {
    // Récupérer l'ordre
    const order = await this.prisma.tireOrder.findUnique({
      where: { id: data.orderId },
      include: {
        tireSet: {
          include: { tires: true },
        },
        mounts: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Tire order not found');
    }

    if (order.status === TireOrderStatus.COMPLETED) {
      throw new BadRequestException('Order is already completed');
    }

    if (order.status === TireOrderStatus.CANCELLED) {
      throw new BadRequestException('Order is cancelled');
    }

    // Trouver le pneu par QR code dans le tire set
    const tire = order.tireSet.tires.find((t) => t.qrCode === data.qrCode);

    if (!tire) {
      throw new BadRequestException(
        'Tire QR code not found in this tire set',
      );
    }

    // Vérifier que cette position n'a pas déjà été scannée
    const existingMount = order.mounts.find(
      (m) => m.position === data.position,
    );

    if (existingMount) {
      throw new BadRequestException(
        `Position ${data.position} already scanned`,
      );
    }

    // Créer le montage
    const mount = await this.prisma.tireMount.create({
      data: {
        orderId: data.orderId,
        tireId: tire.id,
        vehicleId: order.vehicleId,
        position: data.position as TirePosition,
        pressure: data.pressure,
        temperature: data.temperature,
        confirmedById: data.scannedById,
      },
    });

    // Mettre à jour le compteur de scans
    const scannedCount = order.mounts.length + 1;
    const isCompleted = scannedCount === 4;

    await this.prisma.tireOrder.update({
      where: { id: data.orderId },
      data: {
        scannedCount,
        status: isCompleted ? TireOrderStatus.COMPLETED : TireOrderStatus.IN_PROGRESS,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    // Si complet, marquer le tire set comme non disponible
    if (isCompleted) {
      await this.prisma.tireSet.update({
        where: { id: order.tireSetId },
        data: { isAvailable: false },
      });
    }

    // Mettre à jour la position du pneu
    await this.prisma.tire.update({
      where: { id: tire.id },
      data: { position: data.position as TirePosition },
    });

    return {
      mount,
      tire,
      tireSet: order.tireSet,
      scannedCount,
      completed: isCompleted,
    };
  }

  async scanTireUnmount(data: {
    vehicleId: string;
    qrCode: string;
    position: 'FL' | 'FR' | 'RL' | 'RR';
    finalPressure?: number;
    finalTemp?: number;
    wearLevel?: number;
    notes?: string;
    scannedById: string;
  }) {
    // Trouver le pneu par QR code
    const tire = await this.prisma.tire.findUnique({
      where: { qrCode: data.qrCode },
      include: { tireSet: true },
    });

    if (!tire) {
      throw new NotFoundException('Tire not found with this QR code');
    }

    // Créer le démontage
    const unmount = await this.prisma.tireUnmount.create({
      data: {
        tireId: tire.id,
        vehicleId: data.vehicleId,
        position: data.position as TirePosition,
        finalPressure: data.finalPressure,
        finalTemp: data.finalTemp,
        wearLevel: data.wearLevel,
        notes: data.notes,
        confirmedById: data.scannedById,
      },
    });

    // Marquer le tire set comme disponible à nouveau
    await this.prisma.tireSet.update({
      where: { id: tire.tireSetId },
      data: { isAvailable: true },
    });

    return unmount;
  }

  async confirmTireMount(data: any) {
    // Cette méthode est pour la compatibilité legacy
    // Le nouveau flow utilise scanTireMount
    return { id: 'mount-legacy' };
  }

  async cancelTireOrder(orderId: string) {
    const order = await this.prisma.tireOrder.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Tire order not found');
    }

    if (order.status === TireOrderStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel completed order');
    }

    await this.prisma.tireOrder.update({
      where: { id: orderId },
      data: { status: TireOrderStatus.CANCELLED },
    });

    return { success: true };
  }

  // ========================================
  // SESSION MANAGEMENT
  // ========================================

  async startSession(data: {
    teamId: string;
    vehicleId: string;
    sessionType: 'PRACTICE' | 'QUALIFYING' | 'RACE';
    eventId?: string;
  }) {
    const session = await this.prisma.session.create({
      data: {
        vehicleId: data.vehicleId,
        sessionType: data.sessionType,
        eventId: data.eventId,
        startTime: new Date(),
        currentLap: 0,
      },
    });

    return session;
  }

  async incrementTireLaps(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    // Incrémenter le compteur de tours de la session
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { currentLap: { increment: 1 } },
    });

    // Trouver les pneus actuellement montés sur le véhicule
    const lastOrder = await this.prisma.tireOrder.findFirst({
      where: {
        vehicleId: session.vehicleId,
        status: TireOrderStatus.COMPLETED,
      },
      orderBy: { completedAt: 'desc' },
      include: {
        mounts: {
          include: { tire: true },
        },
      },
    });

    if (lastOrder && lastOrder.mounts.length > 0) {
      // Incrémenter le compteur de tours pour chaque pneu monté
      const tireIds = lastOrder.mounts.map((m) => m.tireId);
      await this.prisma.tire.updateMany({
        where: { id: { in: tireIds } },
        data: { totalLaps: { increment: 1 } },
      });

      // Incrémenter aussi le compteur du tire set
      await this.prisma.tireSet.update({
        where: { id: lastOrder.tireSetId },
        data: { totalLaps: { increment: 1 } },
      });
    }

    return { success: true };
  }

  async endSession(sessionId: string) {
    const session = await this.prisma.session.update({
      where: { id: sessionId },
      data: { endTime: new Date() },
    });

    return session;
  }

  // ========================================
  // TIRE ISSUES
  // ========================================

  async reportTireIssue(data: {
    tireId: string;
    issueType: 'WEAR' | 'DAMAGE' | 'PUNCTURE' | 'PRESSURE';
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    description?: string;
    reportedById: string;
  }) {
    const issue = await this.prisma.tireIssue.create({
      data: {
        tireId: data.tireId,
        issueType: data.issueType,
        severity: data.severity,
        description: data.description,
        reportedById: data.reportedById,
      },
      include: {
        tire: {
          include: { tireSet: true },
        },
      },
    });

    return issue;
  }
}
