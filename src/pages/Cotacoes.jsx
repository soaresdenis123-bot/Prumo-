import { useEffect, useMemo, useState } from 'react'
import { listCotacoes, criarCotacao, updateCotacao, deleteCotacao, listProdutosObra, BRL } from '../lib/data'

const inp = { padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink)', fontSize: 13 }
const th = { textAlign: 'left', fontSize: 10.5, textTransform: 'uppercase', color: 'var(--ink3)', fontWeight: 700, padding: '10px 12px', borderBottom: '1px solid var(--line)' }
const OK_BG = 'var(--ok-bg, rgba(120,170,100,.12))'

function totaisPorCol(c) {
  const itens = c.itens || [], cols = c.cols || [], precos = c.precos || []
  return cols.map((_, ci) => itens.reduce((t, it, ii) => t + (Number(precos?.[ci]?.[ii]) || 0) * (Number(it.qtd) || 0), 0))
}
function melhorCol(totais) {
  let best = null
  totais.forEach((t, i) => { if (t > 0 && (best == null || t < totais[best])) best = i })
  return best
}
function normaliza(cols, itens, precos) {
  return cols.map((_, ci) => itens.map((__, ii) => {
    const v = precos?.[ci]?.[ii]
    return v == null || v === '' ? null : Number(v)
  }))
}

