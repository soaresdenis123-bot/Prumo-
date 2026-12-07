// =========================================================================
//  ACABAMENTOS SELECIONÁVEIS POR AMBIENTE (piso, paredes, teto, esquadrias)
//  Cada item liga a imagem (por opção) ao preço: compra + mão de obra → venda.
//  O valor escala com o m² do ambiente (piso e teto = 1×área, parede ≈ 2,7×área,
//  esquadria por unidade estimada a partir da área).
//  Preços = médias de mercado (placeholder da planilha). Troque quando tiver
//  os valores reais dos fornecedores.
// =========================================================================
import { ACABIMG } from './acab_img'
import { precoVenda, MARGEM_PCT_PADRAO } from './custos'
import { listMateriais } from './data'

// coeficiente de consumo por m² de ambiente
export const COEF = { piso: 1.0, teto: 1.0, parede: 2.7, esquadria: 0.15, loucas: 1 } // esquadria: m² de vão ≈ 15% da área do piso; loucas: 1 conjunto (kit) por ambiente

// A = item de acabamento. compra em R$/unidade; mo = mão de obra como % do material.
const A = (id, superficie, nome, padrao, compra, mo, img) => ({ id, superficie, nome, padrao, compra, mo, img: img || null })

// ---- PISOS (R$/m²) ----
export const PISOS = [
  A('piso-porcelanato-acetinado', 'piso', 'Porcelanato acetinado 60×60', 'medio', 120, 0.45, ACABIMG['piso-porcelanato-acetinado']),
  A('piso-porcelanato-polido', 'piso', 'Porcelanato polido 60×60', 'medio', 120, 0.45, ACABIMG['piso-porcelanato-polido']),
  A('piso-vinilico-spc', 'piso', 'Piso vinílico / laminado SPC', 'medio', 90, 0.35, ACABIMG['piso-vinilico-spc']),
  A('piso-ceramica-premium', 'piso', 'Cerâmica premium', 'medio', 80, 0.55, ACABIMG['piso-ceramica-premium']),
  A('piso-porcelanato-retificado', 'piso', 'Porcelanato retificado grande formato', 'alto', 160, 0.4, ACABIMG['piso-porcelanato-retificado']),
  A('piso-porcelanato-marmorizado', 'piso', 'Porcelanato marmorizado polido', 'alto', 240, 0.4, ACABIMG['piso-porcelanato-marmorizado']),
  A('piso-porcelanato-importado', 'piso', 'Porcelanato importado', 'alto', 300, 0.4, ACABIMG['piso-porcelanato-importado']),
  A('piso-madeira-engenheirada', 'piso', 'Madeira engenheirada / vinílico premium', 'alto', 160, 0.4, ACABIMG['piso-madeira-engenheirada']),
]

