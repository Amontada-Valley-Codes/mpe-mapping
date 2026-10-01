import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';

@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const ips = Array.isArray(req.ips) ? req.ips : [];

    const ip = ips.length > 0 ? ips[0] : req.ip;

    return ip ?? 'unknown';
  }

  protected generateKey(
    context: Parameters<ThrottlerGuard['generateKey']>[0],
    tracker: string,
    throttlerName: string,
  ): string {
    const request = context.switchToHttp().getRequest<Record<string, any>>();

    const email =
      typeof request.body?.email === 'string'
        ? request.body.email.trim().toLowerCase()
        : '';

    const emailHash = createHash('sha256').update(email).digest('hex');

    return ['login', throttlerName, tracker, emailHash].join(':');
  }
}
