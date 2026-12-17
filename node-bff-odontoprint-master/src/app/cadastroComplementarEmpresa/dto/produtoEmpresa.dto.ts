import { IsAlphanumeric, IsArray, IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { ComponenteEmpresaDto } from '../../componenteEmpresa/dto/componenteEmpresa.dto';
import { CorEmpresaDto } from '../../corEmpresa/dto/corEmpresa.dto';
import { DentistaDto } from '../../dentista/dto/dentista.dto';
import { ProdutoEmpresaDto } from '../../produtosEmpresa/dto/produtosEmpresa.dto';

function parseOptionalNumber(raw: any) {
  const val = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw;
  if (val === '' || val === null || val === undefined) {
    return undefined;
  }
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}

export class CadastroComplementarEmpresaDto {

  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber()
  idCadastroComplementarEmpresa?: number;

  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber()
  idTabelaPrecoProduto?: number;

  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber()
  porcentagemDesconto?: number;

  @IsOptional()
  @IsBoolean()
  utilizaInterfaces?: boolean;

  @IsOptional()
  @IsBoolean()
  scannerProprio?: boolean;

  @IsOptional()
  @IsNumber()
  diaPagamento?: number;

  @IsOptional()
  @IsString()
  tipoPagamento?: string;

  @IsOptional()
  @IsArray()
  produtos: ProdutoEmpresaDto[]

  @IsOptional()
  @IsArray()
  componentes: ComponenteEmpresaDto[]

  @IsOptional()
  @IsArray()
  cores: CorEmpresaDto[]
  
  @IsOptional()
  @IsArray()
  dentistas: DentistaDto[]
  
}
