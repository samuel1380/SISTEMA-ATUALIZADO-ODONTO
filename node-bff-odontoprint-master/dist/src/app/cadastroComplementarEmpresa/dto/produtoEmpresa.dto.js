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
Object.defineProperty(exports, "__esModule", { value: true });
exports.CadastroComplementarEmpresaDto = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
function parseOptionalNumber(raw) {
    const val = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw;
    if (val === '' || val === null || val === undefined) {
        return undefined;
    }
    const num = Number(val);
    return Number.isNaN(num) ? val : num;
}
class CadastroComplementarEmpresaDto {
}
exports.CadastroComplementarEmpresaDto = CadastroComplementarEmpresaDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(parseOptionalNumber),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CadastroComplementarEmpresaDto.prototype, "idCadastroComplementarEmpresa", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(parseOptionalNumber),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CadastroComplementarEmpresaDto.prototype, "idTabelaPrecoProduto", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(parseOptionalNumber),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CadastroComplementarEmpresaDto.prototype, "porcentagemDesconto", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CadastroComplementarEmpresaDto.prototype, "utilizaInterfaces", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CadastroComplementarEmpresaDto.prototype, "scannerProprio", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CadastroComplementarEmpresaDto.prototype, "diaPagamento", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CadastroComplementarEmpresaDto.prototype, "tipoPagamento", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    __metadata("design:type", Array)
], CadastroComplementarEmpresaDto.prototype, "produtos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    __metadata("design:type", Array)
], CadastroComplementarEmpresaDto.prototype, "componentes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    __metadata("design:type", Array)
], CadastroComplementarEmpresaDto.prototype, "cores", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    __metadata("design:type", Array)
], CadastroComplementarEmpresaDto.prototype, "dentistas", void 0);
//# sourceMappingURL=produtoEmpresa.dto.js.map