import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { InternalAuthService, InternalJwtPayload } from './internal-auth.service';
import { InternalLoginDto, InternalRefreshDto } from './dto/internal-auth.dto';
import { InternalJwtGuard, CurrentInternalUser } from './internal-jwt.guard';

@ApiTags('Internal Auth')
@Controller('internal/auth')
export class InternalAuthController {
  constructor(private readonly auth: InternalAuthService) {}

  private meta(req: Request) {
    return { ip: req.ip, userAgent: req.headers['user-agent'] as string | undefined };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login user internal',
    description: 'Kredensial diverifikasi ke iDempiere. User harus sudah ter-sync ke middleware.',
  })
  login(@Body() dto: InternalLoginDto, @Req() req: Request) {
    return this.auth.login(dto, this.meta(req));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tukar refresh token (rotasi — token lama langsung tidak berlaku)' })
  refresh(@Body() dto: InternalRefreshDto, @Req() req: Request) {
    return this.auth.refresh(dto.refreshToken, this.meta(req));
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(InternalJwtGuard)
  @ApiOperation({ summary: 'Logout — sesi saat ini di-revoke' })
  logout(@CurrentInternalUser() user: InternalJwtPayload) {
    return this.auth.logout(user.sid);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(InternalJwtGuard)
  @ApiOperation({ summary: 'Profil user + daftar context (client/org/role)' })
  me(@CurrentInternalUser() user: InternalJwtPayload) {
    return this.auth.me(user);
  }
}
