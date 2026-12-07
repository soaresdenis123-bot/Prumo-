import { useState, useEffect } from 'react'
import { listMateriais, upsertMaterial, deleteMaterial, listFornecedores, uploadImagemMaterial, listCotacoes, upsertCotacao, deleteCotacao, BRL } from '../lib/data'

/* =========================================================================
 *  MATERIAIS — catálogo editável das opções do "Monte sua casa".
 *  O time adiciona/edita piso, parede, teto, esquadria, louças, telhado,
 *  paisagismo e extras, com preço, padrão, imagem e fornecedor.
 * ======================================================================= */
const SUPERFICIES = [
  { key: 'piso', label: 'Pisos' }, { key: 'parede', label: 'Paredes' },
  { key: 'pedras', label: 'Pedras e bancadas' },
  { key: 'teto', label: 'Teto / forro' }, { key: 'esquadria', label: 'Esquadrias e vidros' },
  { key: 'portas', label: 'Portas e ferragens' }, { key: 'marcenaria', label: 'Ripados e marcenaria (móveis planejados)' },
  { key: 'loucas', label: 'Louças e metais' }, { key: 'eletrica', label: 'Iluminação, elétrica e automação' },
  { key: 'fechamento', label: 'Fechamento e fachada' }, { key: 'telhado', label: 'Telhado / cobertura' },
  { key: 'area_externa', label: 'Área externa / paisagismo' }, { key: 'paisagismo', label: 'Paisagismo (cliente)' },
  { key: 'extra', label: 'Extras / opções' },
]
const SUP_LBL = Object.fromEntries(SUPERFICIES.map((s) => [s.key, s.label]))
const AMBIENTES_AGUA = ['banheiro', 'suite', 'lavabo', 'cozinha', 'servico']

const inp = { width: '100%', padding: '9px 11px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface,#fff)', color: 'var(--ink)', fontSize: 13.5 }
const slug = (s) => String(s || 'item').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

