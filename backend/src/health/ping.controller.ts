import { Controller, Get, Version } from '@nestjs/common';

@Controller('ping')
export class PingController {
  @Get()
  @Version('1')
  ping() {
    return {
      status: 'ok',
      apiVersion: 'v1',
    };
  }
}
