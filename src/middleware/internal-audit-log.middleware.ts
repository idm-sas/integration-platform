import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request, Response, NextFunction } from 'express';
import { isIP } from 'net';
import { SasAuditLog } from '../database/entities/sas-audit-log.entity';
import { InternalJwtPayload } from '../modules/internal-auth/internal-auth.service';

/** false = hanya aksi tulis (POST/PUT/PATCH/DELETE). true = GET ikut dicatat. */
const LOG_READS = false;

const SENSITIVE_KEY = /pass|secret|token|authorization|credential/i;

type AuditRequest = Request & {
  internalUser?: InternalJwtPayload;
  requestId?: string;
};

@Injectable()
export class InternalAuditLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger(InternalAuditLogMiddleware.name);

  constructor(
    @InjectRepository(SasAuditLog)
    private readonly auditRepo: Repository<SasAuditLog>,
  ) {}

  use(req: AuditRequest, res: Response, next: NextFunction) {
    const startTime = Date.now();

    // Ditulis saat 'finish' — pada titik ini guard sudah mengisi req.internalUser
    res.on('finish', () => {
      void this.write(req, res, startTime);
    });

    next();
  }

  private async write(req: AuditRequest, res: Response, startTime: number) {
    try {
      const user = req.internalUser;

      // Tanpa user = login/refresh/request ditolak guard.
      // Percobaan login sudah tercatat lengkap di sas.login_history.
      if (!user) return;

      if (!LOG_READS && ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;

      const path   = req.originalUrl.split('?')[0];
      const module = path.split('/').filter(Boolean)[1] ?? 'unknown'; // /internal/<module>/...

      await this.auditRepo.save(
        this.auditRepo.create({
          userId: user.sub,
          sessionId: user.sid,
          module: module.slice(0, 100),
          action: `${req.method} ${path}`.slice(0, 100),
          entityType: null,
          entityId: null,
          oldValues: null,
          // Body request sengaja TIDAK disimpan (bisa berisi password/data sensitif)
          newValues: {
            statusCode: res.statusCode,
            success: res.statusCode < 400,
            durationMs: Date.now() - startTime,
            query: this.redact(req.query),
            requestId: req.requestId ?? null,
          },
          ipAddress: req.ip && isIP(req.ip) ? req.ip : null,
          userAgent: req.headers['user-agent'] ?? null,
        }),
      );
    } catch (err) {
      this.logger.error(`Failed to write internal audit log: ${err.message}`);
    }
  }

  private redact(query: Record<string, any>): Record<string, any> | null {
    const keys = Object.keys(query ?? {});
    if (keys.length === 0) return null;
    return Object.fromEntries(
      keys.map((k) => [k, SENSITIVE_KEY.test(k) ? '[REDACTED]' : query[k]]),
    );
  }
}