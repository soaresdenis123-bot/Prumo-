import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { BRL, listOrcamentos, setOrcamentoStatus, aprovarOrcamento, orcamentoParaObra, updateOrcamentoMeta, deleteOrcamento, getOrcamentoItens, updateOrcamentoItens, listProdutosComFornecedor, gerarOrcamentoIA } from '../lib/data'
import { useAuth } from '../lib/auth'
import OrcamentoWizard from './OrcamentoWizard'

/* =========================================================================
 *  ORÇAMENTO — assistente guiado (térrea/sobrado → cômodos → detalhado)
 *  + lista dos orçamentos salvos (aprovar vira a lista de custos da obra).
 * ======================================================================= */
export default function Orcamento() {
  const location = useLocation()
  const lead = location.state?.lead || null
  return (
    <>
      <div className="topbar"><div className="crumb"><b>Orçamento</b></div></div>
      <div className="content">
        <div className="pg-head"><div><h1 className="pg">Orçamento</h1>
          <div className="pg-sub">Do sonho ao valor — escolha o tipo de casa, monte os cômodos e a plataforma gera o orçamento detalhado. Aprovou, vira a lista de custos da obra.</div></div></div>

        <OrcamentosSalvos lead={lead} />

        <div className="sec-title">{lead ? `Novo orçamento · a partir do lead ${lead.nome || ''}` : 'Novo orçamento'}</div>
        {lead && <div className="muted" style={{ fontSize: 12.5, margin: '-4px 0 10px' }}>Puxamos o que o cliente já informou. Refine os itens e salve — ao aprovar, ele vira cliente automaticamente.</div>}
        <OrcamentoWizard prefill={lead} />
      </div>
    </>
  )
}