export default function Materiais() {
  const [rows, setRows] = useState(null)
  const [forns, setForns] = useState([])
  const [edit, setEdit] = useState(null)
  const [novo, setNovo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [subindo, setSubindo] = useState(false)
  const [msg, setMsg] = useState('')
  const [cots, setCots] = useState([])
  const [cotForm, setCotForm] = useState(null)   // nova cotação em edição

  function novaCotacao() { setCotForm({ fornecedor_id: '', produto: '', unidade: 'un', valor: '', condicao: '', mo_modo: 'mesmo', mo_fornecedor_id: '', mo_valor: '', mo_unidade: 'm²' }) }
  async function salvarCotacao() {
    if (!edit?.id) return
    try {
      await upsertCotacao({
        material_id: edit.id, fornecedor_id: cotForm.fornecedor_id || null,
        produto: cotForm.produto || edit.nome, unidade: cotForm.unidade, valor: cotForm.valor,
        condicao: cotForm.condicao,
        mo_fornecedor_id: cotForm.mo_modo === 'terceiro' ? (cotForm.mo_fornecedor_id || null) : null,
        mo_valor: cotForm.mo_modo === 'sem' ? null : cotForm.mo_valor, mo_unidade: cotForm.mo_unidade,
      })
      setCotForm(null); setCots(await listCotacoes(edit.id))
    } catch (e) { setMsg('Erro na cotação: ' + (e.message || e)) }
  }
  async function removerCotacao(id) { await deleteCotacao(id); setCots(await listCotacoes(edit.id)) }

  async function subirFoto(file) {
    if (!file) return
    setSubindo(true)
    try { const url = await uploadImagemMaterial(file); setEdit((e) => ({ ...e, img: url })) }
    catch (err) { setMsg('Erro no upload da foto: ' + (err.message || err) + ' (confira se existe um bucket público "catalogo" no Supabase)') }
    finally { setSubindo(false) }
  }

  async function load() { try { setRows(await listMateriais(false)) } catch { setRows([]) } }
  useEffect(() => { load(); listFornecedores().then(setForns).catch(() => {}) }, [])

  function abrirNovo() {
    setNovo(true)
    setCots([])
    setEdit({ id: '', superficie: 'piso', nome: '', padrao: 'medio', compra: '', mo: 0.4, venda: '', ambiente: '', descr: '', persiana: false, dormitorio: false, platibanda: false, img: '', fornecedor_id: '', ativo: true, visivel_cliente: false, ordem: 999 })
  }
  async function abrirEdit(m) {
    setNovo(false)
    setEdit({ ...m, compra: m.compra ?? '', mo: m.mo ?? '', venda: m.venda ?? '', fornecedor_id: m.fornecedor_id || '', visivel_cliente: m.visivel_cliente !== false })
    setCots([])
    try { setCots(await listCotacoes(m.id)) } catch { /* ignore */ }
  }
  async function salvar() {
    if (!edit.nome.trim()) { setMsg('Dê um nome ao material.'); return }
    setBusy(true)
    try {
      const id = novo ? (slug(edit.superficie) + '-' + slug(edit.nome) + '-' + Math.random().toString(36).slice(2, 5)) : edit.id
      const m = {
        id, superficie: edit.superficie, nome: edit.nome.trim(), padrao: edit.padrao,
        compra: edit.compra === '' ? null : Number(edit.compra),
        mo: edit.mo === '' ? null : Number(edit.mo),
        venda: edit.venda === '' ? null : Number(edit.venda),
        ambiente: edit.ambiente || null, descr: edit.descr || null,
        persiana: !!edit.persiana, dormitorio: !!edit.dormitorio, platibanda: !!edit.platibanda,
        img: edit.img || null, fornecedor_id: edit.fornecedor_id || null, ativo: !!edit.ativo,
        visivel_cliente: !!edit.visivel_cliente, ordem: Number(edit.ordem) || 0,
      }
      await upsertMaterial(m)
      setEdit(null); setNovo(false); await load()
    } catch (e) { setMsg('Erro ao salvar: ' + (e.message || e)) } finally { setBusy(false) }
  }
  async function remover(m) {
    if (!confirm(`Excluir "${m.nome}"? Não volta.`)) return
    await deleteMaterial(m.id); load()
  }
  async function toggle(m) { await upsertMaterial({ ...m, ativo: !m.ativo }); load() }

  if (!rows) return null
  const porSup = (sup) => rows.filter((r) => r.superficie === sup)

  return (
    <>
      <div className="topbar"><div className="crumb"><b>Materiais</b></div></div>
      <div className="content">
        <div className="pg-head">
          <div><h1 className="pg">Materiais</h1>
            <div className="pg-sub">As opções que o cliente escolhe no Monte sua casa. Adicione quantos quiser, com preço, padrão, imagem e fornecedor.</div></div>
          <button className="btn" onClick={abrirNovo}>+ Novo material</button>
        </div>
        {msg && <div className="muted" style={{ fontSize: 12.5, color: 'var(--crit,#b23)', margin: '0 0 10px' }}>{msg}</div>}

        {SUPERFICIES.map((s) => {
          const itens = porSup(s.key)
          return (
            <div key={s.key} style={{ marginBottom: 22 }}>
              <div className="sec-title">{s.label} <span className="muted" style={{ fontWeight: 400 }}>· {itens.length}</span></div>
              {itens.length === 0 ? <div className="muted" style={{ fontSize: 12.5 }}>Nenhum ainda.</div> : (
                <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
                    <tbody>
                      {itens.map((m) => (
                        <tr key={m.id} style={{ borderBottom: '1px solid var(--line2)', opacity: m.ativo ? 1 : 0.45 }}>
                          <td style={{ padding: '10px 14px', fontWeight: 600, fontSize: 13 }}>{m.nome}
                            {m.ambiente && <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}> · {m.ambiente}</span>}</td>
                          <td style={{ padding: '10px 10px', fontSize: 11.5 }}><span className="pill" style={{ background: m.padrao === 'alto' ? 'var(--accent-bg)' : 'var(--surface2)', padding: '2px 9px', borderRadius: 20 }}>{m.padrao}</span></td>
                          <td className="mono muted" style={{ padding: '10px 10px', fontSize: 12 }}>{m.venda != null ? ('venda ' + BRL(m.venda)) : (m.compra != null ? ('compra ' + BRL(m.compra) + (m.mo != null ? ' · mo ' + Math.round(m.mo * 100) + '%' : '')) : 'sem preço')}</td>
                          <td className="muted" style={{ padding: '10px 10px', fontSize: 11.5 }}>{forns.find((f) => f.id === m.fornecedor_id)?.nome || '—'}</td>
                          <td style={{ padding: '10px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button className="muted" title={m.visivel_cliente ? 'Aparece pro cliente no Monte sua casa' : 'Interno (só a equipe vê)'} onClick={() => upsertMaterial({ ...m, visivel_cliente: !m.visivel_cliente }).then(load)} style={{ fontSize: 11.5, cursor: 'pointer', marginRight: 10, color: m.visivel_cliente ? 'var(--ok,#2a7)' : 'var(--ink3)' }}>{m.visivel_cliente ? '👁 cliente' : '🔒 interno'}</button>
                            <button className="muted" title={m.ativo ? 'Desativar' : 'Ativar'} onClick={() => toggle(m)} style={{ fontSize: 12.5, cursor: 'pointer', marginRight: 10 }}>{m.ativo ? '● ativo' : '○ inativo'}</button>
                            <button className="muted" title="Editar / fornecedores" onClick={() => abrirEdit(m)} style={{ fontSize: 14, cursor: 'pointer', marginRight: 8 }}>✏️</button>
                            <button title="Excluir" onClick={() => remover(m)} style={{ fontSize: 15, cursor: 'pointer', color: 'var(--crit,#b23)', background: 'none', border: 'none' }}>×</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {edit && (
        <div onClick={() => setEdit(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 50, display: 'grid', placeItems: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: 20, width: 'min(560px,100%)', maxHeight: '88vh', overflowY: 'auto' }}>
            <div className="sec-title" style={{ marginTop: 0 }}>{novo ? 'Novo material' : 'Editar material'}</div>
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="field"><label>Nome</label><input style={inp} value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} placeholder="Ex: Porcelanato amadeirado 20×120" /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field"><label>Tipo</label>
                  <select style={inp} value={edit.superficie} onChange={(e) => setEdit({ ...edit, superficie: e.target.value })}>
                    {SUPERFICIES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select></div>
                <div className="field"><label>Padrão</label>
                  <select style={inp} value={edit.padrao} onChange={(e) => setEdit({ ...edit, padrao: e.target.value })}>
                    <option value="medio">Médio</option><option value="alto">Alto</option>
                  </select></div>
              </div>
              {edit.superficie === 'paisagismo' || edit.superficie === 'extra'
                ? <div className="field"><label>Preço de venda fixo (R$)</label><input type="number" style={inp} value={edit.venda} onChange={(e) => setEdit({ ...edit, venda: e.target.value })} placeholder="Ex: 8000" /></div>
                : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="field"><label>Custo material (R$)</label><input type="number" style={inp} value={edit.compra} onChange={(e) => setEdit({ ...edit, compra: e.target.value })} placeholder={edit.superficie === 'loucas' ? 'por kit' : 'por m²'} /></div>
                    <div className="field"><label>Mão de obra (% do material)</label><input type="number" step="0.01" style={inp} value={edit.mo} onChange={(e) => setEdit({ ...edit, mo: e.target.value })} placeholder="Ex: 0.4 = 40%" /></div>
                  </div>}
              {edit.superficie === 'loucas' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="field"><label>Ambiente de água</label>
                    <select style={inp} value={edit.ambiente || ''} onChange={(e) => setEdit({ ...edit, ambiente: e.target.value })}>
                      <option value="">—</option>{AMBIENTES_AGUA.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select></div>
                  <div className="field"><label>O que compõe o kit</label><input style={inp} value={edit.descr || ''} onChange={(e) => setEdit({ ...edit, descr: e.target.value })} /></div>
                </div>
              )}
              {edit.superficie === 'esquadria' && (
                <div style={{ display: 'flex', gap: 18, fontSize: 13 }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={!!edit.persiana} onChange={(e) => setEdit({ ...edit, persiana: e.target.checked })} /> Com persiana</label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={!!edit.dormitorio} onChange={(e) => setEdit({ ...edit, dormitorio: e.target.checked })} /> Padrão de dormitório</label>
                </div>
              )}
              {edit.superficie === 'telhado' && (
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 13 }}><input type="checkbox" checked={!!edit.platibanda} onChange={(e) => setEdit({ ...edit, platibanda: e.target.checked })} /> Para platibanda</label>
              )}
              <div className="field"><label>Fornecedor (opcional)</label>
                <select style={inp} value={edit.fornecedor_id || ''} onChange={(e) => setEdit({ ...edit, fornecedor_id: e.target.value })}>
                  <option value="">—</option>{forns.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select></div>
              <div className="field"><label>Imagem</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  {edit.img ? <img src={edit.img} alt="" style={{ width: 70, height: 48, objectFit: 'cover', borderRadius: 7, border: '1px solid var(--line)' }} /> : <div style={{ width: 70, height: 48, borderRadius: 7, border: '1px dashed var(--line)', display: 'grid', placeItems: 'center', fontSize: 10, color: 'var(--ink3)' }}>sem foto</div>}
                  <label style={{ cursor: 'pointer', color: 'var(--accent2,#b5603a)', fontWeight: 600, fontSize: 12.5 }}>
                    {subindo ? 'Subindo…' : (edit.img ? 'Trocar foto' : '+ Subir foto')}
                    <input type="file" accept="image/*" style={{ display: 'none' }} disabled={subindo} onChange={(e) => subirFoto(e.target.files[0])} />
                  </label>
                  {edit.img && <button type="button" className="muted" style={{ fontSize: 12, cursor: 'pointer', background: 'none', border: 'none' }} onClick={() => setEdit({ ...edit, img: '' })}>remover</button>}
                </div>
                <input style={{ ...inp, marginTop: 8, fontSize: 12 }} value={edit.img || ''} onChange={(e) => setEdit({ ...edit, img: e.target.value })} placeholder="ou cole uma URL de imagem" /></div>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 13 }}><input type="checkbox" checked={!!edit.ativo} onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })} /> Ativo</label>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 13 }}><input type="checkbox" checked={!!edit.visivel_cliente} onChange={(e) => setEdit({ ...edit, visivel_cliente: e.target.checked })} /> Aparece pro cliente (Monte sua casa)</label>
              </div>
            </div>

            {/* FORNECEDORES / COTAÇÕES do material (preço + mão de obra) */}
            <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="sec-title" style={{ margin: 0 }}>Fornecedores deste material <span className="muted" style={{ fontWeight: 400 }}>· {cots.length}</span></div>
                {!novo && edit.id && <button className="btn ghost" style={{ fontSize: 12, padding: '5px 10px', marginLeft: 'auto' }} onClick={novaCotacao}>+ fornecedor</button>}
              </div>
              {novo || !edit.id
                ? <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Salve o material primeiro pra adicionar fornecedores.</div>
                : <>
                    {cots.length === 0 && !cotForm && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Nenhum fornecedor ainda. Adicione quantos quiser, cada um com seu preço.</div>}
                    {cots.map((c) => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, padding: '8px 0', borderBottom: '1px solid var(--line2)' }}>
                        <div style={{ flex: 1 }}>
                          <b>{c.fornecedor_nome || 'fornecedor'}</b> · {BRL(c.valor)}/{c.unidade || 'un'}
                          {c.mo_valor != null && <span className="muted"> · mão de obra {BRL(c.mo_valor)}/{c.mo_unidade || 'm²'}{c.mo_fornecedor_nome ? ' (' + c.mo_fornecedor_nome + ')' : ' (mesmo fornecedor)'}</span>}
                          {c.condicao && <span className="muted"> · {c.condicao}</span>}
                        </div>
                        <button title="Excluir" onClick={() => removerCotacao(c.id)} style={{ cursor: 'pointer', color: 'var(--crit,#b23)', background: 'none', border: 'none', fontSize: 15 }}>×</button>
                      </div>
                    ))}
                    {cotForm && (
                      <div className="card" style={{ padding: 12, marginTop: 10, display: 'grid', gap: 8, background: 'var(--surface2)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <div className="field"><label>Fornecedor</label>
                            <select style={inp} value={cotForm.fornecedor_id} onChange={(e) => setCotForm({ ...cotForm, fornecedor_id: e.target.value })}>
                              <option value="">—</option>{forns.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                            </select></div>
                          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 6 }}>
                            <div className="field"><label>Preço material</label><input type="number" style={inp} value={cotForm.valor} onChange={(e) => setCotForm({ ...cotForm, valor: e.target.value })} /></div>
                            <div className="field"><label>un</label><input style={inp} value={cotForm.unidade} onChange={(e) => setCotForm({ ...cotForm, unidade: e.target.value })} /></div>
                          </div>
                        </div>
                        <div className="field"><label>Mão de obra</label>
                          <select style={inp} value={cotForm.mo_modo} onChange={(e) => setCotForm({ ...cotForm, mo_modo: e.target.value })}>
                            <option value="mesmo">Mesmo fornecedor do material</option>
                            <option value="terceiro">Terceiro (selecionar / preencher)</option>
                            <option value="sem">Sem mão de obra (só material)</option>
                          </select></div>
                        {cotForm.mo_modo !== 'sem' && (
                          <div style={{ display: 'grid', gridTemplateColumns: cotForm.mo_modo === 'terceiro' ? '1fr 1fr 1fr' : '1fr 1fr', gap: 6 }}>
                            {cotForm.mo_modo === 'terceiro' && (
                              <div className="field"><label>Quem faz</label>
                                <select style={inp} value={cotForm.mo_fornecedor_id} onChange={(e) => setCotForm({ ...cotForm, mo_fornecedor_id: e.target.value })}>
                                  <option value="">—</option>{forns.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                                </select></div>
                            )}
                            <div className="field"><label>Valor MO</label><input type="number" style={inp} value={cotForm.mo_valor} onChange={(e) => setCotForm({ ...cotForm, mo_valor: e.target.value })} /></div>
                            <div className="field"><label>un MO</label><input style={inp} value={cotForm.mo_unidade} onChange={(e) => setCotForm({ ...cotForm, mo_unidade: e.target.value })} /></div>
                          </div>
                        )}
                        <div className="field"><label>Condição (opcional)</label><input style={inp} value={cotForm.condicao} onChange={(e) => setCotForm({ ...cotForm, condicao: e.target.value })} placeholder="Ex: à vista, 30/60/90, frete incluso" /></div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button className="btn ghost" style={{ fontSize: 12.5 }} onClick={() => setCotForm(null)}>Cancelar</button>
                          <button className="btn" style={{ fontSize: 12.5 }} onClick={salvarCotacao}>Adicionar</button>
                        </div>
                      </div>
                    )}
                  </>}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn ghost" onClick={() => setEdit(null)}>Fechar</button>
              <button className="btn" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar material'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
