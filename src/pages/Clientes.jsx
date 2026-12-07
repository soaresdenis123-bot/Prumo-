import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listLeadsProjeto, updateLead, deleteLead, uploadApresRender, salvarApres, gerarProjetoVisual } from '../lib/data'
import { montarPromptAmbiente } from '../lib/roomPrompt'
import { MODELO_IMG } from '../lib/modelos'
import { parseSelecoes, SUPERFICIES, ACAB_POR_ID, custoSuperficie, TELHADOS_POR_ID, PAISAGISMOS_POR_ID } from '../lib/acabamentos'
import { brl } from '../lib/precificacao'

const STATUS = { novo: 'Novo', contatado: 'Contatado', arquivado: 'Arquivado' }
const inp = { width: '100%', padding: '9px 11px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface,#fff)', color: 'var(--ink)', fontSize: 13.5 }

// --- rótulos legíveis para os slugs vindos do "Monte sua casa" ---
const TIPO_LBL = { terrea: 'Térrea', sobrado: '2 pavimentos' }
const PADRAO_LBL = { medio: 'Padrão médio', alto: 'Padrão alto' }
const TELHADO_LBL = { platibanda: 'Platibanda', aparente: 'Telhado aparente' }
// extrai só a nota livre que o cliente escreveu (entre "Obs:" e o bloco técnico [[SEL]])
const notaCliente = (obs) => { const m = String(obs || '').match(/·\s*Obs:\s*([\s\S]*?)\s*·\s*\[\[SEL\]\]/); return m ? m[1].trim() : '' }
// link clicável do contato (WhatsApp ou e-mail)
const contatoHref = (c) => {
  if (!c) return ''
  const t = String(c).trim()
  if (t.includes('@')) return 'mailto:' + t
  const d = t.replace(/\D/g, '')
  return d.length >= 8 ? 'https://wa.me/' + d : ''
}