export default function Cotacoes({ obra }) {
  const [lista, setLista] = useState(null)
  const [sel, setSel] = useState(null)

  async function load() { setLista(await listCotacoes(obra.id)) }
  useEffect(() => { load() }, [obra.id])

  async function nova() {
    let itens = []
    try {
      const ps = await listProdutosObra(obra.id)
      itens = ps.map((x) => ({ item: x.item, un: x.unidade || 'un', qtd: Number(x.quantidade) || 1 }))
    } catch { /* sem lista de compras ainda */ }
    const titulo = 'Cotação ' + new Date().toLocaleDateString('pt-BR')
    const id = await criarCotacao(obra.id, { titulo, itens, cols: [], precos: [] })
    const atual = await listCotacoes(obra.id)
    setLista(atual)
    const nv = atual.find((c) => c.id === id)
    if (nv) setSel(nv)
  }
  async function remover(id) {
    if (!confirm('Excluir esta cotação?')) return
    await deleteCotacao(id); if (sel?.id === id) setSel(null); load()
  }

  if (!lista) return <div className="spin" />
  if (sel) return <Editor cot={sel} onBack={() => { setSel(null); load() }} />

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <span className="pill" style={{ background: 'var(--surface2)', color: 'var(--accent2)', fontWeight: 700 }}>Cotações desta obra</span>
        <span className="muted" style={{ fontSize: 12 }}>{lista.length}</span>
        <button className="btn" style={{ marginLeft: 'auto' }} onClick={nova}>+ Nova cotação</button>
      </div>
      {lista.length === 0 ? (
        <div className="center-note">Nenhuma cotação ainda. Crie uma — ela já traz os itens da lista de compras da obra, e você preenche o preço de cada fornecedor pra comparar lado a lado.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 14 }}>
          {lista.map((c) => {
            const totais = totaisPorCol(c)
            const melhor = melhorCol(totais)
            return (
              <div key={c.id} className="card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <button onClick={() => setSel(c)} style={{ textAlign: 'left', fontWeight: 700, fontSize: 14, color: 'var(--accent2)', cursor: 'pointer' }}>{c.titulo || 'Cotação'}</button>
                  <button className="muted" onClick={() => remover(c.id)} style={{ fontSize: 15 }}>×</button>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{(c.itens || []).length} itens · {(c.cols || []).length} fornecedores</div>
                {melhor != null && (
                  <div style={{ marginTop: 10, fontSize: 12.5 }}>Melhor: <b>{c.cols[melhor]?.nome}</b> <span className="mono" style={{ color: 'var(--ok)' }}>{BRL(totais[melhor])}</span></div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Editor({ cot, onBack }) {
  const [itens, setItens] = useState(cot.itens || [])
  const [cols, setCols] = useState(cot.cols || [])
  const [precos, setPrecos] = useState(() => normaliza(cot.cols || [], cot.itens || [], cot.precos || []))
  const [titulo, setTitulo] = useState(cot.titulo || 'Cotação')
  const [novoForn, setNovoForn] = useState('')
  const [novoItem, setNovoItem] = useState({ item: '', un: 'un', qtd: 1 })
  const [saved, setSaved] = useState(false)

  const totais = useMemo(() => cols.map((_, ci) => itens.reduce((t, it, ii) => t + (Number(precos?.[ci]?.[ii]) || 0) * (Number(it.qtd) || 0), 0)), [cols, itens, precos])
  const melhorTotal = useMemo(() => melhorCol(totais), [totais])

  function setPreco(ci, ii, v) {
    setPrecos((prev) => { const np = prev.map((col) => col.slice()); np[ci][ii] = v === '' ? null : Number(v); return np })
  }
  function addForn() {
    if (!novoForn.trim()) return
    setCols((c) => [...c, { nome: novoForn.trim() }])
    setPrecos((p) => [...p, itens.map(() => null)])
    setNovoForn('')
  }
  function delForn(ci) { setCols((c) => c.filter((_, i) => i !== ci)); setPrecos((p) => p.filter((_, i) => i !== ci)) }
  function addItem() {
    if (!novoItem.item.trim()) return
    setItens((it) => [...it, { item: novoItem.item.trim(), un: novoItem.un || 'un', qtd: Number(novoItem.qtd) || 1 }])
    setPrecos((p) => p.map((col) => [...col, null]))
    setNovoItem({ item: '', un: 'un', qtd: 1 })
  }
  function delItem(ii) { setItens((it) => it.filter((_, i) => i !== ii)); setPrecos((p) => p.map((col) => col.filter((_, i) => i !== ii))) }
  async function salvar() { await updateCotacao(cot.id, { titulo, itens, cols, precos }); setSaved(true); setTimeout(() => setSaved(false), 1600) }
  function minLinha(ii) {
    let best = null
    cols.forEach((_, ci) => { const v = Number(precos?.[ci]?.[ii]); if (v > 0 && (best == null || v < best)) best = v })
    return best
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <button className="btn ghost" onClick={onBack} style={{ fontSize: 12.5 }}>← Voltar</button>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} style={{ ...inp, fontWeight: 700, minWidth: 220 }} />
        <button className="btn" style={{ marginLeft: 'auto' }} onClick={salvar}>{saved ? 'Salvo ✓' : 'Salvar'}</button>
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input placeholder="Adicionar fornecedor…" value={novoForn} onChange={(e) => setNovoForn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addForn()} style={{ ...inp, minWidth: 180 }} />
        <button className="btn ghost" onClick={addForn}>+ Fornecedor</button>
        <span style={{ width: 1, height: 22, background: 'var(--line)', margin: '0 4px' }} />
        <input placeholder="Adicionar item…" value={novoItem.item} onChange={(e) => setNovoItem({ ...novoItem, item: e.target.value })} style={{ ...inp, flex: 2, minWidth: 150 }} />
        <input type="number" placeholder="Qtd" value={novoItem.qtd} onChange={(e) => setNovoItem({ ...novoItem, qtd: e.target.value })} style={{ ...inp, width: 64, textAlign: 'right' }} />
        <input placeholder="Un" value={novoItem.un} onChange={(e) => setNovoItem({ ...novoItem, un: e.target.value })} style={{ ...inp, width: 60 }} />
        <button className="btn ghost" onClick={addItem}>+ Item</button>
      </div>

      {itens.length === 0 ? (
        <div className="center-note">Sem itens. Adicione itens acima (a cotação criada a partir de uma obra com lista de compras já vem preenchida).</div>
      ) : (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 520 + cols.length * 120 }}>
            <thead>
              <tr>
                <th style={th}>Item</th>
                <th style={{ ...th, textAlign: 'right' }}>Qtd</th>
                {cols.map((c, ci) => (
                  <th key={ci} style={{ ...th, textAlign: 'right', background: ci === melhorTotal ? OK_BG : undefined }}>
                    {c.nome}
                    <button className="muted" onClick={() => delForn(ci)} title="Remover fornecedor" style={{ marginLeft: 6, fontSize: 13 }}>×</button>
                  </th>
                ))}
                <th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {itens.map((it, ii) => {
                const mn = minLinha(ii)
                return (
                  <tr key={ii} style={{ borderBottom: '1px solid var(--line2)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600, fontSize: 13 }}>{it.item}</td>
                    <td className="mono" style={{ padding: '8px 12px', textAlign: 'right', fontSize: 12.5, whiteSpace: 'nowrap' }}>{it.qtd} {it.un}</td>
                    {cols.map((_, ci) => {
                      const v = precos?.[ci]?.[ii]
                      const ehMin = mn != null && Number(v) === mn && Number(v) > 0
                      return (
                        <td key={ci} style={{ padding: '6px 10px', textAlign: 'right', background: ehMin ? OK_BG : undefined }}>
                          <input type="number" value={v == null ? '' : v} placeholder="—" onChange={(e) => setPreco(ci, ii, e.target.value)}
                            style={{ ...inp, width: 92, padding: '5px 7px', textAlign: 'right', fontFamily: 'IBM Plex Mono', fontSize: 12.5, color: ehMin ? 'var(--ok)' : 'var(--ink)', fontWeight: ehMin ? 700 : 400 }} />
                        </td>
                      )
                    })}
                    <td style={{ padding: '8px 12px', textAlign: 'right' }}><button className="muted" onClick={() => delItem(ii)} style={{ fontSize: 14 }}>×</button></td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid var(--line)' }}>
                <td style={{ padding: '10px 12px', fontWeight: 700, fontSize: 12.5 }} colSpan={2}>Total</td>
                {cols.map((_, ci) => (
                  <td key={ci} className="mono" style={{ padding: '10px 10px', textAlign: 'right', fontWeight: 700, fontSize: 13, color: ci === melhorTotal ? 'var(--ok)' : 'var(--ink)' }}>
                    {BRL(totais[ci])}{ci === melhorTotal && totais[ci] > 0 ? ' ✓' : ''}
                  </td>
                ))}
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="muted" style={{ fontSize: 11.5, marginTop: 12 }}>
        O menor preço de cada item fica destacado em verde, e o fornecedor com o menor total leva o ✓. Lembre de <b>Salvar</b> ao terminar.
      </div>
    </div>
  )
}