// ---- PAREDES (R$/m² de parede; área de parede ≈ 2,7× a área do piso) ----
export const PAREDES = [
  // médio padrão
  A('par-pintura-fosca', 'parede', 'Pintura acrílica fosca', 'medio', 18, 0.9, ACABIMG['par-pintura-fosca']),
  A('par-pintura-acetinada', 'parede', 'Pintura acrílica acetinada', 'medio', 22, 0.9, ACABIMG['par-pintura-acetinada']),
  A('par-textura-grafiato', 'parede', 'Textura projetada grafiato', 'medio', 60, 0.9, ACABIMG['par-textura-grafiato']),
  A('par-textura-riscada', 'parede', 'Textura projetada riscada', 'medio', 60, 0.9, ACABIMG['par-textura-riscada']),
  A('par-revest-3d-gesso', 'parede', 'Revestimento 3D (gesso)', 'medio', 90, 0.50, ACABIMG['par-revest-3d-gesso']),
  A('par-papel-vinilico', 'parede', 'Papel de parede vinílico', 'medio', 60, 0.40, ACABIMG['par-papel-vinilico']),
  A('par-cimenticio', 'parede', 'Revestimento cimentício', 'medio', 70, 0.60, ACABIMG['par-cimenticio']),
  A('par-ceramico', 'parede', 'Revestimento cerâmico', 'medio', 55, 0.70, ACABIMG['par-ceramico']),
  // alto padrão
  A('par-pintura-premium', 'parede', 'Pintura acrílica premium', 'alto', 22, 1.10, ACABIMG['par-pintura-premium']),
  A('par-cimento-queimado', 'parede', 'Efeito cimento queimado', 'alto', 55, 0.80, ACABIMG['par-cimento-queimado']),
  A('par-microcimento', 'parede', 'Microcimento', 'alto', 120, 0.70, ACABIMG['par-microcimento']),
  A('par-pedra-natural', 'parede', 'Revestimento em pedra natural', 'alto', 130, 0.70, ACABIMG['par-pedra-natural']),
  A('par-marmore-natural', 'parede', 'Mármore natural', 'alto', 400, 0.50, ACABIMG['par-marmore-natural']),
  A('par-painel-ripado', 'parede', 'Painel ripado (madeira / WPC)', 'alto', 150, 0.35, ACABIMG['par-painel-ripado']),
  A('par-laminado', 'parede', 'Laminado de alto padrão', 'alto', 160, 0.40, ACABIMG['par-laminado']),
  A('par-metalico', 'parede', 'Revestimento metálico', 'alto', 220, 0.40, ACABIMG['par-metalico']),
  A('par-onix', 'parede', 'Ônix natural retroiluminado', 'alto', 600, 0.50, ACABIMG['par-onix']),
  A('par-quartzito', 'parede', 'Quartzito natural', 'alto', 350, 0.50, ACABIMG['par-quartzito']),
  A('par-travertino', 'parede', 'Travertino natural', 'alto', 300, 0.50, ACABIMG['par-travertino']),
  A('par-tijolo', 'parede', 'Revestimento em tijolo aparente', 'alto', 90, 0.70, ACABIMG['par-tijolo']),
  A('par-painel-3d', 'parede', 'Painel 3D alto padrão', 'alto', 120, 0.50, ACABIMG['par-painel-3d']),
  A('par-papel-importado', 'parede', 'Papel de parede importado', 'alto', 140, 0.40, ACABIMG['par-papel-importado']),
  A('par-vidro-lacobel', 'parede', 'Vidro Lacobel', 'alto', 260, 0.35, ACABIMG['par-vidro-lacobel']),
  A('par-espelho-bronze', 'parede', 'Espelho bronze / fumê', 'alto', 300, 0.35, ACABIMG['par-espelho-bronze']),
]

// ---- TETO / FORRO (R$/m²) ----
export const TETOS = [
  A('teto-gesso', 'teto', 'Forro de gesso liso', 'medio', 100, 0.35, ACABIMG['teto-gesso']),
  A('teto-gesso-sanca', 'teto', 'Gesso + sanca + LED', 'alto', 140, 0.35, ACABIMG['teto-gesso-sanca']),
  A('teto-forro-pvc', 'teto', 'Forro PVC premium', 'medio', 80, 0.3, ACABIMG['teto-forro-pvc']),
  A('teto-forro-wpc', 'teto', 'Forro WPC', 'alto', 120, 0.4, ACABIMG['teto-forro-wpc']),
]

// ---- ESQUADRIAS (R$/m² de vão; área de vão ≈ 15% da área do piso) ----
// Regras: dormitórios (Quarto/Suíte) sempre com PERSIANA integrada (alumínio ou PVC).
// Cozinha/sala/banheiro = estrutura + vidro (mais barato), com opção com/sem persiana.
// Estrutura BRANCA é mais barata; estrutura em cor (preto/amadeirado/anodizado) soma a diferença.
// E = item de esquadria (aceita flags persiana / dormitorio).
const E = (id, nome, padrao, compra, mo, img, persiana, dormitorio) =>
  ({ id, superficie: 'esquadria', nome, padrao, compra, mo, img: img || null, persiana: !!persiana, dormitorio: !!dormitorio })
