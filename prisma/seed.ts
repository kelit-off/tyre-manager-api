// prisma/seed.ts
import { PrismaClient, UserRole, TireCompound, TirePosition } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Nettoyer la base de données
  await prisma.tireIssue.deleteMany();
  await prisma.tireUnmount.deleteMany();
  await prisma.tireMount.deleteMany();
  await prisma.tireOrder.deleteMany();
  await prisma.tire.deleteMany();
  await prisma.tireSet.deleteMany();
  await prisma.session.deleteMany();
  await prisma.event.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();
  await prisma.team.deleteMany();
  await prisma.tenant.deleteMany();

  console.log('🗑️  Database cleaned');

  // Créer un tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Formula Racing Team',
      slug: 'formula-racing',
    },
  });

  console.log('✅ Tenant created:', tenant.name);

  // Créer une équipe
  const team = await prisma.team.create({
    data: {
      name: 'Team Red Bull',
      tenantId: tenant.id,
    },
  });

  console.log('✅ Team created:', team.name);

  // Créer des utilisateurs
  const hashedPassword = await bcrypt.hash('password123', 10);

  const engineer = await prisma.user.create({
    data: {
      email: 'engineer@formula.com',
      password: hashedPassword,
      firstName: 'John',
      lastName: 'Engineer',
      role: UserRole.ENGINEER,
      tenantId: tenant.id,
      teamId: team.id,
    },
  });

  const mechanic = await prisma.user.create({
    data: {
      email: 'mechanic@formula.com',
      password: hashedPassword,
      firstName: 'Mike',
      lastName: 'Mechanic',
      role: UserRole.VIEWER, // Pas de rôle MECHANIC défini, utiliser VIEWER
      tenantId: tenant.id,
      teamId: team.id,
    },
  });

  const driver = await prisma.user.create({
    data: {
      email: 'driver@formula.com',
      password: hashedPassword,
      firstName: 'Max',
      lastName: 'Driver',
      role: UserRole.DRIVER,
      tenantId: tenant.id,
      teamId: team.id,
    },
  });

  console.log('✅ Users created:', [engineer.email, mechanic.email, driver.email]);

  // Créer un véhicule
  const vehicle = await prisma.vehicle.create({
    data: {
      name: 'RB-01',
      number: '33',
      model: 'Red Bull RB19',
      teamId: team.id,
    },
  });

  console.log('✅ Vehicle created:', vehicle.name);

  // Créer un événement
  const event = await prisma.event.create({
    data: {
      name: 'GP de Monaco 2024',
      location: 'Monte-Carlo',
      startDate: new Date('2024-05-26'),
      endDate: new Date('2024-05-28'),
      teamId: team.id,
    },
  });

  console.log('✅ Event created:', event.name);

  // Créer des trains de pneus
  const tireSets = [
    { name: 'Train A', compound: TireCompound.SOFT },
    { name: 'Train B', compound: TireCompound.MEDIUM },
    { name: 'Train C', compound: TireCompound.MEDIUM },
    { name: 'Train D', compound: TireCompound.HARD },
    { name: 'Train E', compound: TireCompound.SOFT },
  ];

  for (const setData of tireSets) {
    const tireSet = await prisma.tireSet.create({
      data: {
        name: setData.name,
        compound: setData.compound,
        totalLaps: 0,
        isAvailable: true,
        teamId: team.id,
      },
    });

    // Créer 4 pneus pour chaque train
    const positions: TirePosition[] = [
      TirePosition.FL,
      TirePosition.FR,
      TirePosition.RL,
      TirePosition.RR,
    ];

    for (const position of positions) {
      await prisma.tire.create({
        data: {
          qrCode: `${setData.name}-${position}`,
          serialNumber: `SN-${setData.name}-${position}-${Date.now()}`,
          position: position,
          totalLaps: 0,
          tireSetId: tireSet.id,
        },
      });
    }

    console.log(`✅ Tire set created: ${setData.name} (${setData.compound}) with 4 tires`);
  }

  // Créer une session de test
  const session = await prisma.session.create({
    data: {
      sessionType: 'PRACTICE',
      startTime: new Date(),
      currentLap: 0,
      vehicleId: vehicle.id,
      eventId: event.id,
      trackTemp: 42.5,
      airTemp: 28.3,
    },
  });

  console.log('✅ Session created:', session.sessionType);

  console.log('\n🎉 Seed completed successfully!\n');
  console.log('📋 Test credentials:');
  console.log('   Engineer: engineer@formula.com / password123');
  console.log('   Mechanic: mechanic@formula.com / password123');
  console.log('   Driver: driver@formula.com / password123');
  console.log('\n📊 Data created:');
  console.log(`   - Tenant: ${tenant.name}`);
  console.log(`   - Team: ${team.name}`);
  console.log(`   - Vehicle: ${vehicle.name}`);
  console.log(`   - Event: ${event.name}`);
  console.log(`   - Tire sets: ${tireSets.length} (with 4 tires each)`);
  console.log(`   - Session: ${session.sessionType}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