export default function Clientes() {
  const nav = useNavigate()
  const [rows, setRows] = useState(null)
  const [view, setView] = useState('hub') // hub | leads | clientes
  const [edit, setEdit] = useState(null)
  const [verSel, setVerSel] = useState(null) // lead cujas seleções estão abertas
  const [expObs, setExpObs] = useState(null)  // lead cujo briefing está expandido
  const [apres, setApres] = useState(null) // lead cuja apresentação está aberta
  const [apresBusy, setApresBusy] = useState('')
  const [copiado, setCopiado] = useState(false)

  async function load() { try { setRows(await listLeadsProjeto()) } catch { setRows([]) } }
  useEffect(() => { load() }, [])
  if (!rows) return null

  const leads = rows.filter((r) => !r.cliente)
  const clientes = rows.filter((r) => r.cliente)
  const novos = leads.filter((l) => l.status === 'novo').length
  const fmt = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })

  async function status(id, s) { await updateLead(id, { status: s }); load() }
  async function tornarCliente(l) { await updateLead(l.id, { cliente: true, status: l.status === 'novo' ? 'contatado' : l.status }); load() }
  async function voltarLead(l) { await updateLead(l.id, { cliente: false }); load() }
  async function remover(l) { if (!confirm(`Excluir ${l.nome || 'este registro'}? Essa ação não volta.`)) return; await deleteLead(l.id); load() }
  async function salvarEdit() { const { id, nome, contato, cidade, obs } = edit; await updateLead(id, { nome, contato, cidade, obs }); setEdit(null); load() }

  // ---- apresentação por cliente ----
  const apresLink = (l) => l?.share_token ? `${window.location.origin}/apresentacao/${l.share_token}` : ''
  async function subirRender(file) {
    if (!file || !apres) return
    setApresBusy('upload')
    try {
      const url = await uploadApresRender(apres.id, file)
      const novo = await salvarApres(apres.id, apres.apres, { render_url: url, personalizada: true })
      setApres({ ...apres, apres: novo }); load()
    } catch (e) { alert('Não deu pra subir a imagem: ' + (e.message || e)) }
    setApresBusy('')
  }
  async function removerRender() {
    setApresBusy('rm')
    try { const novo = await salvarApres(apres.id, apres.apres, { render_url: null, personalizada: false }); setApres({ ...apres, apres: novo }); load() }
    catch (e) { alert('Erro: ' + (e.message || e)) }
    setApresBusy('')
  }
  async function salvarFamilia(v) {
    const novo = await salvarApres(apres.id, apres.apres, { familia: v || null })
    setApres({ ...apres, apres: novo }); load()
  }
  // ---- projeto visual (fotos IA por ambiente) ----
  const slugAmb = (tipo, i) => `${String(tipo || 'amb').toLowerCase().normalize('NFD').replace(new RegExp('[\\u0300-\\u036f]', 'g'), '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${i}`
  async function gerarPV() {
    if (!apres) return
    const sel = parseSelecoes(apres.obs)
    const ambientes = sel?.ambientes || []
    if (!ambientes.length) { alert('Este cliente ainda não tem ambientes selecionados.'); return }
    const padrao = String(sel.padrao || '').includes('alto') ? 'alto' : 'medio'
    const items = ambientes.map((amb, i) => ({ key: slugAmb(amb.tipo, i), prompt: montarPromptAmbiente(amb, { padrao }).prompt }))
    const jaTem = Array.isArray(apres.apres?.projetoVisual) && apres.apres.projetoVisual.length
    if (!window.confirm(`Gerar as fotos de ${items.length} ambiente(s) deste cliente?\n\nAmbientes sem mudança na seleção não são gerados de novo (não custa).${jaTem ? '\nIsto atualiza o projeto visual atual.' : ''}\n\nLeva ~1 a 3 minutos.`)) return
    setApresBusy('pv')
    try {
      const res = await gerarProjetoVisual(apres.id, items)
      const byKey = {}; (res.images || []).forEach((im) => { byKey[im.key] = im.url })
      const projetoVisual = ambientes.map((amb, i) => { const key = slugAmb(amb.tipo, i); return { key, tipo: amb.tipo, area: amb.area, url: byKey[key] || null } })
      const novo = await salvarApres(apres.id, apres.apres, { projetoVisual })
      setApres({ ...apres, apres: novo }); load()
      if (res.erros?.length) alert('Alguns ambientes falharam:\n' + res.erros.map((e) => `${e.key}: ${e.erro}`).join('\n'))
    } catch (e) { alert('Erro ao gerar o projeto visual: ' + (e.message || e)) }
    setApresBusy('')
  }
  function copiarLink(l) {
    const url = apresLink(l); if (!url) return
    try { navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 1800) } catch { /* noop */ }
  }

  /* ---------- HUB: dois cards ---------- */
  if (view === 'hub') return (
    <>
      <div className="topbar"><div className="crumb"><b>Clientes</b></div></div>
      <div className="content">
        <div className="pg-head"><div>
          <h1 className="pg">Clientes</h1>
          <div className="pg-sub">Quem chega pela página pública “Monte sua casa”. Vire o lead em cliente quando fechar.</div>
        </div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, marginTop: 8 }}>
          <button className="card" onClick={() => setView('leads')} style={{ padding: 22, textAlign: 'left', cursor: 'pointer', position: 'relative' }}>
            {novos > 0 && <span style={{ position: 'absolute', top: 16, right: 16, background: 'var(--accent)', color: '#fff', borderRadius: 999, fontSize: 12, fontWeight: 700, padding: '2px 9px' }}>{novos} novo{novos > 1 ? 's' : ''}</span>}
            <div style={{ fontSize: 30 }}>📥</div>
            <div style={{ fontWeight: 700, fontSize: 20, marginTop: 8 }}>Leads</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{leads.length} interessado{leads.length !== 1 ? 's' : ''} que ainda não fecharam.</div>
            <div className="btn" style={{ marginTop: 14, width: 'fit-content' }}>Ver leads →</div>
          </button>
          <button className="card" onClick={() => setView('clientes')} style={{ padding: 22, textAlign: 'left', cursor: 'pointer' }}>
            <div style={{ fontSize: 30 }}>🤝</div>
            <div style={{ fontWeight: 700, fontSize: 20, marginTop: 8 }}>Clientes</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{clientes.length} cliente{clientes.length !== 1 ? 's' : ''} (leads que viraram negócio).</div>
            <div className="btn ghost" style={{ marginTop: 14, width: 'fit-content' }}>Ver clientes →</div>
          </button>
        </div>
      </div>
    </>
  )

  /* ---------- LISTA (leads ou clientes) ---------- */
  const isLeads = view === 'leads'
  const data = isLeads ? leads : clientes
  return (
    <>
      <div className="topbar"><div className="crumb"><button className="muted" style={{ fontSize: 13 }} onClick={() => setView('hub')}>Clientes</button> <span className="muted">/</span> <b>{isLeads ? 'Leads' : 'Clientes'}</b></div></div>
      <div className="content">
        <div className="pg-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <button className="muted" style={{ fontSize: 12.5, marginBottom: 6 }} onClick={() => setView('hub')}>← voltar</button>
            <h1 className="pg">{isLeads ? 'Leads' : 'Clientes'}</h1>
            <div className="pg-sub">{isLeads ? <>Interessados da página pública. {novos > 0 && <b style={{ color: 'var(--accent)' }}>{novos} novo{novos > 1 ? 's' : ''}.</b>}</> : 'Leads que viraram cliente.'}</div>
          </div>
        </div>

        {data.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>{isLeads ? 'Nenhum lead ainda. Divulgue o link /monte-sua-casa.' : 'Nenhum cliente ainda. Nos leads, clique “✓ Virar cliente”.'}</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
            {data.map((l) => {
              const s = parseSelecoes(l.obs)
              const nota = notaCliente(l.obs)
              const tipoTxt = TIPO_LBL[s?.tipo || l.tipo] || null
              const padraoTxt = PADRAO_LBL[s?.padrao || l.padrao] || null
              const telhadoTxt = TELHADO_LBL[s?.telhado || l.telhado] || null
              const cobTxt = s?.cobertura && TELHADOS_POR_ID[s.cobertura]?.nome
              const paisTxt = s?.paisagismo && PAISAGISMOS_POR_ID[s.paisagismo]?.nome
              const nAmb = s?.ambientes?.length || 0
              const chips = [
                s?.areaTotal && `${s.areaTotal} m²`,
                tipoTxt, padraoTxt, telhadoTxt, cobTxt,
                nAmb ? `${nAmb} ambiente${nAmb > 1 ? 's' : ''}` : null,
                paisTxt,
              ].filter(Boolean)
              const href = contatoHref(l.contato)
              return (
                <div key={l.id} className="card" style={{ padding: 14, display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  {/* miniatura do modelo */}
                  {MODELO_IMG[l.modelo]
                    ? <img src={MODELO_IMG[l.modelo]} alt={l.modelo} style={{ width: 84, height: 60, objectFit: 'cover', borderRadius: 9, border: '1px solid var(--line)', flex: '0 0 auto' }} />
                    : <div style={{ width: 84, height: 60, borderRadius: 9, border: '1px solid var(--line)', background: 'var(--surface2)', display: 'grid', placeItems: 'center', flex: '0 0 auto', fontSize: 10.5, color: 'var(--ink3)', textAlign: 'center', lineHeight: 1.2 }}>sem<br />modelo</div>}

                  {/* corpo */}
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 9, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: 15 }}>{l.nome || '— sem nome'}</span>
                      {l.modelo && <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--accent2)', background: 'var(--accent-bg)', padding: '2px 9px', borderRadius: 20 }}>{l.modelo}</span>}
                      <span className="muted" style={{ fontSize: 12, marginLeft: 'auto', whiteSpace: 'nowrap' }}>{fmt(l.criado_em)}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--ink2)', marginTop: 5 }}>
                      {l.contato && (href
                        ? <a href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--ink2)', textDecoration: 'none' }}>✆ {l.contato}</a>
                        : <span>✆ {l.contato}</span>)}
                      {l.cidade && <span>◎ {l.cidade}</span>}
                    </div>
                    {chips.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                        {chips.map((c, i) => (
                          <span key={i} style={{ fontSize: 11.5, fontWeight: 600, color: i === 0 ? 'var(--accent2)' : 'var(--ink2)', background: i === 0 ? 'var(--accent-bg)' : 'var(--surface2)', border: i === 0 ? 'none' : '1px solid var(--line)', padding: '3px 9px', borderRadius: 7 }}>{c}</span>
                        ))}
                      </div>
                    )}
                    {s && (
                      <div style={{ marginTop: 10, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--ink3)', fontWeight: 700 }}>Estimativa</span>
                        <span style={{ fontSize: 15, fontWeight: 700 }}>{brl(s.estMin)} – {brl(s.estMax)}</span>
                        <span className="muted" style={{ fontSize: 11 }}>a depender dos materiais</span>
                      </div>
                    )}
                    {nota && (
                      <div style={{ marginTop: 9, fontSize: 12.5, color: 'var(--ink2)', background: 'var(--surface2)', borderLeft: '3px solid var(--accent)', borderRadius: '0 6px 6px 0', padding: '6px 10px' }}>
                        <span style={{ color: 'var(--ink3)', fontWeight: 700, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.06em' }}>Nota do cliente · </span>{nota}
                      </div>
                    )}
                    {!s && !nota && l.obs && (
                      (l.obs.length <= 140)
                        ? <div className="muted" style={{ marginTop: 8, fontSize: 12.5 }}>{l.obs}</div>
                        : <div style={{ marginTop: 8, fontSize: 12.5 }}>
                            {expObs === l.id
                              ? <div className="muted" style={{ whiteSpace: 'pre-wrap' }}>{l.obs}<br /><a onClick={() => setExpObs(null)} style={{ cursor: 'pointer', color: 'var(--accent2)', fontWeight: 600 }}>ver menos ▲</a></div>
                              : <a onClick={() => setExpObs(l.id)} style={{ cursor: 'pointer', color: 'var(--accent2)', fontWeight: 600 }}>+ ver detalhes do briefing</a>}
                          </div>
                    )}
                  </div>

                  {/* ações — sempre visíveis, sem scroll lateral */}
                  <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: 7, alignItems: 'stretch', minWidth: 156 }}>
                    <select value={l.status} onChange={(e) => status(l.id, e.target.value)} className={'pill ' + (l.status === 'novo' ? 'prog' : l.status === 'contatado' ? 'ok' : 'pend')} style={{ border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'center', padding: '6px 10px' }}>
                      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    {isLeads
                      ? <>
                          <button className="btn" style={{ fontSize: 12.5, padding: '8px 12px', justifyContent: 'center' }} onClick={() => nav('/orcamento', { state: { lead: l } })} title="Fazer orçamento detalhado">📄 Orçamento</button>
                          <button className="btn ghost" style={{ fontSize: 12.5, padding: '8px 12px', justifyContent: 'center' }} onClick={() => tornarCliente(l)} title="Marcar como cliente">✓ Virar cliente</button>
                        </>
                      : <button className="btn ghost" style={{ fontSize: 12.5, padding: '8px 12px', justifyContent: 'center' }} onClick={() => voltarLead(l)} title="Voltar para leads">↩ Voltar p/ leads</button>}
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 1 }}>
                      {s && <button className="btn ghost" style={{ fontSize: 11.5, padding: '6px 9px' }} onClick={() => setVerSel(l)} title="Ver materiais escolhidos">🖼 Seleção</button>}
                      <button className="btn ghost" style={{ fontSize: 11.5, padding: '6px 10px' }} onClick={() => { setCopiado(false); setApres(l) }} title="Apresentação do cliente">🎬</button>
                      <button className="btn ghost" style={{ fontSize: 13, padding: '6px 10px' }} onClick={() => setEdit({ ...l })} title="Editar">✏️</button>
                      <button className="btn ghost" style={{ fontSize: 15, padding: '6px 10px', color: 'var(--crit,#b23)' }} onClick={() => remover(l)} title="Excluir">×</button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* modal: materiais escolhidos pelo cliente */}
      {verSel && (() => {
        const s = parseSelecoes(verSel.obs)
        if (!s) return null
        return (
          <div onClick={() => setVerSel(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 55, display: 'grid', placeItems: 'center', padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 20, width: 'min(920px,100%)', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                <div><div className="sec-title" style={{ margin: 0 }}>Seleção de {verSel.nome || 'cliente'}</div>
                  <div className="muted" style={{ fontSize: 12.5 }}>{s.modelo || '—'} · {s.tipo} · {s.padrao} padrão · {s.areaTotal} m² · {(s.ambientes || []).length} ambientes</div></div>
                <div style={{ textAlign: 'right' }}>
                  <div className="muted" style={{ fontSize: 11 }}>Estimativa vista pelo cliente</div>
                  <div style={{ fontWeight: 700 }}>{brl(s.estMin)} a {brl(s.estMax)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
                {(s.ambientes || []).map((a, i) => (
                  <div key={i} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <b style={{ fontSize: 14 }}>{a.tipo} <span className="muted" style={{ fontWeight: 400 }}>· {a.area} m²</span></b>
                      <span className="mono" style={{ fontSize: 12.5 }}>{brl(SUPERFICIES.reduce((t, sup) => t + custoSuperficie(sup.key, ACAB_POR_ID[a.sel[sup.key]], a.area), 0))}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10 }}>
                      {SUPERFICIES.map((sup) => {
                        const it = ACAB_POR_ID[a.sel[sup.key]]
                        return (
                          <div key={sup.key} style={{ border: '1px solid var(--line2,#eee)', borderRadius: 10, overflow: 'hidden' }}>
                            <div style={{ aspectRatio: '4/3', background: '#f0ece4', display: 'grid', placeItems: 'center' }}>
                              {it?.img ? <img src={it.img} alt={it.nome} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                : <span className="muted" style={{ fontSize: 11, textAlign: 'center', padding: 6 }}>{it ? it.nome : '—'}</span>}
                            </div>
                            <div style={{ padding: '7px 9px' }}>
                              <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink3)', fontWeight: 700 }}>{sup.label}</div>
                              <div style={{ fontSize: 11.5, fontWeight: 600 }}>{it ? it.nome : '— não escolhido'}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button className="btn ghost" onClick={() => setVerSel(null)}>Fechar</button>
                <button className="btn" onClick={() => { setVerSel(null); nav('/orcamento', { state: { lead: verSel } }) }}>📄 Fazer orçamento</button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* modal: apresentação por cliente */}
      {apres && (() => {
        const link = apresLink(apres)
        const a = apres.apres || {}
        const temModelo = !!MODELO_IMG[apres.modelo]
        return (
          <div onClick={() => setApres(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 55, display: 'grid', placeItems: 'center', padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 22, width: 'min(560px,100%)', maxHeight: '92vh', overflowY: 'auto' }}>
              <div className="sec-title" style={{ marginTop: 0 }}>🎬 Apresentação de {apres.nome || 'cliente'}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: -4 }}>Um link único, cinematográfico, com o nome, o modelo, os acabamentos e o preço deste cliente.</div>

              {!apres.share_token ? (
                <div style={{ marginTop: 16, border: '1px solid var(--line)', borderRadius: 10, padding: 14, fontSize: 13, background: 'rgba(180,120,40,.08)' }}>
                  Este cliente ainda não tem link. Rode a migração <b>prumo_v16.sql</b> no Supabase (gera o token) e recarregue a página.
                </div>
              ) : (
                <>
                  <div style={{ marginTop: 16 }}>
                    <label style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink3)', fontWeight: 700 }}>Link do cliente</label>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <input readOnly value={link} onFocus={(e) => e.target.select()} style={{ ...inp, flex: 1, minWidth: 220, fontSize: 12.5 }} />
                      <button className="btn" style={{ fontSize: 12.5, padding: '8px 12px' }} onClick={() => copiarLink(apres)}>{copiado ? '✓ Copiado' : 'Copiar'}</button>
                      <a className="btn ghost" href={link} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, padding: '8px 12px', textDecoration: 'none' }}>Abrir</a>
                    </div>
                    <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>Mande esse link pro cliente (WhatsApp, e-mail). Abre no navegador, sem login.</div>
                  </div>

                  <div style={{ marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 16 }}>
                    <label style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink3)', fontWeight: 700 }}>Projeção 3D da casa</label>
                    {a.render_url ? (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                          <img src={a.render_url} alt="Render personalizado" style={{ width: 96, height: 62, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }} />
                          <div style={{ fontSize: 12.5 }}>
                            <div style={{ fontWeight: 700, color: 'var(--accent2,#c88)' }}>Render personalizado ativo</div>
                            <div className="muted">O aviso de “modelo de referência” fica escondido — é a casa dele.</div>
                          </div>
                        </div>
                        <button className="btn ghost" style={{ fontSize: 12, padding: '6px 10px', marginTop: 10 }} disabled={apresBusy === 'rm'} onClick={removerRender}>{apresBusy === 'rm' ? 'Removendo...' : 'Remover e voltar ao modelo de referência'}</button>
                      </div>
                    ) : (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                          <img src={MODELO_IMG[apres.modelo] || '/modelos/m06.jpg'} alt="Modelo referência" style={{ width: 96, height: 62, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)', opacity: .95 }} />
                          <div style={{ fontSize: 12.5 }}>
                            <div style={{ fontWeight: 700 }}>{temModelo ? `Modelo de referência: ${apres.modelo}` : 'Modelo de referência provisório'}</div>
                            <div className="muted">Aparece com o selo “modelo de referência (provisório)”. Suba o render/foto da casa personalizada pra trocar.</div>
                          </div>
                        </div>
                        <label className="btn ghost" style={{ fontSize: 12, padding: '6px 10px', marginTop: 10, display: 'inline-block', cursor: 'pointer' }}>
                          {apresBusy === 'upload' ? 'Enviando...' : '⬆ Subir render/foto personalizada'}
                          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && subirRender(e.target.files[0])} />
                        </label>
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 16 }}>
                    <label style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink3)', fontWeight: 700 }}>Projeto visual · foto de cada ambiente (IA)</label>
                    <div className="muted" style={{ fontSize: 11.5, margin: '4px 0 8px' }}>Gera uma foto realista de cada cômodo conforme os acabamentos que o cliente escolheu. Imagens ilustrativas.</div>
                    {Array.isArray(a.projetoVisual) && a.projetoVisual.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(88px,1fr))', gap: 8, marginBottom: 10 }}>
                        {a.projetoVisual.map((p) => (
                          <div key={p.key} title={`${p.tipo} · ${p.area} m²`} style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)', background: '#f0ece4' }}>
                            {p.url ? <img src={p.url} alt={p.tipo} style={{ width: '100%', aspectRatio: '3/2', objectFit: 'cover', display: 'block' }} />
                              : <div style={{ aspectRatio: '3/2', display: 'grid', placeItems: 'center', fontSize: 10, color: 'var(--crit,#b23)' }}>falhou</div>}
                            <div style={{ fontSize: 9.5, padding: '3px 5px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.tipo}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    <button className="btn ghost" style={{ fontSize: 12, padding: '7px 12px' }} disabled={apresBusy === 'pv'} onClick={gerarPV}>
                      {apresBusy === 'pv' ? 'Gerando fotos… (pode levar 1–3 min)' : (Array.isArray(a.projetoVisual) && a.projetoVisual.length ? '↻ Regenerar projeto visual' : '✨ Gerar projeto visual')}
                    </button>
                  </div>

                  <div style={{ marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 16 }}>
                    <label style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--ink3)', fontWeight: 700 }}>Família (opcional)</label>
                    <div className="muted" style={{ fontSize: 11.5, margin: '4px 0 6px' }}>Aparece na capa: “Proposta exclusiva · Família ...”.</div>
                    <input defaultValue={a.familia || ''} onBlur={(e) => e.target.value !== (a.familia || '') && salvarFamilia(e.target.value.trim())} placeholder="ex.: Torres de Castro" style={{ ...inp, fontSize: 13 }} />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
                <button className="btn ghost" onClick={() => setApres(null)}>Fechar</button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* modal de edição */}
      {edit && (
        <div onClick={() => setEdit(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 50, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 20, width: 'min(460px,100%)' }}>
            <div className="sec-title" style={{ marginTop: 0 }}>Editar registro</div>
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="field"><label>Nome</label><input style={inp} value={edit.nome || ''} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} /></div>
              <div className="field"><label>Contato</label><input style={inp} value={edit.contato || ''} onChange={(e) => setEdit({ ...edit, contato: e.target.value })} /></div>
              <div className="field"><label>Cidade</label><input style={inp} value={edit.cidade || ''} onChange={(e) => setEdit({ ...edit, cidade: e.target.value })} /></div>
              <div className="field"><label>Anotações (Quer)</label><textarea style={{ ...inp, minHeight: 70, fontFamily: 'inherit' }} value={edit.obs || ''} onChange={(e) => setEdit({ ...edit, obs: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn" onClick={salvarEdit}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
