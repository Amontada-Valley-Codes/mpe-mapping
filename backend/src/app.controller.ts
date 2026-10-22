import { Controller, Get } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { AppService } from './app.service';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Verificar disponibilidade da API',
    description:
      'Verifica se a API do Atlas está disponível e respondendo corretamente.',
  })
  @ApiResponse({
    status: 200,
    description: 'API disponível e respondendo corretamente.',
    schema: {
      type: 'string',
      example: 'Hello World!',
    },
  })
  getHello(): string {
    return this.appService.getHello();
  }
}