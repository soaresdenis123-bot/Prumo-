import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { listObras, progresso, BRL, resumoVendas, resumoCaixaGeral } from '../lib/data'
import { useAuth } from '../lib/auth'

const finDe = (o) => (Array.isArray(o.obra_financeiro) ? o.obra_financeiro[0] : o.obra_financeiro) || {}
export const orcadoDe = (o) => finDe(o).orcado || 0
export const metaCustoDe = (o) => finDe(o).meta_custo || 0

function seg(etapas) {
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {etapas.map((e) => (
        <div
          key={e.id}
          title={`${e.nome}: ${e.status === 'concluida' ? 'Concluída' : e.status === 'andamento' ? e.pct + '%' : 'Pendente'}`}
          style={{
            flex: 1, height: 8, borderRadius: 2,
            background: e.status === 'concluida' ? 'var(--ok)' : e.status === 'andamento' ? 'var(--prog)' : 'var(--line)',
          }}
        />
      ))}
    </div>
  )
}

export default function Painel() {
  const { isStaff, papel } = useAuth()
  const nav = useNavigate()
  const [obras, setObras] = useState(null)
  const [vendas, setVendas] = useState(null)
  const [caixa, setCaixa] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    listObras().then(setObras).catch((e) => setErr(e.message))
  }, [])
  useEffect(() => {
    if (!isStaff) return
    resumoVendas().then(setVendas).catch(() => {})
    resumoCaixaGeral().then(setCaixa).catch(() => {})
  }, [isStaff])

  if (err) return <div className="content"><div className="center-note">Erro ao carregar: {err}</div></div>
  if (!obras) return <div className="spin" />

  const ativas = obras.filter((o) => o.status === 'ativa').length
  const pmed = obras.length ? Math.round(obras.reduce((t, o) => t + progresso(o.etapas), 0) / obras.length) : 0
  const orc = obras.reduce((t, o) => t + orcadoDe(o), 0)

  return (
    <>
      <div className="topbar"><div className="crumb"><b>Painel</b></div>
        <span className="chip-role">{papel === 'admin' ? 'Administrador' : papel === 'gestor' ? 'Gestor' : 'Execução'}</span></div>
      <div className="content">
        <div className="pg-head">
          <div><h1 className="pg">Painel de obras</h1><div className="pg-sub">Obras do Grupo MS</div></div>
          {isStaff && (
            <Link to="/nova" className="btn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>Nova obra
            </Link>
          )}
        </div>

        {isStaff && vendas && (
          <div className="card" style={{ padding: 18, marginBottom: 16 }}>
            <div className="sec-title" style={{ margin: '0 0 12px' }}>Pipeline de vendas <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>· do CRM</span></div>
            <div className="grid-kpi" style={{ marginBottom: 16 }}>
              <div className="card kpi"><div className="k">Leads no funil</div><div className="v">{vendas.total}</div><div className="dsc">total</div></div>
              <div className="card kpi"><div className="k">Em aberto</div><div className="v">{vendas.aberto}</div><div className="dsc">em negociação</div></div>
              <div className="card kpi"><div className="k">Valor em pipeline</div><div className="v">{BRL(vendas.pipeVal)}</div><div className="dsc">potencial</div></div>
              <div className="card kpi"><div className="k">Conversão</div><div className="v">{vendas.conv}%</div><div className="dsc">proposta → fechado</div></div>
            </div>
            {vendas.porEtapa.map((e) => {
              const mx = Math.max(1, ...vendas.porEtapa.map((x) => x.n))
              return (
                <div key={e.lbl} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, fontSize: 12 }}>
                  <div style={{ flex: '0 0 110px', textAlign: 'right', color: 'var(--ink3)' }}>{e.lbl}</div>
                  <div style={{ flex: 1, height: 16, background: 'var(--line2)', borderRadius: 5, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: (e.n / mx * 100) + '%', background: 'var(--accent)', borderRadius: 5 }} />
                  </div>
                  <div className="mono" style={{ flex: '0 0 32px', fontWeight: 600 }}>{e.n}</div>
                </div>
              )
            })}
          </div>
        )}

        <div className="grid-kpi" style={{ gridTemplateColumns: isStaff ? '' : 'repeat(3,1fr)' }}>
          <div className="card kpi"><div className="k">Obras ativas</div><div className="v">{ativas}</div><div className="dsc">em andamento</div></div>
          <div className="card kpi"><div className="k">Progresso médio</div><div className="v">{pmed}%</div><div className="dsc">das etapas</div></div>
          {isStaff && <div className="card kpi"><div className="k">Orçado (total)</div><div className="v">{BRL(orc)}</div><div className="dsc">contratos em curso</div></div>}
          <div className="card kpi"><div className="k">Total de obras</div><div className="v">{obras.length}</div><div className="dsc">cadastradas</div></div>
        </div>

        {isStaff && caixa && (
          <div className="grid-kpi" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 16 }}>
            <div className="card kpi"><div className="k">Custos lançados</div><div className="v">{BRL(caixa.total)}</div><div className="dsc">todas as obras</div></div>
            <div className="card kpi"><div className="k">Pago</div><div className="v" style={{ color: 'var(--ok)' }}>{BRL(caixa.pago)}</div><div className="dsc">liquidado</div></div>
            <div className="card kpi"><div className="k">Pendente</div><div className="v" style={{ color: 'var(--warn)' }}>{BRL(caixa.pendente)}</div><div className="dsc">a pagar</div></div>
          </div>
        )}

        <div className="card" style={{ padding: 18 }}>
          <div className="sec-title" style={{ margin: '0 0 12px' }}>Progresso por obra</div>
          {obras.length === 0 && <div className="muted">Nenhuma obra ainda. Clique em “Nova obra”.</div>}
          {obras.map((o) => {
            const p = progresso(o.etapas)
            const dn = o.etapas.filter((e) => e.status === 'concluida').length
            const st = p >= 100 ? 'ok' : p > 0 ? 'prog' : 'pend'
            const lab = p >= 100 ? 'Concluída' : p > 0 ? 'Em obra' : 'Início'
            const prox = o.etapas.find((e) => e.status !== 'concluida')
            return (
              <div key={o.id} onClick={() => nav('/obra/' + o.id)}
                style={{ padding: '14px 0', borderBottom: '1px solid var(--line2)', cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9, gap: 10 }}>
                  <div style={{ minWidth: 0 }}><b>{o.nome}</b> <span className="muted" style={{ fontSize: 12 }}>· {o.cidade || '—'} · {o.padrao || '—'}</span></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
                    <span className="mono" style={{ fontWeight: 600, fontSize: 15 }}>{p}%</span>
                    <span className={'pill ' + st}><span className="d" />{lab}</span>
                  </div>
                </div>
                {seg(o.etapas)}
                <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
                  {dn} de {o.etapas.length} etapas concluídas{prox ? ' · próxima: ' + prox.nome : ''}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