export const ESQUADRIAS = [
  // --- com persiana integrada (padrão dos dormitórios) ---
  E('esq-aluminio-branco-persiana', 'Alumínio branco + vidro + persiana', 'medio', 1100, 0.22, ACABIMG['esq-aluminio-branca'], true, true),
  E('esq-pvc-persiana', 'PVC + vidro + persiana', 'medio', 1200, 0.22, ACABIMG['esq-pvc'], true, true),
  E('esq-aluminio-cor-persiana', 'Alumínio cor (preto / amadeirado) + vidro + persiana', 'alto', 1350, 0.22, ACABIMG['esq-aluminio-premium'], true, true),
  // --- só estrutura + vidro (sem persiana) — mais barato: cozinha, sala, banheiro ---
  E('esq-aluminio-branco-vidro', 'Alumínio branco + vidro', 'medio', 650, 0.20, ACABIMG['esq-aluminio-branca'], false, false),
  E('esq-pvc-vidro', 'PVC + vidro', 'medio', 700, 0.20, ACABIMG['esq-pvc'], false, false),
  E('esq-aluminio-cor-vidro', 'Alumínio cor (preto / amadeirado) + vidro', 'alto', 880, 0.20, ACABIMG['esq-aluminio-anodizado'], false, false),
  E('esq-vidro-correr-minimal', 'Vidro de correr amplo / sistema minimal', 'alto', 1100, 0.25, ACABIMG['esq-vidro-correr-minimal'], false, false),
]
// id da esquadria padrão para dormitórios (alumínio branco com persiana)
export const ESQ_DORMITORIO_PADRAO = 'esq-aluminio-branco-persiana'
// id da esquadria padrão para demais ambientes (mais barata)
export const ESQ_PADRAO = 'esq-aluminio-branco-vidro'

// ---- LOUÇAS E METAIS (conjunto/kit fixo por ambiente; NÃO escala por m²) ----
// Cada kit é um conjunto pronto para um ambiente de água (banheiro/suíte, lavabo,
// cozinha, área de serviço). 2 níveis por ambiente: Médio e Alto padrão.
// `ambiente` = categoria de água que recebe o kit (usada para filtrar por cômodo).
// `desc` = o que compõe o conjunto (mostrado no card). compra + mo → venda.
const L = (id, ambiente, nome, padrao, compra, mo, desc, img) =>
  ({ id, superficie: 'loucas', ambiente, nome, padrao, compra, mo, desc, img: img || null })
