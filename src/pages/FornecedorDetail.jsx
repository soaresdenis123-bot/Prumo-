import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  getFornecedor, listProdutos, addProduto, updateProduto, deleteProduto, addProdutosBulk,
  uploadCatalogoImagem, catalogoImagemUrl, listArquivos, uploadPortfolioArquivo, arquivoUrl, deleteArquivo, BRL,
  updateFornecedor,
} from '../lib/data'

const inp = { padding: '9px 11px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink)', fontSize: 13 }
export const CATS_PRODUTO = ['Elétrica', 'Luminárias', 'Revestimentos', 'Acabamentos', 'Louças / Metais', 'Jardinagem', 'Esquadrias', 'Hidráulica', 'Marcenaria', 'Outros']

function mapRow(obj) {
  const keys = Object.keys(obj)
  const find = (re) => keys.find((k) => re.test(k))
  const kp = find(/produto|item|descri|material|nome/i)
  const ku = find(/unidade|^un$|medida|und/i)
  const kv = find(/valor|pre[çc]o|r\$|custo|unit/i)
  const produto = kp ? String(obj[kp]).trim() : ''
  const valorRaw = kv ? String(obj[kv]).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') : '0'
  return { produto, unidade: ku ? String(obj[ku]).trim() : 'un', valor: Number(valorRaw) || 0 }
}