/* ======================= LISTA DE ORÇAMENTOS SALVOS ======================= */
const STATUS = {
  rascunho: { label: 'Rascunho', cls: 'pend' }, enviado: { label: 'Enviado', cls: 'prog' },
  aprovado: { label: 'Aprovado', cls: 'ok' }, recusado: { label: 'Recusado', cls: 'crit' },
}
function OrcamentosSalvos({ lead }) {
  const nav = useNavigate()
  const { session } = useAuth()
  const [orcs, setOrcs] = useState(null)
  const [msg, setMsg] = useState('')
  const [edit, setEdit] = useState(null)
  const [detail, setDetail] = useState(null)   // orçamento aberto (ver itens)
  const [itens, setItens] = useState(null)      // itens do orçamento aberto
  const [savingI, setSavingI] = useState(false)
  const [catalogo, setCatalogo] = useState([])  // produtos dos fornecedores
  const [autoAberto, setAutoAberto] = useState(false) // abre o detalhe 1x ao vir de um lead
  const [gerando, setGerando] = useState(false)

  async function gerarIA() {
    if (!lead) return
    setGerando(true)
    try {
      await gerarOrcamentoIA(lead.id)
      setAutoAberto(false)   // deixa o load auto-abrir o novo detalhado
      await load()
    } catch (e) { setMsg('Não deu pra gerar: ' + (e.message || e)) } finally { setGerando(false) }
  }

  async function abrirItens(o) {
    setDetail(o); setItens(null)
    try { listProdutosComFornecedor().then(setCatalogo).catch(() => setCatalogo([])) } catch { /* ignore */ }
    try { setItens(await getOrcamentoItens(o.id)) } catch { setItens([]) }
  }
  async function salvarItens() {
    setSavingI(true)
    try {
      const total = await updateOrcamentoItens(detail.id, itens)
      setDetail({ ...detail, total }); load()
    } finally { setSavingI(false) }
  }

  async function load() {
    try {
      let all = await listOrcamentos()
      if (lead) {
        const nome = (lead.nome || '').trim().toLowerCase()
        all = all.filter((o) => (o.lead_id && o.lead_id === lead.id) || (nome && (o.cliente_nome || '').trim().toLowerCase() === nome))
      }
      setOrcs(all)
      // vindo de um lead que já tem orçamento: abre o detalhado na hora (1x)
      if (lead && all.length > 0 && !autoAberto) { setAutoAberto(true); abrirItens(all[0]) }
    } catch { setOrcs([]) }
  }
  useEffect(() => { load() }, [lead && lead.id])

  async function salvarEdit() {
    const { id, cliente_nome, descricao, cidade, validade_dias } = edit
    await updateOrcamentoMeta(id, { cliente_nome, descricao, cidade, validade_dias: Number(validade_dias) || 15 })
    setEdit(null); load()
  }
  async function remover(o) {
    if (!confirm(`Excluir o orçamento ${o.numero || ''} de ${o.cliente_nome || '—'}? Essa ação não volta.`)) return
    await deleteOrcamento(o.id); load()
  }

  async function mudarStatus(o, status) {
    if (status === 'aprovado') {
      const obraId = await aprovarOrcamento({ id: o.id, obra_id: o.obra_id, lead_id: o.lead_id })
      const virou = o.lead_id ? ' O lead virou cliente ✓' : ''
      setMsg((obraId ? 'Aprovado — custos gerados na obra ✓' : 'Aprovado. Clique “Virar obra” para gerar a obra e os custos.') + virou)
      setTimeout(() => setMsg(''), 3600)
    } else { await setOrcamentoStatus(o.id, status) }
    load()
  }
  async function converter(o) {
    if (!confirm(`Criar uma obra a partir do orçamento de ${o.cliente_nome || '—'}? Os custos entram como pendentes.`)) return
    const id = await orcamentoParaObra(o, session.user.id)
    nav('/obra/' + id)
  }

  if (!orcs) return null
  return (
    <div style={{ marginBottom: 26 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="sec-title" style={{ margin: '0 0 0' }}>{lead ? `Orçamentos de ${lead.nome || 'este lead'}` : 'Meus orçamentos'} <span className="muted" style={{ fontWeight: 400 }}>· {orcs.length}</span></div>
        {msg && <span style={{ fontSize: 12.5, color: 'var(--ok)' }}>{msg}</span>}
      </div>
      {orcs.length === 0 ? (
        lead ? (
          <div className="card" style={{ padding: 16, marginTop: 10, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>Esse lead ainda não tem orçamento</div>
              <div className="muted" style={{ fontSize: 12 }}>A IA lê o briefing/seleções do cliente e os materiais que já temos, e monta o detalhado por ambiente. Depois você ajusta os preços.</div>
            </div>
            <button className="btn" disabled={gerando} onClick={gerarIA}>{gerando ? 'A IA está montando…' : '✨ Gerar orçamento detalhado (IA)'}</button>
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Nenhum orçamento salvo ainda. Monte um abaixo e clique “Salvar no sistema”.</div>
        )
      ) : (
        <div className="card" style={{ padding: 0, overflowX: 'auto', marginTop: 10 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
            <thead><tr>{['Número', 'Cliente', 'Descrição', 'Total', 'Status', ''].map((h, i) => (
              <th key={h} style={{ textAlign: i === 3 ? 'right' : 'left', fontSize: 10.5, textTransform: 'uppercase', color: 'var(--ink3)', fontWeight: 700, padding: '11px 14px', borderBottom: '1px solid var(--line)' }}>{h}</th>
            ))}</tr></thead>
            <tbody>
              {orcs.map((o) => (
                <tr key={o.id} style={{ borderBottom: '1px solid var(--line2)' }}>
                  <td className="mono" style={{ padding: '11px 14px', fontSize: 12.5 }}>{o.numero || '—'}</td>
                  <td style={{ padding: '11px 14px', fontWeight: 600, fontSize: 13 }}>{o.cliente_nome || '—'}</td>
                  <td className="muted" style={{ padding: '11px 14px', fontSize: 12.5, maxWidth: 360 }}>
                    <div title={o.descricao || ''} style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{(o.descricao || '—').split('\n')[0]}</div>
                  </td>
                  <td className="mono" style={{ padding: '11px 14px', textAlign: 'right', fontSize: 13 }}>{BRL(o.total)}</td>
                  <td style={{ padding: '11px 14px' }}>
                    <select value={o.status} onChange={(e) => mudarStatus(o, e.target.value)}
                      className={'pill ' + (STATUS[o.status]?.cls || 'pend')} style={{ border: 'none', fontWeight: 600, cursor: 'pointer' }}>
                      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                      <button className="btn ghost" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => abrirItens(o)}>Itens / preços</button>
                      {o.obra_id
                        ? <button className="btn ghost" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => nav('/obra/' + o.obra_id)}>Ver obra</button>
                        : o.status === 'aprovado'
                          ? <button className="btn" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => converter(o)}>Virar obra</button>
                          : <span className="muted" title="O orçamento precisa ser aprovado pelo cliente antes de virar obra. Mude o status para Aprovado." style={{ fontSize: 11, padding: '6px 8px', border: '1px dashed var(--line)', borderRadius: 7 }}>Aprovar p/ virar obra</span>}
                      <button className="muted" title="Editar" onClick={() => setEdit({ ...o })} style={{ fontSize: 15, cursor: 'pointer' }}>✏️</button>
                      <button className="muted" title="Excluir" onClick={() => remover(o)} style={{ fontSize: 16, cursor: 'pointer', color: 'var(--crit,#b23)' }}>×</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <div onClick={() => setDetail(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 50, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 0, width: 'min(860px,100%)', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div className="sec-title" style={{ margin: 0 }}>Itens · {detail.numero || ''} <span className="muted" style={{ fontWeight: 400 }}>— {detail.cliente_nome || ''}</span></div>
                <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>Preencha o preço unitário onde faltar. Dá pra ver o custo por ambiente.</div>
              </div>
              <button className="muted" onClick={() => setDetail(null)} style={{ fontSize: 20, cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '8px 20px 16px' }}>
              {itens === null ? <div className="muted" style={{ padding: 16, fontSize: 13 }}>Carregando…</div>
                : itens.length === 0 ? <div className="muted" style={{ padding: 16, fontSize: 13 }}>Esse orçamento não tem itens.</div>
                : (() => {
                  const grupos = {}
                  itens.forEach((it, idx) => { const a = it.ambiente || 'Geral / obra toda'; (grupos[a] = grupos[a] || []).push({ ...it, _idx: idx }) })
                  const setVal = (idx, campo, val) => setItens(itens.map((x, i) => i === idx ? { ...x, [campo]: val } : x))
                  const setItem = (idx, patch) => setItens(itens.map((x, i) => i === idx ? { ...x, ...patch } : x))
                  const escolherProduto = (idx, pid) => {
                    if (!pid) { setItem(idx, { produto: '', fornecedor: '' }); return }
                    const p = catalogo.find((c) => String(c.id) === String(pid))
                    if (p) setItem(idx, { produto: p.produto, fornecedor: p.fornecedor || '', valor_unit: (Number(p.valor) || 0) + (Number(p.mo_valor) || 0), unidade: p.unidade || 'un' })
                  }
                  const prodId = (it) => { const p = catalogo.find((c) => c.produto === it.produto && (c.fornecedor || '') === (it.fornecedor || '')); return p ? p.id : '' }
                  const subAmb = (arr) => arr.reduce((t, it) => t + (Number(it.qtd) || 0) * (Number(it.valor_unit) || 0), 0)
                  const totalGeral = itens.reduce((t, it) => t + (Number(it.qtd) || 0) * (Number(it.valor_unit) || 0), 0)
                  return (<>
                    {Object.entries(grupos).map(([amb, arr]) => (
                      <div key={amb} style={{ marginTop: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '2px solid var(--line)', paddingBottom: 5 }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>🏠 {amb}</div>
                          <div className="mono" style={{ fontSize: 12.5, fontWeight: 700 }}>{BRL(subAmb(arr))}</div>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <tbody>
                            {arr.map((it) => (
                              <tr key={it.id || it._idx} style={{ borderBottom: '1px solid var(--line2)' }}>
                                <td style={{ padding: '8px 6px 8px 0', fontSize: 12.5 }}>
                                  <div style={{ fontWeight: 600 }}>{it.item}</div>
                                  <div className="muted" style={{ fontSize: 10.5, marginBottom: 4 }}>{[it.categoria, it.grupo_cat].filter(Boolean).join(' · ')}</div>
                                  <select value={prodId(it)} onChange={(e) => escolherProduto(it._idx, e.target.value)} style={{ ...inpMdl, padding: '5px 7px', fontSize: 11.5, maxWidth: 320 }}>
                                    <option value="">— material / fornecedor (manual) —</option>
                                    {catalogo.map((p) => <option key={p.id} value={p.id}>{p.produto} — {p.fornecedor || 's/ fornecedor'} (R$ {p.valor}{p.mo_valor ? ' + MO ' + p.mo_valor : ''}/{p.unidade || 'un'})</option>)}
                                  </select>
                                  {!prodId(it) && (
                                    <input placeholder="fornecedor (manual, opcional)" value={it.fornecedor || ''} onChange={(e) => setVal(it._idx, 'fornecedor', e.target.value)} style={{ ...inpMdl, padding: '5px 7px', fontSize: 11.5, maxWidth: 320, marginTop: 4 }} />
                                  )}
                                  {prodId(it) && <div style={{ fontSize: 10.5, color: 'var(--ok,#2a7)', marginTop: 2 }}>✓ {it.produto} · {it.fornecedor}</div>}
                                </td>
                                <td style={{ padding: '8px 6px', width: 70 }}>
                                  <input type="number" value={it.qtd ?? ''} onChange={(e) => setVal(it._idx, 'qtd', e.target.value)} style={{ ...inpMdl, textAlign: 'right', padding: '6px 8px' }} />
                                </td>
                                <td className="muted" style={{ padding: '8px 4px', fontSize: 11.5, width: 40 }}>{it.unidade || 'un'}</td>
                                <td style={{ padding: '8px 6px', width: 120 }}>
                                  <input type="number" placeholder="preço un." value={it.valor_unit ?? ''} onChange={(e) => setVal(it._idx, 'valor_unit', e.target.value)} style={{ ...inpMdl, textAlign: 'right', padding: '6px 8px', background: (Number(it.valor_unit) > 0 ? 'var(--surface,#fff)' : 'rgba(210,120,60,.08)') }} />
                                </td>
                                <td className="mono" style={{ padding: '8px 0 8px 6px', textAlign: 'right', fontSize: 12.5, width: 110, fontWeight: 600 }}>{BRL((Number(it.qtd) || 0) * (Number(it.valor_unit) || 0))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, paddingTop: 12, borderTop: '2px solid var(--ink,#222)' }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>Total</div>
                      <div className="mono" style={{ fontWeight: 700, fontSize: 16 }}>{BRL(totalGeral)}</div>
                    </div>
                  </>)
                })()}
            </div>
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => setDetail(null)}>Fechar</button>
              {itens && itens.length > 0 && <button className="btn" disabled={savingI} onClick={salvarItens}>{savingI ? 'Salvando…' : 'Salvar preços'}</button>}
            </div>
          </div>
        </div>
      )}

      {edit && (
        <div onClick={() => setEdit(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 50, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 20, width: 'min(460px,100%)' }}>
            <div className="sec-title" style={{ marginTop: 0 }}>Editar orçamento {edit.numero || ''}</div>
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="field"><label>Cliente</label><input style={inpMdl} value={edit.cliente_nome || ''} onChange={(e) => setEdit({ ...edit, cliente_nome: e.target.value })} /></div>
              <div className="field"><label>Descrição / obra</label><input style={inpMdl} value={edit.descricao || ''} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} /></div>
              <div className="field"><label>Local</label><input style={inpMdl} value={edit.cidade || ''} onChange={(e) => setEdit({ ...edit, cidade: e.target.value })} /></div>
              <div className="field"><label>Validade (dias)</label><input type="number" style={inpMdl} value={edit.validade_dias || 15} onChange={(e) => setEdit({ ...edit, validade_dias: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn" onClick={salvarEdit}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
const inpMdl = { width: '100%', padding: '9px 11px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface,#fff)', color: 'var(--ink)', fontSize: 13.5 }
