import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RaceService } from './race.service';
import { RaceGateway } from './race.gateway';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [RaceService, RaceGateway],
  exports: [RaceService],
})
export class RaceModule {}
