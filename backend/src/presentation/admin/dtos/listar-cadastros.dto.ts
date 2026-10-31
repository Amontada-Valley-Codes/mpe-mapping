import { Type } from 'class-transformer';
import {
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

import { StatusCadastro } from '../../../domain/enums';

export class ListarCadastrosDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    pagina = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limite = 10;

    @IsOptional()
    @IsString()
    status?: StatusCadastro;

    @IsOptional()
    @IsString()
    busca?: string;
}