export default function FornecedorDetail() {
  const { id } = useParams()
  const fileRef = useRef()
  const [forn, setForn] = useState(null)
  const [prods, setProds] = useState([])
  const [p, setP] = useState({ produto: '', categoria: '', unidade: 'un', valor: '', preco_cliente: '' })
  const [preview, setPreview] = useState(null)
  const [err, setErr] = useState('')
  const [editF, setEditF] = useState(false)
  const [fForm, setFForm] = useState({ nome: '', contato: '', tipo: 'material', categoria: '' })
  const [margem, setMargem] = useState('')

  async function load() {
    try { setForn(await getFornecedor(id)); setProds(await listProdutos(id)) }
    catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [id])
  useEffect(() => { if (forn) setFForm({ nome: forn.nome || '', contato: forn.contato || '', tipo: forn.tipo || 'material', categoria: forn.categoria || '' }) }, [forn])

  async function salvarForn() { await updateFornecedor(id, fForm); setEditF(false); load() }

  // Relação de materiais pra enviar ao fornecedor (pedir cotação / preço atualizado)
  function exportarCSV() {
    const linhas = [['Produto', 'Unidade', 'Preço atual (R$)', 'Novo preço (R$)']]
    prods.forEach((x) => linhas.push([x.produto, x.unidade || 'un', String(Number(x.valor) || 0).replace('.', ','), '']))
    const csv = linhas.map((l) => l.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'relacao_' + (forn.nome || 'fornecedor').replace(/[^\w]/g, '_') + '.csv'
    a.click()
  }
  function copiarLista() {
    if (!prods.length) { alert('Esse fornecedor ainda não tem itens pra listar.'); return }
    const txt = 'Relação de materiais — ' + (forn.nome || '') + '\n\n' +
      prods.map((x, i) => (i + 1) + '. ' + x.produto + ' (' + (x.unidade || 'un') + ')').join('\n') +
      '\n\nPode nos passar o preço atualizado de cada item? Obrigado.'
    navigator.clipboard.writeText(txt)
      .then(() => alert('Lista copiada! É só colar no WhatsApp ou e-mail do fornecedor.'))
      .catch(() => alert('Não consegui copiar automaticamente. Tente de novo.'))
  }

  // margem automática: preço de cliente = custo + margem %, em todos os itens
  async function aplicarMargem() {
    const m = Number(margem)
    if (margem === '' || Number.isNaN(m)) { alert('Informe a margem em %.'); return }
    const alvo = prods.filter((x) => (Number(x.valor) || 0) > 0)
    if (!alvo.length) { alert('Nenhum item com custo preenchido pra calcular.'); return }
    if (!confirm('Aplicar margem de ' + m + '% em ' + alvo.length + ' itens? Isso recalcula o preço de cliente a partir do custo.')) return
    for (const x of alvo) await updateProduto(x.id, { preco_cliente: Math.round((Number(x.valor) || 0) * (1 + m / 100)) })
    setMargem(''); load()
  }

  async function add() {
    if (!p.produto.trim()) return
    await addProduto(id, {
      produto: p.produto, categoria: p.categoria || forn.categoria || '', unidade: p.unidade || 'un',
      valor: Number(p.valor) || 0, preco_cliente: p.preco_cliente === '' ? null : Number(p.preco_cliente),
    })
    setP({ produto: '', categoria: p.categoria, unidade: 'un', valor: '', preco_cliente: '' }); load()
  }
  async function del(pid) { await deleteProduto(pid); load() }
  async function patch(pid, fields) { await updateProduto(pid, fields); load() }

  function onFile(e) {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const XLSX = await import('xlsx')
        const wb = XLSX.read(ev.target.result, { type: 'array' })
        const sheet = wb.Sheets[wb.SheetNames[0]]
        const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
        const rows = json.map(mapRow).filter((r) => r.produto)
        if (rows.length === 0) { setErr('Não encontrei colunas de produto/valor na planilha.'); return }
        setPreview(rows); setErr('')
      } catch (e2) { setErr('Falha ao ler o arquivo: ' + e2.message) }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }
  async function confirmarImport() { await addProdutosBulk(id, preview); setPreview(null); load() }

  if (err && !forn) return <div className="content"><div className="center-note">Erro: {err}</div></div>
  if (!forn) return <div className="spin" />

  const noCat = prods.filter((x) => x.no_catalogo).length

  return (
    <>
      <div className="topbar"><div className="crumb"><Link to="/fornecedores">Fornecedores</Link> / <b>{forn.nome}</b></div><span className="chip-role">Interno</span></div>
      <div className="content">
        <div className="pg-head">
          <div><h1 className="pg">{forn.nome}</h1>
            <div className="pg-sub">{forn.categoria ? forn.categoria + ' · ' : ''}{prods.length} itens · <b>{noCat}</b> no catálogo do cliente</div></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn ghost" onClick={copiarLista} title="Copiar a relação pra colar no WhatsApp/e-mail do fornecedor">
              <svg viewBox="0 0 24 24" width="15" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 012-2h10" /></svg>
              Copiar relação
            </button>
            <button className="btn ghost" onClick={exportarCSV} title="Baixar a relação de materiais em planilha pra enviar ao fornecedor">
              <svg viewBox="0 0 24 24" width="15" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" /></svg>
              Exportar relação
            </button>
            <button className="btn ghost" onClick={() => fileRef.current.click()}>
              <svg viewBox="0 0 24 24" width="15" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21V9m0 0l-4 4m4-4l4 4M4 7V5a2 2 0 012-2h12a2 2 0 012 2v2" /></svg>
              Importar planilha
            </button>
          </div>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={onFile} />
        </div>

        {/* Dados do fornecedor */}
        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="sec-title" style={{ margin: 0 }}>Dados do fornecedor</div>
            <button className="btn ghost" style={{ marginLeft: 'auto', fontSize: 12.5 }} onClick={() => (editF ? salvarForn() : setEditF(true))}>{editF ? 'Salvar' : 'Editar'}</button>
            {editF && <button className="muted" style={{ fontSize: 12.5 }} onClick={() => { setEditF(false); setFForm({ nome: forn.nome || '', contato: forn.contato || '', tipo: forn.tipo || 'material', categoria: forn.categoria || '' }) }}>Cancelar</button>}
          </div>
          {editF ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <input placeholder="Nome" value={fForm.nome} onChange={(e) => setFForm({ ...fForm, nome: e.target.value })} style={{ ...inp, flex: 2, minWidth: 160 }} />
              <input placeholder="Contato (telefone / WhatsApp / e-mail)" value={fForm.contato} onChange={(e) => setFForm({ ...fForm, contato: e.target.value })} style={{ ...inp, flex: 2, minWidth: 180 }} />
              <select value={fForm.tipo} onChange={(e) => setFForm({ ...fForm, tipo: e.target.value })} style={inp}>
                <option value="material">Material</option><option value="mao_obra">Mão de obra</option>
              </select>
              <input placeholder="Categoria" value={fForm.categoria} onChange={(e) => setFForm({ ...fForm, categoria: e.target.value })} style={{ ...inp, flex: 1, minWidth: 140 }} />
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginTop: 10, fontSize: 13 }}>
              <div><div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: .4 }}>Contato</div><div>{forn.contato || '—'}</div></div>
              <div><div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: .4 }}>Tipo</div><div>{forn.tipo === 'mao_obra' ? 'Mão de obra' : 'Material'}</div></div>
              <div><div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: .4 }}>Categoria</div><div>{forn.categoria || '—'}</div></div>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '12px 16px', marginBottom: 16, background: 'var(--surface2)', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span style={{ fontSize: 18 }}>🔒</span>
          <div style={{ fontSize: 12.5, color: 'var(--ink2)' }}>
            O <b>custo</b> e o nome do fornecedor são internos. O cliente só vê o que estiver com <b>“no catálogo”</b> ligado — por categoria, com a imagem e o <b>preço de cliente</b> (sua margem). Ele nunca sabe de quem veio.
          </div>
        </div>

        {err && <div style={{ color: 'var(--crit)', fontSize: 13, marginBottom: 12 }}>{err}</div>}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          <div className="sec-title" style={{ margin: 0 }}>Itens &amp; preços</div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>Margem automática</span>
            <input type="number" placeholder="%" value={margem} onChange={(e) => setMargem(e.target.value)} style={{ ...inp, width: 68, textAlign: 'right' }} />
            <button className="btn ghost" style={{ fontSize: 12.5 }} onClick={aplicarMargem}>Aplicar a todos</button>
          </div>
        </div>
        <div className="muted" style={{ fontSize: 11, margin: '6px 0 12px' }}>Calcula o <b>preço de cliente</b> = custo + margem %, em todos os itens com custo preenchido.</div>

        {preview && (
          <div className="card" style={{ padding: 18, marginBottom: 18, border: '1px solid var(--accent)' }}>
            <div className="sec-title" style={{ marginTop: 0 }}>Prévia da importação · {preview.length} produtos</div>
            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th}>Produto</th><th style={th}>Un.</th><th style={{ ...th, textAlign: 'right' }}>Custo</th></tr></thead>
                <tbody>{preview.map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--line2)' }}>
                    <td style={{ padding: '7px 10px', fontSize: 12.5 }}>{r.produto}</td>
                    <td style={{ padding: '7px 10px', fontSize: 12.5 }} className="muted">{r.unidade}</td>
                    <td className="mono" style={{ padding: '7px 10px', textAlign: 'right', fontSize: 12.5 }}>{BRL(r.valor)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
              <button className="btn ghost" onClick={() => setPreview(null)}>Cancelar</button>
              <button className="btn" onClick={confirmarImport}>Importar {preview.length} produtos</button>
            </div>
          </div>
        )}

        <div className="card" style={{ padding: 16, marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input placeholder="Produto *" value={p.produto} onChange={(e) => setP({ ...p, produto: e.target.value })} style={{ ...inp, flex: 3, minWidth: 150 }} />
            <select value={p.categoria} onChange={(e) => setP({ ...p, categoria: e.target.value })} style={{ ...inp, flex: 2, minWidth: 130 }}>
              <option value="">Categoria…</option>{CATS_PRODUTO.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input placeholder="Un." value={p.unidade} onChange={(e) => setP({ ...p, unidade: e.target.value })} style={{ ...inp, width: 70 }} />
            <input type="number" placeholder="Custo" value={p.valor} onChange={(e) => setP({ ...p, valor: e.target.value })} style={{ ...inp, width: 100, textAlign: 'right', fontFamily: 'IBM Plex Mono' }} />
            <input type="number" placeholder="Preço cliente" value={p.preco_cliente} onChange={(e) => setP({ ...p, preco_cliente: e.target.value })} style={{ ...inp, width: 120, textAlign: 'right', fontFamily: 'IBM Plex Mono' }} />
            <button className="btn" onClick={add}>+ Adicionar</button>
          </div>
        </div>

        {prods.length === 0 ? (
          <div className="center-note">Nenhum produto ainda. Adicione acima ou importe uma planilha (.xlsx / .csv).</div>
        ) : (
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
              <thead><tr>
                <th style={th}>Foto</th><th style={th}>Produto</th><th style={th}>Categoria</th>
                <th style={{ ...th, textAlign: 'right' }}>Custo</th><th style={{ ...th, textAlign: 'right' }}>Preço cliente</th>
                <th style={{ ...th, textAlign: 'center' }}>No catálogo</th><th style={th}></th>
              </tr></thead>
              <tbody>{prods.map((x) => <ProdRow key={x.id} x={x} fornId={id} onPatch={patch} onDel={del} />)}</tbody>
            </table>
          </div>
        )}
        <div className="muted" style={{ fontSize: 11.5, marginTop: 14 }}>
          Dica: a planilha pode ter colunas “Produto”, “Unidade” e “Valor”. O custo aparece no Orçamento ao puxar do fornecedor; o <b>preço de cliente</b> é o que o cliente vê na personalização.
        </div>

        <div className="sec-title" style={{ marginTop: 22 }}>Portfólio</div>
        <PortfolioPdf fornId={id} />
      </div>
    </>
  )
}

function ProdRow({ x, fornId, onPatch, onDel }) {
  const imgRef = useRef()
  const [busy, setBusy] = useState(false)
  const url = catalogoImagemUrl(x.imagem_path)
  async function upImg(e) {
    const file = e.target.files?.[0]; if (!file) return
    setBusy(true)
    try { const path = await uploadCatalogoImagem(fornId, file); await onPatch(x.id, { imagem_path: path }) }
    catch (err) { alert('Falha na imagem: ' + err.message) }
    setBusy(false); e.target.value = ''
  }
  return (
    <tr style={{ borderBottom: '1px solid var(--line2)' }}>
      <td style={{ padding: '8px 14px' }}>
        <button onClick={() => imgRef.current.click()} title="Enviar foto" disabled={busy}
          style={{ width: 46, height: 46, borderRadius: 8, border: '1px dashed var(--line)', background: url ? `center/cover no-repeat url(${url})` : 'var(--surface2)', cursor: 'pointer', color: 'var(--ink3)', fontSize: 18 }}>
          {url ? '' : (busy ? '…' : '+')}
        </button>
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={upImg} />
      </td>
      <td style={{ padding: '8px 14px', fontWeight: 600, fontSize: 13 }}>{x.produto}</td>
      <td style={{ padding: '8px 14px' }}>
        <select value={x.categoria || ''} onChange={(e) => onPatch(x.id, { categoria: e.target.value })}
          style={{ ...inp, padding: '5px 8px', fontSize: 12 }}>
          <option value="">—</option>{CATS_PRODUTO.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </td>
      <td className="mono" style={{ padding: '8px 14px', textAlign: 'right', fontSize: 12.5, color: 'var(--ink3)' }}>{BRL(x.valor)}</td>
      <td style={{ padding: '8px 14px', textAlign: 'right' }}>
        <input type="number" defaultValue={x.preco_cliente ?? ''} placeholder="—" onBlur={(e) => onPatch(x.id, { preco_cliente: e.target.value === '' ? null : Number(e.target.value) })}
          style={{ ...inp, width: 90, padding: '5px 8px', textAlign: 'right', fontFamily: 'IBM Plex Mono', fontSize: 12.5 }} />
      </td>
      <td style={{ padding: '8px 14px', textAlign: 'center' }}>
        <input type="checkbox" checked={!!x.no_catalogo} onChange={(e) => onPatch(x.id, { no_catalogo: e.target.checked })}
          style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }} />
      </td>
      <td style={{ padding: '8px 14px', textAlign: 'right' }}><button className="muted" onClick={() => onDel(x.id)} style={{ fontSize: 15 }}>×</button></td>
    </tr>
  )
}
const th = { textAlign: 'left', fontSize: 10.5, textTransform: 'uppercase', color: 'var(--ink3)', fontWeight: 700, padding: '11px 14px', borderBottom: '1px solid var(--line)' }