export const LOUCAS = [
  // --- BANHEIRO SOCIAL ---
  L('loucas-banheiro-medio', 'banheiro', 'Kit banheiro · Médio', 'medio', 2600, 0.18,
    'Vaso com caixa acoplada, cuba de apoio, torneira, chuveiro, ducha higiênica, box de vidro (blindex) e acessórios (papeleira, toalheiro).',
    ACABIMG['loucas-banheiro-medio']),
  L('loucas-banheiro-alto', 'banheiro', 'Kit banheiro · Alto', 'alto', 6000, 0.18,
    'Vaso suspenso, cuba esculpida, torneira monocomando, chuveiro de teto, ducha premium, box de vidro amplo, metais em cor (black / gold) e acessórios premium.',
    ACABIMG['loucas-banheiro-alto']),
  // --- SUÍTE (banheiro da suíte, mais completo) ---
  L('loucas-suite-medio', 'suite', 'Kit suíte · Médio', 'medio', 3400, 0.18,
    'Bancada com cuba de apoio, torneira monocomando, vaso com caixa acoplada, chuveiro, ducha higiênica, box de vidro (blindex) amplo e acessórios.',
    ACABIMG['loucas-suite-medio']),
  L('loucas-suite-alto', 'suite', 'Kit suíte · Alto', 'alto', 7500, 0.18,
    'Bancada ampla com cuba dupla, torneira monocomando em cor, vaso suspenso, chuveiro de teto + ducha manual, box de vidro amplo e acessórios premium.',
    ACABIMG['loucas-suite-alto']),
  // --- LAVABO ---
  L('loucas-lavabo-medio', 'lavabo', 'Kit lavabo · Médio', 'medio', 1200, 0.18,
    'Vaso com caixa acoplada, cuba de apoio e torneira de bancada.',
    ACABIMG['loucas-lavabo-medio']),
  L('loucas-lavabo-alto', 'lavabo', 'Kit lavabo · Alto', 'alto', 3000, 0.18,
    'Vaso suspenso, cuba diferenciada (esculpida) e torneira monocomando em cor.',
    ACABIMG['loucas-lavabo-alto']),
  // --- COZINHA (inclui cozinha gourmet) ---
  L('loucas-cozinha-medio', 'cozinha', 'Kit cozinha · Médio', 'medio', 900, 0.16,
    'Cuba de inox, torneira de cozinha (bica alta) e válvula.',
    ACABIMG['loucas-cozinha-medio']),
  L('loucas-cozinha-alto', 'cozinha', 'Kit cozinha · Alto', 'alto', 2500, 0.16,
    'Cuba gourmet dupla, torneira gourmet articulada / monocomando e purificador na bancada.',
    ACABIMG['loucas-cozinha-alto']),
  // --- ÁREA DE SERVIÇO ---
  L('loucas-servico-medio', 'servico', 'Kit área de serviço · Médio', 'medio', 500, 0.16,
    'Tanque e torneira de tanque.',
    ACABIMG['loucas-servico-medio']),
  L('loucas-servico-alto', 'servico', 'Kit área de serviço · Alto', 'alto', 1200, 0.16,
    'Cuba com bancada e torneira monocomando.',
    ACABIMG['loucas-servico-alto']),
]
export const LOUCAS_POR_ID = {}
LOUCAS.forEach((l) => { LOUCAS_POR_ID[l.id] = l })

// mapeia o tipo do cômodo -> categoria de kit de louças (null = ambiente seco, sem kit)
export function loucasCategoria(tipo) {
  const t = String(tipo || '').toLowerCase()
  if (t.includes('lavabo')) return 'lavabo'
  if (t.includes('suíte') || t.includes('suite')) return 'suite'
  if (t.includes('banheiro')) return 'banheiro'
  if (t.includes('cozinha') || t.includes('gourmet')) return 'cozinha'
  if (t.includes('serviço') || t.includes('servico')) return 'servico'
  return null
}
// kits de louças disponíveis para um tipo de ambiente (vazio = ambiente seco)
export function loucasParaAmbiente(tipo) {
  const cat = loucasCategoria(tipo)
  if (!cat) return []
  return LOUCAS.filter((l) => l.ambiente === cat)
}
// true se o ambiente recebe kit de louças/metais
export const ambienteTemLoucas = (tipo) => !!loucasCategoria(tipo)

// ---- TELHADO / COBERTURA (R$/m² de telhado; área ≈ projeção × 1,25) ----
const T = (id, nome, padrao, compra, mo, img, platibanda = false) => ({ id, nome, padrao, compra, mo, img: img || null, platibanda })
export const TELHADOS = [
  T('telha-concreto', 'Telha de concreto', 'medio', 70, 0.3, ACABIMG['telha-concreto']),
  T('telha-ceramica', 'Telha cerâmica', 'medio', 125, 0.35, ACABIMG['telha-ceramica']),
  T('telha-metalica', 'Telha metálica (galvalume)', 'medio', 90, 0.25, ACABIMG['telha-metalica']),
  T('fibrocimento-forro', 'Fibrocimento com forro', 'medio', 65, 0.3, ACABIMG['fibrocimento-forro']),
  T('telha-ceramica-esmaltada', 'Telha cerâmica esmaltada', 'alto', 145, 0.35, ACABIMG['telha-ceramica-esmaltada']),
  T('telha-shingle', 'Telha shingle', 'alto', 165, 0.3, ACABIMG['telha-shingle']),
  T('laje-impermeabilizada', 'Laje impermeabilizada / telhado embutido', 'alto', 150, 0.3, ACABIMG['laje-impermeabilizada']),
  T('telha-termoacustica', 'Telha termoacústica (sanduíche)', 'alto', 185, 0.25, ACABIMG['telha-termoacustica']),
  // só para platibanda
  T('platibanda-fibrocimento', 'Fibrocimento (platibanda)', 'medio', 65, 0.3, ACABIMG['platibanda-fibrocimento'], true),
  T('platibanda-metalica', 'Telha metálica (platibanda)', 'medio', 90, 0.25, ACABIMG['platibanda-metalica'], true),
]
export const TELHADOS_POR_ID = {}
TELHADOS.forEach((t) => { TELHADOS_POR_ID[t.id] = t })
export const telhadosDisponiveis = (platibanda) => TELHADOS.filter((t) => platibanda ? t.platibanda : !t.platibanda)
export const areaTelhado = (areaTotal, sobrado) => Math.round((sobrado ? areaTotal / 2 : areaTotal) * 1.25)

