// src/race/race.dto.ts
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

// ========================================
// ENUMS
// ========================================

export const TirePositionSchema = z.enum(['FL', 'FR', 'RL', 'RR']);
export const SessionTypeSchema = z.enum(['PRACTICE', 'QUALIFYING', 'RACE']);
export const TireIssueTypeSchema = z.enum(['WEAR', 'DAMAGE', 'PUNCTURE', 'PRESSURE']);
export const TireIssueSeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

// ========================================
// TIRE ORDER DTOs
// ========================================

export const OrderTireChangeSchema = z.object({
  teamId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  tireSetId: z.string().uuid(),
  scheduledLap: z.number().int().positive().optional(),
  notes: z.string().max(500).optional(),
  sessionId: z.string().uuid().optional(),
});

export class OrderTireChangeDto extends createZodDto(OrderTireChangeSchema) {}

export const PrepareTireOrderSchema = z.object({
  teamId: z.string().uuid(),
  orderId: z.string().uuid(),
});

export class PrepareTireOrderDto extends createZodDto(PrepareTireOrderSchema) {}

export const CancelTireOrderSchema = z.object({
  teamId: z.string().uuid(),
  orderId: z.string().uuid(),
});

export class CancelTireOrderDto extends createZodDto(CancelTireOrderSchema) {}

// ========================================
// TIRE SCAN DTOs
// ========================================

export const ScanTireMountSchema = z.object({
  teamId: z.string().uuid(),
  orderId: z.string().uuid(),
  qrCode: z.string().min(1).max(100),
  position: TirePositionSchema,
  pressure: z.number().positive().optional(),
  temperature: z.number().optional(),
});

export class ScanTireMountDto extends createZodDto(ScanTireMountSchema) {}

export const ScanTireUnmountSchema = z.object({
  teamId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  qrCode: z.string().min(1).max(100),
  position: TirePositionSchema,
  finalPressure: z.number().positive().optional(),
  finalTemp: z.number().optional(),
  wearLevel: z.number().int().min(0).max(100).optional(),
  notes: z.string().max(500).optional(),
});

export class ScanTireUnmountDto extends createZodDto(ScanTireUnmountSchema) {}

export const ConfirmTireMountSchema = z.object({
  teamId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  orderId: z.string().uuid(),
  tires: z.array(
    z.object({
      position: TirePositionSchema,
      tireId: z.string().uuid(),
      pressure: z.number().positive().optional(),
      temperature: z.number().optional(),
    }),
  ).length(4),
});

export class ConfirmTireMountDto extends createZodDto(ConfirmTireMountSchema) {}

// ========================================
// SESSION DTOs
// ========================================

export const StartSessionSchema = z.object({
  teamId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  sessionType: SessionTypeSchema,
  eventId: z.string().uuid().optional(),
});

export class StartSessionDto extends createZodDto(StartSessionSchema) {}

export const LapCompletedSchema = z.object({
  teamId: z.string().uuid(),
  sessionId: z.string().uuid(),
  lapNumber: z.number().int().positive(),
  lapTime: z.number().positive(), // en secondes
  conditions: z.object({
    trackTemp: z.number().optional(),
    airTemp: z.number().optional(),
  }).optional(),
});

export class LapCompletedDto extends createZodDto(LapCompletedSchema) {}

export const EndSessionSchema = z.object({
  teamId: z.string().uuid(),
  sessionId: z.string().uuid(),
});

export class EndSessionDto extends createZodDto(EndSessionSchema) {}

// ========================================
// TEAM DTOs
// ========================================

export const JoinTeamSchema = z.object({
  teamId: z.string().uuid(),
});

export class JoinTeamDto extends createZodDto(JoinTeamSchema) {}

// ========================================
// TIRE ISSUE DTOs
// ========================================

export const ReportTireIssueSchema = z.object({
  teamId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  tireId: z.string().uuid(),
  issueType: TireIssueTypeSchema,
  severity: TireIssueSeveritySchema,
  description: z.string().max(1000).optional(),
});

export class ReportTireIssueDto extends createZodDto(ReportTireIssueSchema) {}
