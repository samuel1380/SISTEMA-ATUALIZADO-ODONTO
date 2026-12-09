"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdemServicoService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const ordemServico_entity_1 = require("../domain/ordemServico.entity");
let OrdemServicoService = class OrdemServicoService {
    constructor(ordemServicoRepository) {
        this.ordemServicoRepository = ordemServicoRepository;
    }
    async buscarPorIdTrabalhos(idTrabalhos) {
        const idsUnicos = [...new Set(idTrabalhos.filter((id) => id != null))];
        if (idsUnicos.length === 0)
            return [];
        const resultado = [];
        const CHUNK_SIZE = 500;
        for (let i = 0; i < idsUnicos.length; i += CHUNK_SIZE) {
            const chunk = idsUnicos.slice(i, i + CHUNK_SIZE);
            const ordens = await this.ordemServicoRepository
                .createQueryBuilder('os')
                .leftJoinAndSelect('os.itens', 'itens')
                .where('os.idTrabalho IN (:...ids)', { ids: chunk })
                .getMany();
            resultado.push(...ordens);
        }
        return resultado;
    }
    async cadastrar(currentUser, ordensServico) {
        return this.ordemServicoRepository.save(ordensServico);
    }
    async buscarAtivos() {
        return this.ordemServicoRepository.find({ where: { ativo: true } });
    }
    async editar(idOrdemServico, ordemServicoDto) {
        const result = await this.ordemServicoRepository.update(idOrdemServico, ordemServicoDto);
        if (result.affected === 0) {
            throw new common_1.NotFoundException(`Ordem de Serviço com ID ${idOrdemServico} não encontrada.`);
        }
    }
    async buscarPorId(idOrdemServico) {
        return this.ordemServicoRepository.findOne({ where: { idOrdemServico } });
    }
    async buscarPorIdTrabalho(idTrabalho) {
        return this.ordemServicoRepository.findOne({ where: { idTrabalho } });
    }
};
exports.OrdemServicoService = OrdemServicoService;
exports.OrdemServicoService = OrdemServicoService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(ordemServico_entity_1.OrdemServico)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], OrdemServicoService);
//# sourceMappingURL=ordemServico.service.js.map