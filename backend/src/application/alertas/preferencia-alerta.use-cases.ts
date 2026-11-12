import { FrequenciaAlerta } from '../../domain/enums';
import type { PreferenciaAlertaRepository } from '../../domain/repositories/preferencia-alerta.repository';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import {
  buscarEmpresaDoUsuario,
  garantirAcessoLiberado,
  garantirPlanoEmpresa,
  type PlanoEmpresaAtivo,
} from './empresa-do-usuario';

export type PreferenciaAlertaOutput = {
  ativo: boolean;
  frequencia: FrequenciaAlerta;
  /** Sem o código IBGE do município da empresa não há novidades por município. */
  municipioConfigurado: boolean;
};

export type ConsultarPreferenciaAlertaInput = {
  usuarioId: string;
};

export type AtualizarPreferenciaAlertaInput = {
  usuarioId: string;
  ativo: boolean;
  frequencia: FrequenciaAlerta;
};

export class ConsultarPreferenciaAlertaUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly preferencias: PreferenciaAlertaRepository,
  ) {}

  async execute(
    input: ConsultarPreferenciaAlertaInput,
  ): Promise<PreferenciaAlertaOutput> {
    const empresa = await buscarEmpresaDoUsuario(
      this.unitOfWork,
      input.usuarioId,
    );

    const preferencia = await this.preferencias.buscarPorEmpresa(empresa.id);

    // Sem linha, vale o padrão: alertas desligados (opt-in).
    return {
      ativo: preferencia?.ativo ?? false,
      frequencia: preferencia?.frequencia ?? FrequenciaAlerta.DIARIA,
      municipioConfigurado: empresa.codigoMunicipio !== null,
    };
  }
}

export class AtualizarPreferenciaAlertaUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly preferencias: PreferenciaAlertaRepository,
    private readonly planoAtivo: PlanoEmpresaAtivo,
    private readonly agora: () => Date = () => new Date(),
  ) {}

  async execute(
    input: AtualizarPreferenciaAlertaInput,
  ): Promise<PreferenciaAlertaOutput> {
    const empresa = await buscarEmpresaDoUsuario(
      this.unitOfWork,
      input.usuarioId,
    );

    // Desligar é sempre permitido; ligar exige acesso liberado e o plano Empresa.
    if (input.ativo) {
      garantirAcessoLiberado(empresa);
      await garantirPlanoEmpresa(this.planoAtivo, input.usuarioId);
    }

    // Lido antes de salvar: depois disso o registro já reflete o novo estado.
    const estavaLigada =
      (await this.preferencias.buscarPorEmpresa(empresa.id))?.ativo ?? false;

    const salva = await this.preferencias.salvar({
      empresaId: empresa.id,
      ativo: input.ativo,
      frequencia: input.frequencia,
    });

    // Ao ligar (de desligado ou inexistente), o resumo só traz o que for publicado dali
    // em diante. Se esta gravação falhar, o corte fica nulo e vale a janela de segurança.
    if (input.ativo && !estavaLigada) {
      await this.preferencias.registrarResumoEm(empresa.id, this.agora());
    }

    return {
      ativo: salva.ativo,
      frequencia: salva.frequencia,
      municipioConfigurado: empresa.codigoMunicipio !== null,
    };
  }
}