function PortfolioPdf({ fornId }) {
  const pdfRef = useRef()
  const [arqs, setArqs] = useState([])
  const [busy, setBusy] = useState(false)
  const [cliente, setCliente] = useState(false)
  const [cat, setCat] = useState('')
  async function load() { try { setArqs(await listArquivos(fornId)) } catch { /* noop */ } }
  useEffect(() => { load() }, [fornId])
  async function up(e) {
    const file = e.target.files?.[0]; if (!file) return
    setBusy(true)
    try { await uploadPortfolioArquivo(fornId, file, { cliente, categoria: cat }); await load() } catch (err) { alert('Falha: ' + err.message) }
    setBusy(false); e.target.value = ''
  }
  async function abrir(a) { const u = await arquivoUrl(a); if (u) window.open(u, '_blank') }
  async function rem(id) { await deleteArquivo(id); load() }
  return (
    <div className="card" style={{ padding: 16, marginBottom: 18 }}>
      <div className="sec-title" style={{ marginTop: 0 }}>Portfólio em PDF</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
          <input type="checkbox" checked={cliente} onChange={(e) => setCliente(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--accent)' }} />
          Mostrar pro cliente
        </label>
        {cliente && (
          <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ ...inp, padding: '6px 8px', fontSize: 12.5 }}>
            <option value="">Categoria…</option>{CATS_PRODUTO.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <button className="btn ghost" style={{ marginLeft: 'auto', fontSize: 12.5 }} disabled={busy} onClick={() => pdfRef.current.click()}>{busy ? 'Enviando…' : '+ Anexar PDF'}</button>
        <input ref={pdfRef} type="file" accept=".pdf,application/pdf" hidden onChange={up} />
      </div>
      <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>
        {cliente ? '⚠ Esse PDF fica visível pro cliente na personalização — use um catálogo sem a marca/logo do fornecedor.' : 'PDF interno (só a equipe vê). Marque “mostrar pro cliente” pra virar catálogo de escolha.'}
      </div>
      {arqs.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {arqs.map((a) => (
            <span key={a.id} className="doc-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 10px', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12.5 }}>
              <a onClick={() => abrir(a)} style={{ cursor: 'pointer', color: 'var(--accent2)' }}>📄 {a.nome || 'portfolio.pdf'}</a>
              {a.no_catalogo && <span className="pill ok" style={{ fontSize: 10 }}>cliente{a.categoria ? ' · ' + a.categoria : ''}</span>}
              <button className="muted" onClick={() => rem(a.id)} title="Remover" style={{ fontSize: 14 }}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
