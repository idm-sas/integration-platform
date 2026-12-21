import { registerAs } from '@nestjs/config';

// Tambahkan internalAuthConfig ke ConfigModule.forRoot({ load: [...] })
export const internalAuthConfig = registerAs('internalAuth', () => ({
  jwtSecret:        process.env.INTERNAL_JWT_SECRET,
  accessTtlSeconds: parseInt(process.env.INTERNAL_ACCESS_TTL, 10)      || 900,  // 15 menit
  refreshTtlDays:   parseInt(process.env.INTERNAL_REFRESH_TTL_DAYS, 10) || 7,
  maxFailedAttempts: parseInt(process.env.INTERNAL_MAX_FAILED, 10)      || 5,
  lockoutMinutes:   parseInt(process.env.INTERNAL_LOCKOUT_MINUTES, 10)  || 15,
}));
