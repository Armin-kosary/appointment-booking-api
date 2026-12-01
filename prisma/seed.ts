import { PrismaClient, Role } from '@prisma/client';
import { hash } from 'argon2';

const prisma = new PrismaClient();

const SEED_PASSWORD = 'Seed123!';

interface SeedService {
  title: string;
  durationMin: number;
  priceToman: number;
}

interface SeedProvider {
  email: string;
  fullName: string;
  title: string;
  bio: string;
  address: string;
  services: SeedService[];
}

const providers: SeedProvider[] = [
  {
    email: 'sara@nobat.dev',
    fullName: 'سارا احمدی',
    title: 'دکتر سارا احمدی',
    bio: 'متخصص پوست، با تمرکز بر معاینه‌های عمومی پوست.',
    address: 'تهران، خیابان ولیعصر',
    services: [
      { title: 'ویزیت عمومی', durationMin: 30, priceToman: 250_000 },
      { title: 'ویزیت پیگیری', durationMin: 20, priceToman: 150_000 },
      { title: 'معاینه کامل پوست', durationMin: 60, priceToman: 600_000 },
    ],
  },
  {
    email: 'reza@nobat.dev',
    fullName: 'رضا کریمی',
    title: 'رضا کریمی',
    bio: 'فیزیوتراپیست؛ کار با آسیب‌های ورزشی و اصلاح وضعیت بدن.',
    address: 'تهران، خیابان شریعتی',
    services: [
      { title: 'ارزیابی اولیه', durationMin: 45, priceToman: 350_000 },
      { title: 'جلسه فیزیوتراپی', durationMin: 30, priceToman: 200_000 },
    ],
  },
];

// ISO weekdays: 1 = Monday ... 7 = Sunday.
const weekdayHours = [
  { weekday: 6, startMinute: 9 * 60, endMinute: 17 * 60 }, // Saturday
  { weekday: 7, startMinute: 9 * 60, endMinute: 17 * 60 }, // Sunday
  { weekday: 1, startMinute: 9 * 60, endMinute: 17 * 60 }, // Monday
  { weekday: 2, startMinute: 9 * 60, endMinute: 17 * 60 }, // Tuesday
  { weekday: 3, startMinute: 9 * 60, endMinute: 17 * 60 }, // Wednesday
  { weekday: 4, startMinute: 9 * 60, endMinute: 13 * 60 }, // Thursday
];

async function seedAdmin(): Promise<void> {
  await prisma.user.upsert({
    where: { email: 'admin@nobat.dev' },
    update: { fullName: 'مدیر سامانه', role: Role.ADMIN },
    create: {
      email: 'admin@nobat.dev',
      fullName: 'مدیر سامانه',
      role: Role.ADMIN,
      passwordHash: await hash('Admin123!'),
    },
  });
}

async function seedCustomer(): Promise<void> {
  await prisma.user.upsert({
    where: { email: 'customer@nobat.dev' },
    update: { fullName: 'مشتری نمونه', role: Role.CUSTOMER },
    create: {
      email: 'customer@nobat.dev',
      fullName: 'مشتری نمونه',
      role: Role.CUSTOMER,
      passwordHash: await hash(SEED_PASSWORD),
    },
  });
}

async function seedProvider(provider: SeedProvider): Promise<void> {
  const user = await prisma.user.upsert({
    where: { email: provider.email },
    update: { fullName: provider.fullName, role: Role.PROVIDER },
    create: {
      email: provider.email,
      fullName: provider.fullName,
      role: Role.PROVIDER,
      passwordHash: await hash(SEED_PASSWORD),
    },
  });

  const profile = await prisma.providerProfile.upsert({
    where: { userId: user.id },
    update: {
      title: provider.title,
      bio: provider.bio,
      address: provider.address,
      isActive: true,
    },
    create: {
      userId: user.id,
      title: provider.title,
      bio: provider.bio,
      address: provider.address,
    },
  });

  await prisma.workingHour.deleteMany({ where: { providerId: profile.id } });
  await prisma.workingHour.createMany({
    data: weekdayHours.map((hour) => ({ ...hour, providerId: profile.id })),
  });

  const serviceCount = await prisma.service.count({
    where: { providerId: profile.id },
  });

  if (serviceCount === 0) {
    await prisma.service.createMany({
      data: provider.services.map((service) => ({
        ...service,
        providerId: profile.id,
      })),
    });
  }
}

async function main(): Promise<void> {
  await seedAdmin();
  await seedCustomer();

  for (const provider of providers) {
    await seedProvider(provider);
  }

  console.log('Seed complete.');
  console.log('  admin@nobat.dev / Admin123!');
  console.log(`  customer@nobat.dev / ${SEED_PASSWORD}`);
  console.log(`  sara@nobat.dev / ${SEED_PASSWORD}`);
  console.log(`  reza@nobat.dev / ${SEED_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
