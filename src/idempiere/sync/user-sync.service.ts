import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { IdempiereService } from '../idempiere.service';
import { SasUserAccount } from '../../database/entities/sas-user-account.entity';
import { SasUserContext } from '../../database/entities/sas-user-context.entity';
import {
  IdempiereUserRecord,
  IdempiereUserRoleRecord,
} from '../interfaces/user.interface';
import { SyncResult } from '../interfaces/sync-result.interface';
import { BaseSyncService } from './base-sync.service';

const BATCH_IN_SIZE = 1000;

@Injectable()
export class UserSyncService extends BaseSyncService {
  protected readonly logger = new Logger(UserSyncService.name);

  constructor(
    @InjectRepository(SasUserAccount)
    private readonly userRepo: Repository<SasUserAccount>,
    @InjectRepository(SasUserContext)
    private readonly ctxRepo: Repository<SasUserContext>,
    private readonly idempiereService: IdempiereService,
  ) {
    super();
  }

  async syncUsers(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('User', strategy);

    try {
      // 1. Roles selalu di-fetch penuh (kecil) — dipakai untuk filter user & context
      const userRoles = await this.idempiereService.getAllUserRoles();
      const userIdsWithRole = new Set(userRoles.map((r) => r.AD_User_ID?.id).filter((i) => i != null));
      this.logger.log(`User roles: ${userRoles.length} | users with role: ${userIdsWithRole.size}`);

      // 2. Users
      const fetched: IdempiereUserRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllUsers()
          : await this.idempiereService.getUpdatedUsers(since!);

      const records = fetched.filter(
        (u) => userIdsWithRole.has(u.id) && u.Name?.trim(),
      );
      result.total = records.length;
      this.logger.log(`Users fetched: ${fetched.length} | relevant: ${records.length} (${strategy})`);

      const existing = await this.findUsersByIdempiereIds(records.map((r) => String(r.id)));
      const existingMap = new Map(existing.map((u) => [u.idempiereId, u]));

      for (const r of records) {
        try {
          const data = {
            idempiereId: String(r.id),
            username: r.Name.trim(),
            fullName: (r.Description?.trim() || r.Name).trim(),
            email: r.EMail?.trim() || null,
            phone: r.Phone?.trim() || null,
            isActive: this.toBoolean(r.IsActive),
          };

          const cur = existingMap.get(data.idempiereId);
          if (cur) {
            const changed =
              cur.username !== data.username ||
              cur.fullName !== data.fullName ||
              cur.email    !== data.email    ||
              cur.phone    !== data.phone    ||
              cur.isActive !== data.isActive;
            if (changed) {
              await this.userRepo.update(cur.id, data);
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            await this.userRepo.save(this.userRepo.create(data));
            result.created++;
          }
        } catch (err) {
          this.logger.error(`Failed user id=${r.id} (${r.Name}): ${err.message}`);
          result.failed++;
        }
      }

      // 3. Contexts (client / org / role) untuk semua user yang punya role
      await this.syncContexts(userRoles);
    } catch (err) {
      result.error = err.message;
      this.logger.error('User sync error', err.message, err.stack);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }

  // ─── Contexts ───────────────────────────────────────────────────────────────

  private async syncContexts(userRoles: IdempiereUserRoleRecord[]): Promise<void> {
    const orgAccess = await this.idempiereService.getAllRoleOrgAccess();

    // roleId → set orgId
    const orgsByRole = new Map<number, Set<number>>();
    for (const oa of orgAccess) {
      const roleId = oa.AD_Role_ID?.id;
      const orgId  = oa.AD_Org_ID?.id;
      if (roleId == null || orgId == null) continue;
      if (!orgsByRole.has(roleId)) orgsByRole.set(roleId, new Set());
      orgsByRole.get(roleId)!.add(orgId);
    }

    // user idempiereId → uuid
    const idempiereUserIds = [...new Set(userRoles.map((r) => String(r.AD_User_ID.id)))];
    const users = await this.findUsersByIdempiereIds(idempiereUserIds);
    const userUuidMap = new Map(users.map((u) => [u.idempiereId, u.id]));

    // Context yang SEHARUSNYA ada: key = userUuid|client|org|role
    const desired = new Map<string, { userId: string; clientId: string; orgId: string; roleId: string }>();
    for (const ur of userRoles) {
      const userUuid = userUuidMap.get(String(ur.AD_User_ID.id));
      const roleId   = ur.AD_Role_ID?.id;
      const clientId = ur.AD_Client_ID?.id;
      if (!userUuid || roleId == null || clientId == null) continue;

      // Role tanpa baris org access → pakai org 0 ("*"), sesuai role "access all orgs"
      const orgs = orgsByRole.get(roleId) ?? new Set([0]);
      for (const orgId of orgs) {
        desired.set(`${userUuid}|${clientId}|${orgId}|${roleId}`, {
          userId: userUuid, clientId: String(clientId), orgId: String(orgId), roleId: String(roleId),
        });
      }
    }

    // Context yang sudah ada (hanya baris tanpa warehouse = dikelola sync)
    const userUuids = [...userUuidMap.values()];
    const existing: SasUserContext[] = [];
    for (let i = 0; i < userUuids.length; i += BATCH_IN_SIZE) {
      existing.push(...await this.ctxRepo.find({
        where: { userId: In(userUuids.slice(i, i + BATCH_IN_SIZE)), warehouseId: IsNull() },
      }));
    }
    const existingMap = new Map(
      existing.map((c) => [`${c.userId}|${c.clientId}|${c.orgId}|${c.roleId}`, c]),
    );

    let inserted = 0, reactivated = 0, deactivated = 0;
    const toInsert: SasUserContext[] = [];

    for (const [key, d] of desired) {
      const cur = existingMap.get(key);
      if (!cur) {
        toInsert.push(this.ctxRepo.create({ ...d, warehouseId: null, isDefault: false, isActive: true }));
      } else if (!cur.isActive) {
        cur.isActive = true;
        await this.ctxRepo.update(cur.id, { isActive: true });
        reactivated++;
      }
    }

    for (const [key, cur] of existingMap) {
      if (!desired.has(key) && cur.isActive) {
        cur.isActive = false;
        cur.isDefault = false;
        await this.ctxRepo.update(cur.id, { isActive: false, isDefault: false });
        deactivated++;
      }
    }

    if (toInsert.length > 0) {
      const saved = await this.ctxRepo.save(toInsert);
      existing.push(...saved);
      inserted = saved.length;
    }

    // Pastikan tiap user punya tepat satu default context aktif
    const byUser = new Map<string, SasUserContext[]>();
    for (const c of existing) {
      if (!byUser.has(c.userId)) byUser.set(c.userId, []);
      byUser.get(c.userId)!.push(c);
    }
    let defaultsSet = 0;
    for (const [, list] of byUser) {
      const active = list.filter((c) => c.isActive);
      if (active.length === 0 || active.some((c) => c.isDefault)) continue;
      active.sort((a, b) => Number(a.roleId) - Number(b.roleId) || Number(a.orgId) - Number(b.orgId));
      await this.ctxRepo.update(active[0].id, { isDefault: true });
      defaultsSet++;
    }

    this.logger.log(
      `Contexts | +${inserted} | reactivated ${reactivated} | deactivated ${deactivated} | default set ${defaultsSet}`,
    );
  }

  // ─── Helper ─────────────────────────────────────────────────────────────────

  private async findUsersByIdempiereIds(ids: string[]): Promise<SasUserAccount[]> {
    const out: SasUserAccount[] = [];
    for (let i = 0; i < ids.length; i += BATCH_IN_SIZE) {
      out.push(...await this.userRepo.find({
        where: { idempiereId: In(ids.slice(i, i + BATCH_IN_SIZE)) },
      }));
    }
    return out;
  }
}