// ---- PAISAGISMO (venda fixa) ----
export const PAISAGISMOS = [
  { id: 'pais-entrada', nome: 'Jardim de entrada (até 9 m²)', venda: 8000, img: ACABIMG['pais-entrada'] },
  { id: 'pais-completo', nome: 'Paisagismo completo (até 18 m²)', venda: 18000, img: ACABIMG['pais-completo'] },
]
export const PAISAGISMOS_POR_ID = {}
PAISAGISMOS.forEach((p) => { PAISAGISMOS_POR_ID[p.id] = p })

export const SUPERFICIES = [
  { key: 'piso', label: 'Piso', itens: PISOS },
  { key: 'parede', label: 'Paredes', itens: PAREDES },
  { key: 'teto', label: 'Teto / forro', itens: TETOS },
  { key: 'esquadria', label: 'Esquadrias', itens: ESQUADRIAS },
  { key: 'loucas', label: 'Louças e metais', itens: LOUCAS, soAgua: true }, // só ambientes de água
]

// superfícies aplicáveis a um tipo de ambiente (louças só em ambientes de água)
export function superficiesParaAmbiente(tipo) {
  return SUPERFICIES.filter((s) => {
    if (!s.soAgua) return true
    return ambienteTemLoucas(tipo)
  }).map((s) => {
    // para louças, o card mostra só os kits daquele ambiente
    if (s.key === 'loucas') return { ...s, itens: loucasParaAmbiente(tipo) }
    return s
  })
}

// índice id -> item (para admin e orçamento reconstruírem a seleção)
export const ACAB_POR_ID = {}
SUPERFICIES.forEach((s) => s.itens.forEach((it) => { ACAB_POR_ID[it.id] = it }))

// venda unitária (com mão de obra + margem)
export const vendaItem = (it, margem = MARGEM_PCT_PADRAO) => precoVenda(it.compra, it.mo, margem)

// nº de esquadrias estimado pela área do ambiente (legado)
export const esquadUnidades = (area) => Math.max(1, Math.round((Number(area) || 0) / 12))
// m² de vão de esquadria estimado pela área do ambiente (≈ 15% do piso)
export const esquadAreaM2 = (area) => Math.max(1, Math.round(COEF.esquadria * (Number(area) || 0)))

// custo (venda) de uma superfície num ambiente de `area` m²
export function custoSuperficie(superficie, it, area, margem = MARGEM_PCT_PADRAO) {
  if (!it) return 0
  const a = Number(area) || 0
  const v = vendaItem(it, margem)
  // louças/metais = 1 conjunto (kit) por ambiente, não escala pela área
  if (superficie === 'loucas') return v
  // esquadria também escala por m² (COEF.esquadria = m² de vão ≈ 15% do piso)
  return (COEF[superficie] || 1) * a * v
}

// extrai o bloco de seleções salvo no lead (obs): [[SEL]]{...}[[/SEL]]
export function parseSelecoes(obs) {
  if (!obs) return null
  const m = String(obs).match(/\[\[SEL\]\]([\s\S]*?)\[\[\/SEL\]\]/)
  if (!m) return null
  try { return JSON.parse(m[1]) } catch (e) { return null }
}

