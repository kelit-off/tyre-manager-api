import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as dotenv from 'dotenv';

// Charger les variables d'environnement
dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS pour le frontend
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  });

  // Configuration Swagger
  const config = new DocumentBuilder()
    .setTitle('Tyre Manager API')
    .setDescription('API de gestion de pit stops et de pneus pour le sport automobile')
    .setVersion('1.0')
    .addTag('race', 'Gestion des courses et pit stops')
    .addTag('tires', 'Gestion des pneus et trains')
    .addTag('teams', 'Gestion des équipes')
    .addTag('vehicles', 'Gestion des véhicules')
    .addBearerAuth()
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, documentFactory);

  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📚 Swagger documentation: http://localhost:${port}/api`);
  console.log(`🔌 WebSocket endpoint: ws://localhost:${port}/race`);
}

bootstrap();
