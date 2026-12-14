'use strict';

/**
 * Unificação segura e idempotente das 18 faturas abertas duplicadas de Novembro/2026
 * geradas na virada 30/11 -> 01/12 pelo bug antigo de comparação de dataFim.
 *
 * Modos:
 *   node scripts/unificar_18_duplicatas_nov2026.js            -> --dry-run (somente leitura)
 *   node scripts/unificar_18_duplicatas_nov2026.js --apply    -> backup mysqldump + transação por par + conferência
 *   node scripts/unificar_18_duplicatas_nov2026.js --apply --skip-backup -> pula mysqldump (use só se já fez dump)
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PARES_APROVADOS = [
  { idEmpresa: 6, idPrincipal: 724, idDuplicata: 1427 },
  { idEmpresa: 13, idPrincipal: 731, idDuplicata: 1436 },
  { idEmpresa: 17, idPrincipal: 1409, idDuplicata: 1425 },
  { idEmpresa: 22, idPrincipal: 712, idDuplicata: 1426 },
  { idEmpresa: 24, idPrincipal: 704, idDuplicata: 1430 },
  { idEmpresa: 26, idPrincipal: 1407, idDuplicata: 1434 },
  { idEmpresa: 44, idPrincipal: 732, idDuplicata: 1437 },
  { idEmpresa: 48, idPrincipal: 722, idDuplicata: 1438 },
  { idEmpresa: 51, idPrincipal: 708, idDuplicata: 1442 },
  { idEmpresa: 61, idPrincipal: 729, idDuplicata: 1439 },
  { idEmpresa: 63, idPrincipal: 735, idDuplicata: 1440 },
  { idEmpresa: 70, idPrincipal: 723, idDuplicata: 1432 },
  { idEmpresa: 80, idPrincipal: 714, idDuplicata: 1431 },
  { idEmpresa: 86, idPrincipal: 720, idDuplicata: 1435 },
  { idEmpresa: 88, idPrincipal: 709, idDuplicata: 1428 },
  { idEmpresa: 90, idPrincipal: 730, idDuplicata: 1433 },
  { idEmpresa: 100, idPrincipal: 749, idDuplicata: 1429 },
  { idEmpresa: 103, idPrincipal: 1416, idDuplicata: 1441 },
];

const STATUS_EDITAVEIS = new Set(['ABERTA', 'AGUARDANDO_DEVOLUCAO']);

function pad2(n) {
  return String(n).padStart(2, '0');
}

function fmt(v) {
  return Number(v || 0).toFixed(2);
}

function resolveBffRoot() {
  const ec2DeployDir = '/home/ubuntu/node-bff-odontoprint';
  if (fs.existsSync(path.join(ec2DeployDir, 'node_modules/mysql2'))) {
    return ec2DeployDir;
  }
  return path.resolve(__dirname, '..');
}

function requireMysql(bffRoot) {
  const resolved = require.resolve('mysql2/promise', {
    paths: [bffRoot, path.join(bffRoot, 'node_modules'), path.resolve(__dirname, '../node_modules'), __dirname],
  });
  return require(resolved);
}

function parseDotEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function loadDbConfig(bffRoot) {
  const merged = {
    ...parseDotEnvFile(path.resolve(__dirname, '../.env')),
    ...parseDotEnvFile(path.join(bffRoot, '.env')),
    ...parseDotEnvFile(path.join(bffRoot, 'dist/src/.env')),
    ...parseDotEnvFile('/home/ubuntu/node-bff-odontoprint/.env'),
  };

  const host =
    process.env.DATABASE_HOST && process.env.DATABASE_HOST !== 'localhost'
      ? process.env.DATABASE_HOST
      : merged.DATABASE_HOST && merged.DATABASE_HOST !== 'localhost'
        ? merged.DATABASE_HOST
        : 'db.labodontoprint.com.br';
  const port = parseInt(process.env.DATABASE_PORT || merged.DATABASE_PORT || '3306', 10);
  const user =
    process.env.DATABASE_USERNAME && process.env.DATABASE_USERNAME !== 'odontoprint'
      ? process.env.DATABASE_USERNAME
      : merged.DATABASE_USERNAME || 'admin';
  const password =
    process.env.DATABASE_PASSWORD && process.env.DATABASE_PASSWORD !== '123456'
      ? process.env.DATABASE_PASSWORD
      : merged.DATABASE_PASSWORD || 'FAZUFpLv5NX5XMRsTTxnbJXj624bvYuH';
  const database = process.env.DATABASE_NAME || merged.DATABASE_NAME || 'odontoprint_db';

  return { host, port, user, password, database };
}

function createBackupDump(dbConfig) {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    pad2(now.getMonth() + 1),
    pad2(now.getDate()),
    '_',
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join('');

  const backupDirs = ['/home/ubuntu/backups', '/tmp', process.cwd()];
  let targetDir = '/tmp';
  for (const d of backupDirs) {
    try {
      fs.mkdirSync(d, { recursive: true });
      fs.accessSync(d, fs.constants.W_OK);
      targetDir = d;
      break;
    } catch (_) {
      // fallback
    }
  }

  const backupPath = path.join(targetDir, `backup_pre_unificacao_nov2026_${stamp}.sql`);
  const tables = [
    'TbFinanceiroFatura',
    'TbOrdemServico',
    'TbOrdemServicoItem',
    'TbTrabalho',
    'TbFinanceiroLancamento',
    'TbFinanceiroParcela',
    'TbDevolucaoComponente',
    'TbFaturaDevolucaoItem',
  ];

  console.log(`Executando mysqldump de segurança para: ${backupPath}`);
  const sqlDump = execFileSync(
    'mysqldump',
    [
      '-h', dbConfig.host,
      '-P', String(dbConfig.port),
      '-u', dbConfig.user,
      '--single-transaction',
      '--quick',
      '--routines',
      '--triggers',
      '--set-gtid-purged=OFF',
      dbConfig.database,
      ...tables,
    ],
    {
      env: { ...process.env, MYSQL_PWD: dbConfig.password },
      maxBuffer: 200 * 1024 * 1024,
    },
  );

  fs.writeFileSync(backupPath, sqlDump);
  const stat = fs.statSync(backupPath);
  if (!stat.size || stat.size < 10000) {
    throw new Error(`Backup gerado suspeito (${stat.size} bytes). Abortando.`);
  }
  console.log(`Backup concluído com sucesso (${(stat.size / (1024 * 1024)).toFixed(2)} MB): ${backupPath}`);
  return backupPath;
}

async function fetchNovSnapshot(conn) {
  const [rows] = await conn.query(`
    SELECT
      COUNT(*) AS qtd_faturas,
      COALESCE(SUM(valorTotal), 0) AS total_nov
    FROM TbFinanceiroFatura
    WHERE DATE_FORMAT(dataInicio, '%Y-%m') = '2026-11'
      AND status != 'CANCELADA'
  `);
  return {
    qtd: Number(rows[0]?.qtd_faturas || 0),
    total: Number(rows[0]?.total_nov || 0),
  };
}

async function inspecionarPar(conn, par, forUpdate = false) {
  const lockSql = forUpdate ? ' FOR UPDATE' : '';
  const [rows] = await conn.query(
    `SELECT
       f.idFatura, f.idEmpresa, LEFT(COALESCE(e.nome, ''), 26) AS clinica,
       f.idFaturaOriginal, DATE_FORMAT(f.dataInicio, '%Y-%m') AS mes,
       f.status, f.valorTotalBruto, f.desconto, f.descontoDevolucao,
       f.valorTotal, f.valorPago, f.anotacoes
     FROM TbFinanceiroFatura f
     LEFT JOIN TbEmpresa e ON e.idEmpresa = f.idEmpresa
     WHERE f.idFatura IN (?, ?)
     ORDER BY f.idFatura ASC${lockSql}`,
    [par.idPrincipal, par.idDuplicata],
  );

  const principal = rows.find((r) => Number(r.idFatura) === par.idPrincipal) || null;
  const duplicata = rows.find((r) => Number(r.idFatura) === par.idDuplicata) || null;

  if (!duplicata) {
    return { status: 'JA_UNIFICADA', motivo: 'Duplicata já removida', principal, duplicata };
  }
  if (!principal) {
    return { status: 'BLOQUEADO', motivo: `Principal #${par.idPrincipal} não encontrada`, principal, duplicata };
  }
  if (Number(principal.idEmpresa) !== par.idEmpresa || Number(duplicata.idEmpresa) !== par.idEmpresa) {
    return { status: 'BLOQUEADO', motivo: 'Empresa divergente da lista aprovada', principal, duplicata };
  }
  if (principal.mes !== '2026-11' || duplicata.mes !== '2026-11') {
    return { status: 'BLOQUEADO', motivo: `Competência fora de 2026-11 (${principal.mes} / ${duplicata.mes})`, principal, duplicata };
  }
  if (!STATUS_EDITAVEIS.has(principal.status)) {
    return { status: 'BLOQUEADO', motivo: `Principal #${par.idPrincipal} está ${principal.status}`, principal, duplicata };
  }
  if (!STATUS_EDITAVEIS.has(duplicata.status)) {
    return { status: 'BLOQUEADO', motivo: `Duplicata #${par.idDuplicata} está ${duplicata.status}`, principal, duplicata };
  }
  if (duplicata.idFaturaOriginal != null) {
    return { status: 'BLOQUEADO', motivo: `Duplicata #${par.idDuplicata} possui idFaturaOriginal=${duplicata.idFaturaOriginal}`, principal, duplicata };
  }
  if (Number(duplicata.valorPago || 0) > 0) {
    return { status: 'BLOQUEADO', motivo: `Duplicata #${par.idDuplicata} possui valorPago=${fmt(duplicata.valorPago)}`, principal, duplicata };
  }

  const [[contagens]] = await conn.query(
    `SELECT
       (SELECT COUNT(*) FROM TbOrdemServico WHERE idFatura = ?) AS os_dup,
       (SELECT COUNT(*) FROM TbFinanceiroLancamento WHERE idFatura = ? AND status != 'CANCELADO') AS lanc_dup,
       (SELECT COUNT(*) FROM TbDevolucaoComponente WHERE idFatura = ?) AS dev_dup,
       (SELECT COUNT(*) FROM TbFaturaDevolucaoItem WHERE idFatura = ?) AS dev_item_dup`,
    [par.idDuplicata, par.idDuplicata, par.idDuplicata, par.idDuplicata],
  );

  if (Number(contagens.lanc_dup || 0) > 0) {
    return { status: 'BLOQUEADO', motivo: `Duplicata #${par.idDuplicata} possui ${contagens.lanc_dup} lançamento(s) ativo(s)`, principal, duplicata, contagens };
  }

  return { status: 'ELEGIVEL', motivo: 'OK', principal, duplicata, contagens };
}

async function unificarPar(conn, par) {
  await conn.beginTransaction();
  try {
    const check = await inspecionarPar(conn, par, true);
    if (check.status !== 'ELEGIVEL') {
      await conn.rollback();
      return {
        par: `#${par.idPrincipal}+#${par.idDuplicata}`,
        clinica: check.principal?.clinica || check.duplicata?.clinica || `Emp ${par.idEmpresa}`,
        acao: check.status,
        detalhe: check.motivo,
      };
    }

    const { principal, duplicata, contagens } = check;

    // 1. Mover OSs da duplicata para a principal
    await conn.query(
      `UPDATE TbOrdemServico SET idFatura = ? WHERE idFatura = ?`,
      [par.idPrincipal, par.idDuplicata],
    );

    // 2. Mover devoluções de componente (físicas e de desconto financeiro, ex: #1436 Doctus)
    await conn.query(
      `UPDATE TbFaturaDevolucaoItem SET idFatura = ? WHERE idFatura = ?`,
      [par.idPrincipal, par.idDuplicata],
    );
    await conn.query(
      `UPDATE TbDevolucaoComponente SET idFatura = ? WHERE idFatura = ?`,
      [par.idPrincipal, par.idDuplicata],
    );

    // 3. Recalcular totais da principal diretamente dos itens faturáveis ativos
    const [[brutoRow]] = await conn.query(
      `SELECT COALESCE(SUM(i.valor * GREATEST(0, i.quantidade - COALESCE(i.quantidadeDevolvida, 0))), 0) AS bruto
       FROM TbOrdemServicoItem i
       INNER JOIN TbOrdemServico os ON os.idOrdemServico = i.idOrdemServico
       INNER JOIN TbTrabalho t ON t.idTrabalho = os.idTrabalho
       WHERE os.idFatura = ?
         AND t.status IN ('ENVIADO', 'ENVIADO_PROVA', 'PAGAMENTO_RECEBIDO')
         AND i.status != 'DEVOLVIDO'`,
      [par.idPrincipal],
    );

    const [[devItemRow]] = await conn.query(
      `SELECT COALESCE(SUM(quantidade * valorUnitario), 0) AS soma_dev_itens, COUNT(*) AS qtd_dev_itens
       FROM TbFaturaDevolucaoItem
       WHERE idFatura = ?`,
      [par.idPrincipal],
    );

    const [[devPendRow]] = await conn.query(
      `SELECT COUNT(*) AS qtd_pend
       FROM TbDevolucaoComponente
       WHERE idFatura = ? AND status = 'PENDENTE'`,
      [par.idPrincipal],
    );

    const novoBruto = Number(brutoRow?.bruto || 0);
    const novoDesconto = Number(principal.desconto || 0) + Number(duplicata.desconto || 0);
    const novoDescDev =
      Number(devItemRow?.qtd_dev_itens || 0) > 0
        ? Number(devItemRow.soma_dev_itens || 0)
        : Number(principal.descontoDevolucao || 0) + Number(duplicata.descontoDevolucao || 0);
    const novoValorTotal = Math.max(0, novoBruto - novoDesconto - novoDescDev);

    let novoStatus = principal.status;
    if (Number(devPendRow?.qtd_pend || 0) > 0) {
      novoStatus = 'AGUARDANDO_DEVOLUCAO';
    } else if (Number(principal.valorPago || 0) > 0) {
      novoStatus = novoValorTotal > 0 && Number(principal.valorPago) >= novoValorTotal - 0.01 ? 'PAGA' : 'PAGA_PARCIALMENTE';
    } else {
      novoStatus = 'ABERTA';
    }

    const anotDup = (duplicata.anotacoes || '').trim();
    const anotPrinc = (principal.anotacoes || '').trim();
    const novasAnotacoes = anotDup
      ? anotPrinc
        ? `${anotPrinc}\n[Unificação #${par.idDuplicata}]: ${anotDup}`
        : `[Unificação #${par.idDuplicata}]: ${anotDup}`
      : principal.anotacoes;

    await conn.query(
      `UPDATE TbFinanceiroFatura
       SET valorTotalBruto = ?,
           desconto = ?,
           descontoDevolucao = ?,
           valorTotal = ?,
           status = ?,
           anotacoes = ?
       WHERE idFatura = ?`,
      [novoBruto, novoDesconto, novoDescDev, novoValorTotal, novoStatus, novasAnotacoes, par.idPrincipal],
    );

    // 4. Garantir que a duplicata está 100% vazia antes de excluir
    const [[posCheck]] = await conn.query(
      `SELECT
         (SELECT COUNT(*) FROM TbOrdemServico WHERE idFatura = ?) AS os_rest,
         (SELECT COUNT(*) FROM TbFinanceiroLancamento WHERE idFatura = ? AND status != 'CANCELADO') AS lanc_rest,
         (SELECT COUNT(*) FROM TbDevolucaoComponente WHERE idFatura = ?) AS dev_rest,
         (SELECT COUNT(*) FROM TbFaturaDevolucaoItem WHERE idFatura = ?) AS dev_item_rest`,
      [par.idDuplicata, par.idDuplicata, par.idDuplicata, par.idDuplicata],
    );

    if (
      Number(posCheck.os_rest) > 0 ||
      Number(posCheck.lanc_rest) > 0 ||
      Number(posCheck.dev_rest) > 0 ||
      Number(posCheck.dev_item_rest) > 0
    ) {
      throw new Error(`Duplicata #${par.idDuplicata} ainda possui vínculos após migração (${JSON.stringify(posCheck)}).`);
    }

    await conn.query(
      `UPDATE TbFinanceiroLancamento SET idFatura = NULL WHERE idFatura = ? AND status = 'CANCELADO'`,
      [par.idDuplicata],
    );
    await conn.query(
      `UPDATE TbFinanceiroFatura SET idFaturaOriginal = NULL WHERE idFaturaOriginal = ?`,
      [par.idDuplicata],
    );
    await conn.query(`DELETE FROM TbFinanceiroFatura WHERE idFatura = ?`, [par.idDuplicata]);

    await conn.commit();

    return {
      par: `#${par.idPrincipal}+#${par.idDuplicata}`,
      clinica: principal.clinica,
      acao: 'UNIFICADA',
      os_movidas: Number(contagens.os_dup || 0),
      dev_movidas: Number(contagens.dev_dup || 0) + Number(contagens.dev_item_dup || 0),
      antes: `${fmt(principal.valorTotal)} + ${fmt(duplicata.valorTotal)}`,
      depois: fmt(novoValorTotal),
      status: novoStatus,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');
  const skipBackup = args.has('--skip-backup');

  const bffRoot = resolveBffRoot();
  const dbConfig = loadDbConfig(bffRoot);
  const mysql = requireMysql(bffRoot);

  const conn = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    charset: 'utf8mb4',
  });

  try {
    const snapAntes = await fetchNovSnapshot(conn);
    console.log('========================================================================');
    console.log(`UNIFICAÇÃO DAS 18 DUPLICATAS DE NOVEMBRO/2026 — MODO: ${apply ? '--apply (EXECUÇÃO)' : '--dry-run (SIMULAÇÃO)'}`);
    console.log('========================================================================');
    console.log(`Novembro/2026 ANTES: ${snapAntes.qtd} faturas | Total DRE = R$ ${fmt(snapAntes.total)}\n`);

    if (!apply) {
      const preview = [];
      for (const par of PARES_APROVADOS) {
        const res = await inspecionarPar(conn, par, false);
        preview.push({
          emp: par.idEmpresa,
          clinica: res.principal?.clinica || res.duplicata?.clinica || '-',
          principal: `#${par.idPrincipal}(${res.principal ? fmt(res.principal.valorTotal) : '-'})`,
          duplicata: `#${par.idDuplicata}(${res.duplicata ? fmt(res.duplicata.valorTotal) : 'AUSENTE'})`,
          soma_prevista:
            res.principal && res.duplicata
              ? fmt(Number(res.principal.valorTotal || 0) + Number(res.duplicata.valorTotal || 0))
              : res.principal
                ? fmt(res.principal.valorTotal)
                : '-',
          os_dup: res.contagens?.os_dup ?? 0,
          dev_dup: (res.contagens?.dev_dup ?? 0) + (res.contagens?.dev_item_dup ?? 0),
          situacao: res.status,
          motivo: res.motivo,
        });
      }
      console.table(preview);
      console.log('\nPara aplicar com backup automático:');
      console.log('  node node-bff-odontoprint-master/scripts/unificar_18_duplicatas_nov2026.js --apply');
      return;
    }

    if (!skipBackup) {
      createBackupDump(dbConfig);
    } else {
      console.log('AVISO: --skip-backup informado, pulando mysqldump.');
    }

    const resultados = [];
    for (const par of PARES_APROVADOS) {
      const r = await unificarPar(conn, par);
      resultados.push(r);
    }
    console.log('\n=== RESULTADO DA UNIFICAÇÃO ===');
    console.table(resultados);

    const snapDepois = await fetchNovSnapshot(conn);
    const delta = snapDepois.total - snapAntes.total;
    console.log(`\nNovembro/2026 ANTES : ${snapAntes.qtd} faturas | Total DRE = R$ ${fmt(snapAntes.total)}`);
    console.log(`Novembro/2026 DEPOIS: ${snapDepois.qtd} faturas | Total DRE = R$ ${fmt(snapDepois.total)}`);
    console.log(`Diferença total (delta): R$ ${fmt(delta)}`);

    console.log('\n=== CONFERÊNCIA PÓS-EXECUÇÃO: DUPLICADAS RESTANTES EM NOV/DEZ 2026 ===');
    const [dupsRest] = await conn.query(`
      SELECT f.idEmpresa, LEFT(COALESCE(MAX(e.nome), ''), 24) AS clinica,
             DATE_FORMAT(f.dataInicio, '%Y-%m') AS mes, COUNT(*) AS qtd,
             GROUP_CONCAT(CONCAT('#', f.idFatura, '(', f.status, ',R$', f.valorTotal, ')') ORDER BY f.idFatura SEPARATOR ' | ') AS faturas
      FROM TbFinanceiroFatura f
      LEFT JOIN TbEmpresa e ON e.idEmpresa = f.idEmpresa
      WHERE f.dataInicio >= '2026-11-01' AND f.status != 'CANCELADA'
      GROUP BY f.idEmpresa, DATE_FORMAT(f.dataInicio, '%Y-%m')
      HAVING COUNT(*) > 1
      ORDER BY mes, f.idEmpresa
    `);
    console.table(dupsRest);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('ERRO FATAL na unificação:', err);
  process.exit(1);
});

