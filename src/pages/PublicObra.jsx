import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getObraPublica, progresso } from '../lib/data'
import PlumbMark from '../components/PlumbMark'
import CasaProgresso from '../components/CasaProgresso'

export default function PublicObra() {
  const { token } = useParams()
  const [obra, setObra] = useState(undefined) // undefined=carregando, null=inválido
  const [err, setErr] = useState('')

  useEffect(() => {
    getObraPublica(token).then(setObra).catch((e) => { setErr(e.message); setObra(null) })
  }, [token])

  const header = (
    <div style={{ borderBottom: '1px solid var(--line)', padding: '14px 24px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <PlumbMark size={26} ink="var(--ink)" />
      <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-.3px' }}>Prumo<span style={{ color: 'var(--accent)' }}>.</span></div>
      <div className="muted" style={{ marginLeft: 'auto', fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase' }}>MS Construções</div>
    </div>
  )

  if (obra === undefined) return <>{header}<div className="spin" /></>
  if (obra === null)
    return <>{header}<div className="center-note">Link inválido ou expirado. {err && <div style={{ fontSize: 12, marginTop: 8 }}>{err}</div>}Fale com a equipe da MS.</div></>

  const p = progresso(obra.etapas || [])
  const done = (obra.etapas || []).filter((e) => e.status === 'concluida').length
  const curr = (obra.etapas || []).find((e) => e.status === 'andamento')
  const diasRest = diasAte(obra.previsao)
  const cam = camEmbed(obra.camera_url)

  return (
    <>
      {header}
      <div className="content" style={{ maxWidth: 820, margin: '0 auto' }}>
        <div className="portal-hero">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 11, letterSpacing: '.2em', textTransform: 'uppercase', color: 'var(--accent)' }}>Sua obra · MS Construções</div>
              <div className="big">{obra.nome}</div>
              <div style={{ color: 'var(--side-mut)', fontSize: 13 }}>
                {[obra.endereco, obra.cidade].filter(Boolean).join(', ')}{obra.previsao ? (([obra.endereco, obra.cidade].filter(Boolean).length ? ' · ' : '') + 'Entrega prevista ' + fmt(obra.previsao)) : ''}
              </div>
              <div style={{ display: 'flex', gap: 22, marginTop: 16, flexWrap: 'wrap' }}>
                <div><div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{done}/{(obra.etapas || []).length}</div><div style={{ fontSize: 11, color: 'var(--side-mut)' }}>etapas concluídas</div></div>
                <div><div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{curr ? curr.nome.split(' ')[0] : '—'}</div><div style={{ fontSize: 11, color: 'var(--side-mut)' }}>etapa atual</div></div>
                {obra.previsao && <div><div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{fmt(obra.previsao)}</div><div style={{ fontSize: 11, color: 'var(--side-mut)' }}>entrega prevista</div></div>}
                {diasRest != null && diasRest >= 0 && <div><div className="mono" style={{ fontSize: 20, fontWeight: 600 }}>{diasRest}</div><div style={{ fontSize: 11, color: 'var(--side-mut)' }}>dias restantes</div></div>}
              </div>
            </div>
            <div className="ring" style={{ '--p': p }}><b>{p}%</b></div>
          </div>
        </div>

        {cam && (
          <div className="card" style={{ padding: 16, marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="sec-title" style={{ margin: 0 }}>Câmera ao vivo da obra</div>
              <span className="pill prog" style={{ marginLeft: 'auto' }}><span className="d" />Ao vivo</span>
            </div>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', marginTop: 12, borderRadius: 12, overflow: 'hidden', background: '#000' }}>
              {cam.type === 'iframe'
                ? <iframe src={cam.src} title="Câmera da obra" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
                : <video src={cam.src} controls autoPlay muted playsInline style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Monitoramento da obra em tempo real.</div>
          </div>
        )}

        <div style={{ marginTop: 20 }}>
          <div className="sec-title">Sua casa, sendo construída</div>
          <CasaProgresso etapas={obra.etapas} pavimentos={obra.pavimentos} />
          <div className="muted" style={{ fontSize: 12, textAlign: 'center', marginTop: 8 }}>Do esqueleto em steel frame até a chave na mão — a ilustração avança conforme sua obra.</div>
        </div>

        {obra.rendersUrls && obra.rendersUrls.length > 0 && (
          <div className="card" style={{ padding: '16px 20px', marginTop: 20 }}>
            <div className="sec-title" style={{ paddingTop: 6 }}>Projeto · como vai ficar</div>
            <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>As imagens do seu projeto. Acompanhe a obra chegando cada vez mais perto delas.</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {obra.rendersUrls.map((r) => (
                <a key={r.id} href={r.url} target="_blank" rel="noreferrer">
                  <img src={r.url} alt={r.nome || 'Render do projeto'} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12, border: '1px solid var(--line)' }} />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="card" style={{ padding: '8px 20px', marginTop: 20 }}>
          <div className="sec-title" style={{ paddingTop: 14 }}>Linha do tempo da sua casa</div>
          {(obra.etapas || []).map((e) => {
            const cls = e.status === 'concluida' ? 'done' : e.status === 'andamento' ? 'prog' : ''
            const fs = (obra.fotosPorEtapa && obra.fotosPorEtapa[e.id]) || []
            return (
              <div key={e.id} className={'etapa ' + cls}>
                <div><div className="node">{e.status === 'concluida' ? '✓' : e.status === 'andamento' ? '•' : e.ordem}</div></div>
                <div>
                  <div className="nm">{e.nome}</div>
                  <div className="meta">
                    <span className={'pill ' + (e.status === 'concluida' ? 'ok' : e.status === 'andamento' ? 'prog' : 'pend')}>
                      <span className="d" />{e.status === 'concluida' ? 'Concluída' : e.status === 'andamento' ? 'Em andamento · ' + e.pct + '%' : 'A iniciar'}
                    </span>
                  </div>
                  {fs.length > 0 && <div className="photos">{fs.map((u, i) => <img key={i} className="ph" src={u} alt="" />)}</div>}
                </div>
                <div />
              </div>
            )
          })}
        </div>
        <div className="center-note" style={{ margin: '24px auto', fontSize: 12 }}>
          Acompanhamento pelo Prumo · Grupo MS · Construindo de família para família
        </div>
      </div>
    </>
  )
}

function fmt(d) {
  if (!d) return ''
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d
}

function diasAte(d) {
  if (!d) return null
  const alvo = new Date(d + 'T00:00:00')
  if (isNaN(alvo)) return null
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  return Math.round((alvo - hoje) / 86400000)
}

// Aceita: link de embed/iframe (DVR em nuvem, YouTube), link do YouTube comum,
// ou um stream HLS (.m3u8). Devolve { type, src } ou null.
function camEmbed(url) {
  if (!url) return null
  const u = String(url).trim()
  if (!u) return null
  // YouTube (watch / youtu.be / live) -> embed
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|live\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return { type: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1` }
  if (/\.m3u8(\?|$)/i.test(u)) return { type: 'video', src: u }
  if (/\.(mp4|webm)(\?|$)/i.test(u)) return { type: 'video', src: u }
  // qualquer outro link (DVR em nuvem, Intelbras/Hikvision share, etc.): incorpora como iframe
  return { type: 'iframe', src: u }
}