// =========================================================================
//  CARREGAR DA TABELA `materiais` (editável pelo time) POR CIMA DA LISTA ACIMA.
//  Rede de segurança: se a tabela falhar ou vier vazia, mantém a lista padrão,
//  então o site nunca quebra. A imagem usa a URL do cadastro; se vazia, cai na
//  imagem embutida pelo id (ACABIMG), pras opções antigas continuarem com foto.
// =========================================================================
let _materiaisCarregado = false
const _replace = (arr, itens) => arr.splice(0, arr.length, ...itens)
const _reindex = (obj, arr, keyFn = (x) => x.id) => { Object.keys(obj).forEach((k) => delete obj[k]); arr.forEach((x) => { obj[keyFn(x)] = x }) }

export async function carregarMateriais() {
  if (_materiaisCarregado) return
  try {
    const rows = await listMateriais(true, true) // só ativos E visíveis pro cliente
    if (!rows || !rows.length) { _materiaisCarregado = true; return } // mantém o padrão
    const img = (r) => r.img || ACABIMG[r.id] || null
    const grupos = { piso: [], parede: [], teto: [], esquadria: [], loucas: [], telhado: [], paisagismo: [] }
    rows.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0)).forEach((r) => {
      const s = r.superficie
      if (!grupos[s]) return
      if (s === 'esquadria') grupos.esquadria.push({ id: r.id, superficie: 'esquadria', nome: r.nome, padrao: r.padrao, compra: r.compra, mo: r.mo, img: img(r), persiana: !!r.persiana, dormitorio: !!r.dormitorio })
      else if (s === 'loucas') grupos.loucas.push({ id: r.id, superficie: 'loucas', ambiente: r.ambiente, nome: r.nome, padrao: r.padrao, compra: r.compra, mo: r.mo, desc: r.descr, img: img(r) })
      else if (s === 'telhado') grupos.telhado.push({ id: r.id, nome: r.nome, padrao: r.padrao, compra: r.compra, mo: r.mo, img: img(r), platibanda: !!r.platibanda })
      else if (s === 'paisagismo') grupos.paisagismo.push({ id: r.id, nome: r.nome, venda: r.venda, img: img(r) })
      else grupos[s].push({ id: r.id, superficie: s, nome: r.nome, padrao: r.padrao, compra: r.compra, mo: r.mo, img: img(r) })
    })
    _replace(PISOS, grupos.piso); _replace(PAREDES, grupos.parede); _replace(TETOS, grupos.teto)
    _replace(ESQUADRIAS, grupos.esquadria); _replace(LOUCAS, grupos.loucas)
    _replace(TELHADOS, grupos.telhado); _replace(PAISAGISMOS, grupos.paisagismo)
    _reindex(LOUCAS_POR_ID, LOUCAS); _reindex(TELHADOS_POR_ID, TELHADOS); _reindex(PAISAGISMOS_POR_ID, PAISAGISMOS)
    Object.keys(ACAB_POR_ID).forEach((k) => delete ACAB_POR_ID[k])
    SUPERFICIES.forEach((sp) => sp.itens.forEach((it) => { ACAB_POR_ID[it.id] = it }))
    _materiaisCarregado = true
  } catch (e) { /* mantém o padrão, nunca quebra o site */ _materiaisCarregado = true }
}

// ambientes padrão que o cliente monta
export const AMBIENTES_BASE = [
  { tipo: 'Quarto', area: 12 }, { tipo: 'Suíte', area: 16 }, { tipo: 'Banheiro', area: 5 },
  { tipo: 'Lavabo', area: 3 }, { tipo: 'Cozinha', area: 12 }, { tipo: 'Sala de estar', area: 22 },
  { tipo: 'Sala de jantar', area: 14 }, { tipo: 'Área de serviço', area: 6 },
  { tipo: 'Escritório', area: 10 }, { tipo: 'Varanda / gourmet', area: 12 },
]
