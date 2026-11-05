import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { PinoLogger } from 'nestjs-pino';
import {
  HttpClientConnectionError,
  HttpClientError,
  HttpClientInvalidResponseError,
  HttpClientTimeoutError,
} from '../../infrastructure/providers/http-client';
import { AppError } from '../errors/app-error';

type SafeValidationDetail = {
  field: string;
  message: string;
};

type ErrorResponse = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: SafeValidationDetail[];
  };
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {}

  catch(error: unknown, host: ArgumentsHost): FastifyReply | void {
    const context = host.switchToHttp();

    const request = context.getRequest<FastifyRequest>();
    const reply = context.getResponse<FastifyReply>();

    if (reply.sent) {
      return;
    }

    const requestId = request.id ?? 'unavailable';

    // Erros operacionais conhecidos da aplicação.
    if (error instanceof AppError) {
      const response: ErrorResponse = {
        error: {
          code: error.code,
          message: error.publicMessage,
          requestId,
        },
      };

      const safeDetails = this.sanitizeDetails(error.safeDetails);

      if (safeDetails !== undefined) {
        response.error.details = safeDetails;
      }

      return reply.status(error.statusCode).send(response);
    }

    // Timeout na comunicação com a API externa.
    if (error instanceof HttpClientTimeoutError) {
      return reply.status(HttpStatus.GATEWAY_TIMEOUT).send({
        error: {
          code: 'TIMEOUT_SERVICO_EXTERNO',
          message: 'A consulta externa excedeu o tempo limite.',
          requestId,
        },
      });
    }

    // Falha de conexão com a API externa.
    if (error instanceof HttpClientConnectionError) {
      return reply.status(HttpStatus.SERVICE_UNAVAILABLE).send({
        error: {
          code: 'SERVICO_EXTERNO_INDISPONIVEL',
          message: 'Não foi possível consultar o serviço externo.',
          requestId,
        },
      });
    }

    // Resposta inválida da API externa.
    if (error instanceof HttpClientInvalidResponseError) {
      return reply.status(HttpStatus.BAD_GATEWAY).send({
        error: {
          code: 'RESPOSTA_EXTERNA_INVALIDA',
          message: 'O serviço externo retornou uma resposta inválida.',
          requestId,
        },
      });
    }

    // A API externa respondeu com um status HTTP de erro.
    // O 404 da OpenCNPJ é convertido em CnpjNotFoundError pelo provider.
    if (error instanceof HttpClientError) {
      return reply.status(HttpStatus.BAD_GATEWAY).send({
        error: {
          code: 'ERRO_API_EXTERNA',
          message: 'Não foi possível concluir a consulta externa.',
          requestId,
        },
      });
    }

    // Exceções HTTP do NestJS.
    if (error instanceof HttpException) {
      const status = error.getStatus();

      // 404 de rota inexistente.
      if (status === HttpStatus.NOT_FOUND) {
        return reply.status(HttpStatus.NOT_FOUND).send({
          error: {
            code: 'ROTA_NAO_ENCONTRADA',
            message: 'Rota não encontrada.',
            requestId,
          },
        });
      }

      // Erros de validação.
      if (status === HttpStatus.BAD_REQUEST) {
        const details = this.extractValidationDetails(error);

        const response: ErrorResponse = {
          error: {
            code: 'VALIDACAO_FALHOU',
            message: 'Verifique os dados enviados.',
            requestId,
          },
        };

        if (details.length > 0) {
          response.error.details = details;
        }

        return reply.status(HttpStatus.BAD_REQUEST).send(response);
      }

      // Demais erros HTTP.
      return reply.status(status).send({
        error: {
          code: this.getHttpErrorCode(status),
          message: this.getHttpErrorMessage(status),
          requestId,
        },
      });
    }

    // Erros inesperados: detalhes técnicos ficam somente no logger.
    this.logger.error(
      {
        err: error,
        requestId,
      },
      'Erro inesperado',
    );

    return reply.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      error: {
        code: 'ERRO_INTERNO',
        message: 'Não foi possível concluir a operação.',
        requestId,
      },
    });
  }

  private sanitizeDetails(
    details: unknown,
  ): SafeValidationDetail[] | undefined {
    if (!Array.isArray(details)) {
      return undefined;
    }

    const sanitized = details
      .filter((item): item is Record<string, unknown> => {
        return (
          typeof item === 'object' &&
          item !== null &&
          typeof item.field === 'string' &&
          typeof item.message === 'string'
        );
      })
      .map((item) => ({
        field: item.field as string,
        message: item.message as string,
      }));

    return sanitized.length > 0 ? sanitized : undefined;
  }

  private extractValidationDetails(
    error: HttpException,
  ): SafeValidationDetail[] {
    const response = error.getResponse();

    if (!response || typeof response !== 'object') {
      return [];
    }

    const data = response as Record<string, unknown>;
    const messages = data.message;

    if (!Array.isArray(messages)) {
      return [];
    }

    return messages
      .filter((message): message is string => {
        return typeof message === 'string';
      })
      .map((message) => ({
        field: 'validation',
        message: this.sanitizeMessage(message),
      }));
  }

  private sanitizeMessage(message: string): string {
    const normalized = message.trim();

    if (
      normalized.includes('DATABASE_URL') ||
      normalized.includes('SELECT ') ||
      normalized.includes('INSERT ') ||
      normalized.includes('UPDATE ') ||
      normalized.includes('DELETE ') ||
      normalized.includes('postgresql://') ||
      normalized.includes('mysql://') ||
      normalized.includes('mongodb://')
    ) {
      return 'Valor inválido.';
    }

    return normalized;
  }

  private getHttpErrorCode(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return 'NAO_AUTENTICADO';

      case HttpStatus.FORBIDDEN:
        return 'ACESSO_NEGADO';

      case HttpStatus.CONFLICT:
        return 'CONFLITO';

      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'ENTIDADE_NAO_PROCESSAVEL';

      case HttpStatus.TOO_MANY_REQUESTS:
        return 'MUITAS_REQUISICOES';

      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'SERVICO_INDISPONIVEL';

      case HttpStatus.GATEWAY_TIMEOUT:
        return 'TIMEOUT_SERVICO_EXTERNO';

      default:
        return 'REQUISICAO_INVALIDA';
    }
  }

  private getHttpErrorMessage(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return 'Autenticação necessária.';

      case HttpStatus.FORBIDDEN:
        return 'Você não possui permissão para realizar esta operação.';

      case HttpStatus.CONFLICT:
        return 'A operação não pôde ser concluída devido a um conflito.';

      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'Os dados enviados não puderam ser processados.';

      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Muitas requisições. Tente novamente mais tarde.';

      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Serviço temporariamente indisponível.';

      case HttpStatus.GATEWAY_TIMEOUT:
        return 'O serviço externo demorou demais para responder.';

      default:
        return 'Verifique os dados enviados.';
    }
  }
}
