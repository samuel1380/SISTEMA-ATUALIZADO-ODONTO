import { Between, Connection, In, Repository, Raw } from "typeorm";
import { StatusTrabalho, Trabalho } from "../domain/trabalho.entity";
import { InjectRepository } from "@nestjs/typeorm";

export class TrabalhoRepository {

  constructor(
    @InjectRepository(Trabalho)
    private readonly trabalhoRepository: Repository<Trabalho>
  ) { }
  
  async buscarTrabalhosDaEmpresa(idEmpresa: number, status: StatusTrabalho[], incluirOcultos = false) {
    const where: any = {
      idEmpresa,
      ativo: true,
      status: In(status)
    };

    if (!incluirOcultos) {
      where.ocultoConcluido = Raw(alias => `(${alias} IS NULL OR ${alias} = 0)`);
    }

    return this.trabalhoRepository.find({
      where,
      order: {
        ordem: "ASC",
        idTrabalho: "ASC",
      }
    });
  }

  async pesquisarTrabalhos(termo: string, idEmpresa?: number) {
    if (!termo || !termo.trim()) {
      return [];
    }

    const tLimpo = termo.trim();
    const termoLike = `%${tLimpo}%`;
    const numeroLimpo = tLimpo.replace(/[^0-9]/g, '');
    const isNumero = numeroLimpo.length > 0 && (tLimpo.startsWith('#') || /^\d+$/.test(tLimpo));
    const idNumero = isNumero ? parseInt(numeroLimpo, 10) : null;

    const qb = this.trabalhoRepository.createQueryBuilder('trabalho')
      .leftJoinAndSelect('trabalho.paciente', 'paciente')
      .leftJoinAndSelect('trabalho.empresa', 'empresa')
      .leftJoinAndSelect('trabalho.dentista', 'dentista')
      .where('trabalho.ativo = true');

    if (idEmpresa) {
      qb.andWhere('trabalho.idEmpresa = :idEmpresa', { idEmpresa });
    }

    if (idNumero) {
      qb.andWhere(
        '(trabalho.idTrabalho = :idNumero OR trabalho.nomePaciente LIKE :termoLike OR paciente.nome LIKE :termoLike OR trabalho.nomeEmpresa LIKE :termoLike OR empresa.nome LIKE :termoLike OR empresa.razaoSocial LIKE :termoLike OR dentista.nome LIKE :termoLike OR trabalho.descricaoTrabalho LIKE :termoLike)',
        { idNumero, termoLike }
      );
    } else {
      qb.andWhere(
        '(trabalho.nomePaciente LIKE :termoLike OR paciente.nome LIKE :termoLike OR trabalho.nomeEmpresa LIKE :termoLike OR empresa.nome LIKE :termoLike OR empresa.razaoSocial LIKE :termoLike OR dentista.nome LIKE :termoLike OR trabalho.descricaoTrabalho LIKE :termoLike)',
        { termoLike }
      );
    }

    qb.orderBy('trabalho.idTrabalho', 'DESC').take(25);

    return qb.getMany();
  }

  async buscarTrabalhosConcluidos(status: StatusTrabalho[], idEmpresa?: number, dataInicio?: string, dataFim?: string, incluirOcultos = false) {
    const where: any = {
      ativo: true,
      status: In(status),
    };

    if (idEmpresa && !Number.isNaN(idEmpresa) && idEmpresa > 0) {
      where.idEmpresa = idEmpresa;
    }

    if (dataInicio && dataFim) {
      const inicioDate = new Date(dataInicio);
      const fimDate = new Date(dataFim);
      if (!Number.isNaN(inicioDate.getTime()) && !Number.isNaN(fimDate.getTime())) {
        where.dataConclusao = Between(this.getInicioDia(inicioDate), this.getFimDia(fimDate));
      }
    }

    if (!incluirOcultos) {
      where.ocultoConcluido = Raw(alias => `(${alias} IS NULL OR ${alias} = 0)`);
    }

    return this.trabalhoRepository.find({
      where,
      order: {
        ordem: "ASC",
        idTrabalho: "ASC",
      }
    });
  }

  async buscarRelatorio(idEmpresa: number, status: StatusTrabalho[], dataInicio: string, dataFim: string) {
    let buscaDataInclusao;
    let buscaDataConclusao;

    if (status.includes(StatusTrabalho.ENVIADO) || status.includes(StatusTrabalho.ENVIADO_PROVA) || status.includes(StatusTrabalho.PAGAMENTO_RECEBIDO)) {
      buscaDataConclusao = true
    } else if (!status.includes(StatusTrabalho.ENVIADO) && !status.includes(StatusTrabalho.ENVIADO_PROVA) && !status.includes(StatusTrabalho.PAGAMENTO_RECEBIDO)) {
      buscaDataInclusao = true
    } else {
      buscaDataConclusao = true;
      buscaDataInclusao = true;
    }

    const dataInicioDate = this.getInicioDia(new Date(dataInicio));
    const dataFimDate = this.getFimDia(new Date(dataFim));
    
    const where = {
      ativo: 1,
      status: In(status),
      dataConclusao: Between(dataInicioDate, dataFimDate), 
    } as any;

    const where2 = {
      ativo: 1,
      status: In(status),
      dataInclusao: Between(dataInicioDate, dataFimDate),
    } as any;

    if (idEmpresa != -1)  {
      if (buscaDataConclusao) {
        where.idEmpresa = idEmpresa;
      }
      if (buscaDataInclusao) {
        where2.idEmpresa = idEmpresa;
      }
    }

    const whereBase = [];

    if (buscaDataConclusao) {
      whereBase.push(where);
    }
    if (buscaDataInclusao) {
      whereBase.push(where2);
    }

    return this.trabalhoRepository.find({
      where: whereBase,
      order: {
        ordem: "ASC",
        idTrabalho: "ASC",
      }
    });
  }

