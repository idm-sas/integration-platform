import {
  HttpException, HttpStatus, Injectable, Logger,
  ServiceUnavailableException, UnauthorizedException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Not, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { IdempiereService } from '../../idempiere/idempiere.service';
import { SasUserAccount } from '../../database/entities/sas-user-account.entity';
import { SasUserContext } from '../../database/entities/sas-user-context.entity';
import { SasUserSession } from '../../database/entities/sas-user-session.entity';
import { SasLoginHistory } from '../../database/entities/sas-login-history.entity';
import { InternalLoginDto } from './dto/internal-auth.dto';

export interface InternalJwtPayload {
  typ: 'internal';
  sub: string;       // user_account.id
  sid: string;       // user_session.id
  ctx: string | null;// user_context.id
  username: string;
}

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class InternalAuthService {
  private readonly logger = new Logger(InternalAuthService.name);

  constructor(
    @InjectRepository(SasUserAccount) private readonly userRepo: Repository<SasUserAccount>,
    @InjectRepository(SasUserContext) private readonly ctxRepo: Repository<SasUserContext>,
    @InjectRepository(SasUserSession) private readonly sessionRepo: Repository<SasUserSession>,
    @InjectRepository(SasLoginHistory) private readonly historyRepo: Repository<SasLoginHistory>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly idempiere: IdempiereService,
  ) {}

  // ─── Login ──────────────────────────────────────────────────────────────────

  async login(dto: InternalLoginDto, meta: RequestMeta) {
    const username = dto.username.trim();

    await this.assertNotLocked(username);

    const user = await this.userRepo.findOne({ where: { username } });

    if (!user || !user.isActive) {
      await this.recordLogin(user?.id ?? null, username, 'FAILED',
        user ? 'USER_INACTIVE' : 'USER_NOT_SYNCED', meta);
      throw new UnauthorizedException('Invalid username or password');
    }

    // Verifikasi password ke iDempiere (password tidak disimpan di middleware)
    let valid: boolean;
    try {
      valid = await this.idempiere.verifyUserCredentials(username, dto.password);
    } catch (err) {
      this.logger.error(`iDempiere auth unreachable: ${err.message}`);
      await this.recordLogin(user.id, username, 'FAILED', 'BACKEND_UNAVAILABLE', meta);
      throw new ServiceUnavailableException('Authentication backend unavailable, try again later');
    }

    if (!valid) {
      await this.recordLogin(user.id, username, 'FAILED', 'INVALID_CREDENTIALS', meta);
      throw new UnauthorizedException('Invalid username or password');
    }

    const context = await this.pickDefaultContext(user.id);
    if (!context) {
      await this.recordLogin(user.id, username, 'FAILED', 'NO_ACTIVE_CONTEXT', meta);
      throw new ForbiddenException('User has no active role/organization access');
    }

    const tokens = await this.createSession(user, context, meta, dto.deviceName, dto.deviceType);

    await this.userRepo.update(user.id, { dateLastLogin: new Date() });
    await this.recordLogin(user.id, username, 'SUCCESS', null, meta);

    return { message: 'Login successful', data: { ...tokens, ...this.profile(user, context) } };
  }

  // ─── Refresh (rotasi: token lama langsung di-revoke) ────────────────────────

  async refresh(refreshToken: string, meta: RequestMeta) {
    const hash = this.hash(refreshToken);
    const session = await this.sessionRepo.findOne({ where: { refreshTokenHash: hash } });

    if (!session) throw new UnauthorizedException('Invalid refresh token');

    // Token yang sudah dirotasi dipakai lagi = indikasi token bocor → cabut semua sesi user
    if (session.revokedAt) {
      await this.revokeAllSessions(session.userId);
      this.logger.warn(`Refresh token reuse detected | user=${session.userId}`);
      throw new UnauthorizedException('Refresh token reuse detected, please login again');
    }

    if (session.expiresAt <= new Date()) throw new UnauthorizedException('Refresh token expired');

    const user = await this.userRepo.findOne({ where: { id: session.userId } });
    if (!user || !user.isActive) {
      await this.revokeAllSessions(session.userId);
      throw new UnauthorizedException('User is no longer active');
    }

    const context =
      (session.contextId && await this.ctxRepo.findOne({ where: { id: session.contextId, isActive: true } })) ||
      (await this.pickDefaultContext(user.id));
    if (!context) throw new ForbiddenException('User has no active role/organization access');

    await this.sessionRepo.update(session.id, { revokedAt: new Date(), lastUsedAt: new Date() });

    const tokens = await this.createSession(user, context, meta, session.deviceName ?? undefined, session.deviceType ?? undefined);
    return { message: 'Token refreshed', data: { ...tokens, ...this.profile(user, context) } };
  }

  // ─── Logout ─────────────────────────────────────────────────────────────────

  async logout(sessionId: string) {
    await this.sessionRepo.update({ id: sessionId }, { revokedAt: new Date() });
    return { message: 'Logged out successfully' };
  }

  // ─── Me ─────────────────────────────────────────────────────────────────────

  async me(payload: InternalJwtPayload) {
    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException();

    const contexts = await this.ctxRepo.find({ where: { userId: user.id, isActive: true } });
    const current  = contexts.find((c) => c.id === payload.ctx) ?? null;

    return {
      message: 'Data retrieved successfully',
      data: {
        ...this.profile(user, current),
        contexts: contexts.map((c) => ({
          id: c.id, clientId: c.clientId, orgId: c.orgId,
          roleId: c.roleId, isDefault: c.isDefault,
        })),
      },
    };
  }

  // ─── Validasi access token (dipakai guard) ──────────────────────────────────

  async validateAccessToken(token: string): Promise<InternalJwtPayload> {
    let payload: InternalJwtPayload;
    try {
      payload = await this.jwt.verifyAsync<InternalJwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (payload.typ !== 'internal') throw new UnauthorizedException('Invalid token type');

    // Cek sesi masih aktif (logout / revoke langsung berlaku)
    const session = await this.sessionRepo.findOne({ where: { id: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Session is no longer valid');
    }
    return payload;
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  private async createSession(
    user: SasUserAccount,
    context: SasUserContext,
    meta: RequestMeta,
    deviceName?: string,
    deviceType?: string,
  ) {
    const accessTtl      = this.config.get<number>('internalAuth.accessTtlSeconds');
    const refreshTtlDays = this.config.get<number>('internalAuth.refreshTtlDays');

    const refreshToken = crypto.randomBytes(48).toString('base64url');
    const expiresAt    = new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000);

    const session = await this.sessionRepo.save(this.sessionRepo.create({
      userId: user.id,
      contextId: context.id,
      refreshTokenHash: this.hash(refreshToken),
      deviceName: deviceName ?? null,
      deviceType: deviceType ?? null,
      ipAddress: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      expiresAt,
      lastUsedAt: new Date(),
    }));

    const payload: InternalJwtPayload = {
      typ: 'internal', sub: user.id, sid: session.id, ctx: context.id, username: user.username,
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: accessTtl });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: accessTtl,
      refreshToken,
      refreshExpiresAt: expiresAt.toISOString(),
    };
  }

  private async pickDefaultContext(userId: string): Promise<SasUserContext | null> {
    const def = await this.ctxRepo.findOne({ where: { userId, isActive: true, isDefault: true } });
    if (def) return def;
    return this.ctxRepo.findOne({ where: { userId, isActive: true }, order: { roleId: 'ASC' } });
  }

  private profile(user: SasUserAccount, ctx: SasUserContext | null) {
    return {
      user: {
        id: user.id, username: user.username, fullName: user.fullName,
        email: user.email, phone: user.phone,
      },
      context: ctx
        ? { id: ctx.id, clientId: ctx.clientId, orgId: ctx.orgId, roleId: ctx.roleId }
        : null,
    };
  }

  private async assertNotLocked(username: string) {
    const max     = this.config.get<number>('internalAuth.maxFailedAttempts');
    const minutes = this.config.get<number>('internalAuth.lockoutMinutes');
    const since   = new Date(Date.now() - minutes * 60 * 1000);

    const failed = await this.historyRepo.count({
      where: { username, status: 'FAILED', createdAt: MoreThan(since) },
    });
    if (failed >= max) {
      throw new HttpException(
        `Too many failed attempts. Try again in ${minutes} minutes.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async revokeAllSessions(userId: string) {
    await this.sessionRepo
      .createQueryBuilder()
      .update()
      .set({ revokedAt: () => 'NOW()' })
      .where('user_id = :userId AND revoked_at IS NULL', { userId })
      .execute();
  }

  private async recordLogin(
    userId: string | null, username: string,
    status: 'SUCCESS' | 'FAILED', reason: string | null, meta: RequestMeta,
  ) {
    try {
      await this.historyRepo.save(this.historyRepo.create({
        userId, username, status, failureReason: reason,
        ipAddress: meta.ip ?? null, userAgent: meta.userAgent ?? null,
      }));
    } catch (err) {
      this.logger.error(`Failed to write login history: ${err.message}`);
    }
  }

  private hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
