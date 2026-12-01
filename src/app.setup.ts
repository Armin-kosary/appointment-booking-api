import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Shared between bootstrap() and the e2e tests so both behave identically. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  // The demo frontend (web/) is served from a different origin.
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
}

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Nobat API')
    .setDescription(
      'Appointment booking API: providers publish services and weekly working hours, customers book calculated slots, and overlapping bookings are rejected at the database level.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}