  getInicioDia(data: Date)  {
    const inicio = new Date(data);
    inicio.setHours(0, 0, 0, 0); // 00:00:00.000
    return inicio;
  }

  getFimDia(data: Date) {
    const fim = new Date(data);
    fim.setHours(23, 59, 59, 999);
    return fim;
  }

  async buscarTrabalhos(status: StatusTrabalho[], incluirOcultos = false) {
    const statusArray = Array.isArray(status) ? status : [status];
    const where: any = {
      ativo: true,
      status: In(statusArray)
    };

    if (!incluirOcultos) {
      where.ocultoConcluido = Raw(alias => `(${alias} IS NULL OR ${alias} = 0)`);
    }

    return this.trabalhoRepository.find({
      where,
      order: {
        ordem: "ASC",
        idTrabalho: "ASC",
      }
    });
  }

  async buscarProdutoPorId(idTrabalho: number) {
    return this.trabalhoRepository.findOne({
      where: { idTrabalho },
      relations: ['trabalhoMotivos', 'trabalhoMotivos.motivo'],
    });
  }

  async buscarProdutoPorIdComRelacoes(idTrabalho: number) {
    return this.trabalhoRepository.findOne({
      where: { idTrabalho },
      relations: [
        'servicos',
        'servicos.elementos',
        'componentes',
        'componentes.componente',
        'trabalhoMotivos',
        'trabalhoMotivos.motivo',
      ]
    });
  }

  /** Busca vários trabalhos com relações em uma única query (uso em recálculo em lote). */
  async buscarProdutosPorIdsComRelacoes(idsTrabalhos: number[]) {
    if (idsTrabalhos.length === 0) return [];
    return this.trabalhoRepository.find({
      where: { idTrabalho: In(idsTrabalhos) },
      relations: [
        'servicos',
        'servicos.elementos',
        'componentes',
        'componentes.componente',
        'trabalhoMotivos',
        'trabalhoMotivos.motivo',
      ]
    });
  }

  async salvaTrabalho(trabalho: Trabalho) {
    return this.trabalhoRepository.save(trabalho);
  }

  async atualizaTrabalho(trabalhoId: number, trabalho: Trabalho) {
    return this.trabalhoRepository.update(trabalhoId, trabalho);
  }

  async buscarTrabalhosPendentesPorIdEmpresa(idEmpresa: number) {
    return await this.trabalhoRepository.find({ where: { idEmpresa: idEmpresa, status: StatusTrabalho.PENDENTE }, order: { ordem: 'ASC' } });
  }

  async buscarTrabalhosPendentes() {
    return await this.trabalhoRepository.find({
      where: { status: StatusTrabalho.PENDENTE },
      order: { ordem: 'ASC', idTrabalho: 'ASC' },
    });
  }

  /** Busca apenas IDs de trabalhos ativos/não finalizados nos status informados que ainda não possuem fatura vinculada. */
  async buscarIdsTrabalhosSemFatura(status: StatusTrabalho[]): Promise<number[]> {
    if (!status || status.length === 0) return [];
    const rows = await this.trabalhoRepository
      .createQueryBuilder('t')
      .select('t.idTrabalho', 'idTrabalho')
      .leftJoin('t.ordemServico', 'os')
      .where('t.ativo = :ativo', { ativo: true })
      .andWhere('(t.finalizado IS NULL OR t.finalizado = 0)')
      .andWhere('t.status IN (:...status)', { status })
      .andWhere('(os.idOrdemServico IS NULL OR os.idFatura IS NULL)')
      .getRawMany<{ idTrabalho: number }>();

    return rows
      .map((r) => Number(r.idTrabalho))
      .filter((id) => !Number.isNaN(id) && id > 0);
  }

  async atualizaOrdem(idTrabalho: number, ordem: number) {
    return this.trabalhoRepository.update(idTrabalho, { ordem });
  }

  async buscaUltimoId() {
    return await this.trabalhoRepository.query('select MAX(ordem) as ordem from TbTrabalho limit 1');
  }

  async buscarTrabalhosDashboard(dataInicio: string, dataFim: string) {
    const dataInicioDate = this.getInicioDia(new Date(dataInicio));
    const dataFimDate = this.getFimDia(new Date(dataFim));

    return this.trabalhoRepository.find({
      where: {
        ativo: true,
        dataInclusao: Between(dataInicioDate, dataFimDate)
      },
      relations: ['empresa', 'trabalhoMotivos', 'trabalhoMotivos.motivo'],
    });
  }
}
