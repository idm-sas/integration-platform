import {
  CanActivate, ExecutionContext, Injectable,
  UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { InternalAuthService, InternalJwtPayload } from './internal-auth.service';

@Injectable()
export class InternalJwtGuard implements CanActivate {
  constructor(private readonly auth: InternalAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];

    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    req.internalUser = await this.auth.validateAccessToken(header.substring(7));
    return true;
  }
}

export const CurrentInternalUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): InternalJwtPayload =>
    ctx.switchToHttp().getRequest().internalUser,
);
