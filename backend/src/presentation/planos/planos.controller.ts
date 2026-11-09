import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';
import type { FastifyRequest } from 'fastify';
import { PlanosService } from '../../application/planos/planos.service';
import {
  PRECO_MAXIMO,
  PRECO_MINIMO,
} from '../../application/planos/regras-preco';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';

enum Codigo {
  GESTOR = 'GESTOR',
  EMPRESA = 'EMPRESA',
}

const codigoPipe = new ParseEnumPipe(Codigo);

export class AlterarPrecoDto {
  @ApiProperty({ example: 54.9, description: 'Preço mensal em reais.' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(PRECO_MINIMO)
  @Max(PRECO_MAXIMO)
  precoMensal!: number;
}

/** Preços que o site mostra. Aberto, sem login. */
@ApiTags('Planos')
@Controller('planos')
export class PlanosController {
  constructor(private readonly planos: PlanosService) {}

  @Get()
  async listar() {
    return { data: await this.planos.listarPublico() };
  }
}

/** Só o administrador vê o histórico e altera o preço. */
@ApiTags('Admin - Planos')
@Controller('admin/planos')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminPlanosController {
  constructor(private readonly planos: PlanosService) {}

  @Get()
  async listar() {
    return { data: await this.planos.listar() };
  }

  @Get(':codigo')
  async detalhar(@Param('codigo', codigoPipe) codigo: Codigo) {
    return { data: await this.planos.detalhar(codigo) };
  }

  @Patch(':codigo/preco')
  async alterarPreco(
    @Req() req: FastifyRequest,
    @Param('codigo', codigoPipe) codigo: Codigo,
    @Body() dto: AlterarPrecoDto,
  ) {
    return {
      data: await this.planos.alterarPreco(
        codigo,
        dto.precoMensal,
        req.user.id,
      ),
    };
  }
}
