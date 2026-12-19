import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ResponseTransformInterceptor } from './common/interceptors/response-transform.interceptor';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { AuthModule } from './auth/auth.module';
import { ProductModule } from './modules/product/product.module';
import { SalesmanModule } from './modules/salesman/salesman.module';
import { RetailerModule } from './modules/retailer/retailer.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SecondarySalesModule } from './modules/secondary-sales/secondary-sales.module';
import { StockAdjustmentsModule } from './modules/stock-adjustments/stock-adjustments.module';
import { StockTransfersModule } from './modules/stock-transfers/stock-transfers.module';
import { PrimaryInvoicesModule } from './modules/primary-invoices/primary-invoices.module';
import { InternalAuthModule } from './modules/internal-auth/internal-auth.module';
import { OrganizationModule } from './modules/internal/organization/organization.module';
import { WarehouseModule } from './modules/internal/warehouse/warehouse.module';
import { SasProductCategoryModule } from './modules/internal/product-category/product-category.module';
import { SasProductModule } from './modules/internal/product/product.module';
import { InventorySnapshotModule } from './modules/internal/inventory-snapshot/inventory-snapshot.module';
import { StockOpnameModule } from './modules/internal/stock-opname/stock-opname.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const EXTERNAL_MODULES = [
    AuthModule, ProductModule, SalesmanModule, RetailerModule, InventoryModule,
    SecondarySalesModule, StockAdjustmentsModule, StockTransfersModule, PrimaryInvoicesModule,
  ];
  const INTERNAL_MODULES = [InternalAuthModule, OrganizationModule, WarehouseModule, SasProductCategoryModule, SasProductModule, InventorySnapshotModule, StockOpnameModule];

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  // app.useLogger(app.get(PinoLogger));

  const config = app.get(ConfigService);

  // Preserve Express 4 query parsing behavior after upgrading to Express 5.
  app.getHttpAdapter().getInstance().set('query parser', 'extended');

  // Security
  app.use(helmet());
  app.use(compression());

  // CORS
  app.enableCors({
    origin: config.get('app.env') === 'production' ? false : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // Global pipes, filters, interceptors
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new ResponseTransformInterceptor());

  // Swagger (hanya di non-production)
  if (config.get('app.env') !== 'production') {
    // ── Eksternal (principal / third party) ──────────────────────────
    const externalConfig = new DocumentBuilder()
      .setTitle('SAS iDempiere Integration API')
      .setDescription(/* deskripsi yang sudah ada */ '...')
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token dari POST /auth/token' },
        'Bearer',
      )
      .build();

    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(app, externalConfig, { include: EXTERNAL_MODULES }),
      {
        swaggerOptions: {
          defaultModelsExpandDepth: -1,
          persistAuthorization: true,
        },
        customSiteTitle: 'API Docs',
      }
    );

    // ── Internal (aplikasi internal perusahaan) ──────────────────────
    const internalConfig = new DocumentBuilder()
      .setTitle('SAS Internal App API')
      .setDescription(
        'API untuk aplikasi internal. Login memakai akun iDempiere.\n\n' +
        '1. `POST /internal/auth/login` → dapat `accessToken` dan `refreshToken`\n' +
        '2. Kirim `Authorization: Bearer <accessToken>`\n' +
        '3. Saat 401, tukar `refreshToken` lewat `POST /internal/auth/refresh`',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token dari POST /internal/auth/login' },
        'InternalBearer',
      )
      .build();

    SwaggerModule.setup(
      'docs-internal',
      app,
      SwaggerModule.createDocument(app, internalConfig, { include: INTERNAL_MODULES }),
      {
        swaggerOptions: {
          defaultModelsExpandDepth: -1,
          persistAuthorization: true,
        },
        customSiteTitle: 'Internal API Docs',
      }
    );

    logger.log(`Swagger external: http://localhost:${config.get('app.port')}/docs`);
    logger.log(`Swagger internal: http://localhost:${config.get('app.port')}/docs-internal`);
  }

  const port = config.get<number>('app.port') || 3000;
  await app.listen(port);
  logger.log(`App running on port ${port}`);
  logger.log(`Environment: ${config.get('app.env')}`);
}

bootstrap();
