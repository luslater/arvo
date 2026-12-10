import { ArvoLogo } from "../brand/ArvoLogo";
import { faq, finalCta, footer, hero, independence as I, links, method, strategies, nav } from "./content";
import { Faq } from "./Faq";
import { Nav } from "./Nav";
import { Simulator } from "./Simulator";
import { Strategies } from "./Strategies";
import { Eyebrow, Icon } from "./ui";

const METHOD_ALLOC_PREVIEW = [
  { label: "Pós-fixado", pct: 30, color: "#123044" },
  { label: "Inflação", pct: 25, color: "#2B6E76" },
  { label: "Multimercado", pct: 15, color: "#4FA080" },
  { label: "Ações Brasil", pct: 12, color: "#7FA9AE" },
  { label: "Internacional", pct: 10, color: "#BFA075" },
  { label: "Prefixado", pct: 8, color: "#C9D6D8" },
];

export function HomePage() {
  return (
    <div className="ah">
      <a className="ah-skip" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Nav />

      <main id="conteudo">
        {/* 1 · HERO — promessa + simulador */}
        <section className="ah-hero" id="topo">
          <svg className="ah-hero__curve" viewBox="0 0 1440 500" preserveAspectRatio="none" aria-hidden="true">
            <path d="M-10 430 C220 425 380 420 560 380 C760 335 900 260 1060 170 C1180 105 1300 60 1450 30" />
          </svg>
          <div className="ah-wrap ah-hero__grid">
            <div className="ah-hero__copy">
              <Eyebrow>{hero.eyebrow}</Eyebrow>
              <h1 className="ah-h1">
                {hero.title.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </h1>
              <p className="ah-lead">{hero.sub}</p>
              <div className="ah-hero__ctas">
                <a className="ah-btn ah-btn--primary" href={links.cadastro}>
                  {hero.cta}
                </a>
                <a className="ah-btn ah-btn--secondary" href="#metodo">
                  {hero.secondary}
                </a>
              </div>
              <p className="ah-micro">{hero.micro}</p>
              <ul className="ah-trust">
                {hero.trust.map((t) => (
                  <li key={t.title}>
                    <Icon name={t.icon} size={20} />
                    <span>
                      <strong>{t.title}</strong>
                      {t.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Simulator />
            </div>
          </div>
        </section>

        {/* 2 · MÉTODO — 4 etapas com prévias da plataforma */}
        <section id="metodo" className="ah-section ah-section--paper">
          <div className="ah-wrap ah-split">
            <div className="ah-sticky">
              <Eyebrow>{method.eyebrow}</Eyebrow>
              <h2 className="ah-h2">{method.title}</h2>
              <p className="ah-body">{method.sub}</p>
              <a className="ah-btn ah-btn--primary" href={links.cadastro}>
                {method.cta}
              </a>
            </div>
            <ol className="ah-steps">
              {method.steps.map((s) => (
                <li key={s.n} className="ah-step">
                  <span className="ah-step__n">{s.n}</span>
                  <div>
                    <p className="ah-step__q">{s.question}</p>
                    <h3 className="ah-step__t">{s.title}</h3>
                    <p className="ah-step__x">{s.text}</p>

                    {s.n === "01" && (
                      <div className="ah-card ah-pv">
                        <div className="ah-pv__head">
                          <h4>Diagnóstico</h4>
                          <span className="ah-pv__pill">3 pontos de atenção</span>
                        </div>
                        <div className="ah-pv__row">
                          Reserva de emergência <b className="is-at">2,1 meses</b>
                        </div>
                        <div className="ah-pv__row">
                          Taxa de poupança <b className="is-ok">18% da renda</b>
                        </div>
                        <div className="ah-pv__row">
                          Concentração em uma instituição <b className="is-at">82%</b>
                        </div>
                        <div className="ah-pv__row">
                          Previdência sem revisão <b className="is-at">6 anos</b>
                        </div>
                        <span className="ah-pv__ill">Valores ilustrativos</span>
                      </div>
                    )}

                    {s.n === "02" && (
                      <div className="ah-card ah-pv ah-pv__two">
                        <div>
                          <span className="ah-pv__tag">Aporte mensal necessário</span>
                          <div className="ah-pv__big num">R$ 2.350</div>
                          <span className="ah-pv__tag">Aposentadoria-base em 22 anos</span>
                        </div>
                        <div>
                          <div className="ah-pv__row ah-pv__row--first">
                            Renda desejada <b>R$ 8.000/mês</b>
                          </div>
                          <div className="ah-pv__row">
                            Viagem em família <b>R$ 40.000 · 2028</b>
                          </div>
                          <div className="ah-pv__row">
                            Troca do carro <b>R$ 90.000 · 2030</b>
                          </div>
                        </div>
                        <span className="ah-pv__ill">Valores ilustrativos</span>
                      </div>
                    )}

                    {s.n === "03" && (
                      <div className="ah-card ah-pv">
                        <div className="ah-pv__head">
                          <h4>Carteira Visão</h4>
                          <span className="ah-pv__tag">Distribuição por classe</span>
                        </div>
                        <div className="ah-pv__alloc" aria-label="Distribuição ilustrativa por classe">
                          {METHOD_ALLOC_PREVIEW.map((a) => (
                            <i
                              key={a.label}
                              style={{ flex: a.pct, background: a.color }}
                              title={`${a.label} ${a.pct}%`}
                            />
                          ))}
                        </div>
                        <div className="ah-pv__legend">
                          {METHOD_ALLOC_PREVIEW.map((a) => (
                            <span key={a.label}>
                              <i style={{ background: a.color }} />
                              {a.label} <b>{a.pct}%</b>
                            </span>
                          ))}
                        </div>
                        <span className="ah-pv__ill">Distribuição ilustrativa</span>
                      </div>
                    )}

                    {s.n === "04" && (
                      <div className="ah-card ah-pv">
                        <div className="ah-pv__head">
                          <h4>Jornada</h4>
                          <span className="ah-pv__pill">2 de 4 marcos</span>
                        </div>
                        <div className="ah-pv__row">
                          Marco 1 · Reserva completa <b className="is-ok">Concluído</b>
                        </div>
                        <div className="ah-pv__row">
                          Marco 2 · Dívidas quitadas <b className="is-ok">Concluído</b>
                        </div>
                        <div className="ah-pv__row ah-pv__row--progress">
                          <div className="ah-pv__row-top">
                            <span>Marco 3 · 25% do patrimônio-alvo</span>
                            <b>64%</b>
                          </div>
                          <div className="ah-pv__track">
                            <i style={{ width: "64%" }} />
                          </div>
                        </div>
                        <span className="ah-pv__ill">Valores ilustrativos</span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3 · CARTEIRAS + GRÁFICO — card único unificado */}
        <section id="carteiras" className="ah-section">
          <div className="ah-wrap">
            <div className="ah-head">
              <div>
                <Eyebrow>{strategies.eyebrow}</Eyebrow>
                <h2 className="ah-h2">{strategies.title}</h2>
              </div>
              <p className="ah-body">{strategies.sub}</p>
            </div>
            <Strategies />
          </div>
        </section>

        {/* 4 · INDEPENDÊNCIA + FUNDADOR (card branco) */}
        <section id="independencia" className="ah-section ah-section--paper">
          <div className="ah-wrap ah-indep">
            <div className="ah-indep__copy">
              <Eyebrow>{I.eyebrow}</Eyebrow>
              <h2 className="ah-h2">{I.title}</h2>
              <p className="ah-body">{I.sub}</p>
              <ul className="ah-points">
                {I.points.map((p) => (
                  <li key={p.title}>
                    <span className="ah-points__icon">
                      <Icon name="check" size={16} />
                    </span>
                    <div>
                      <h3>{p.title}</h3>
                      <p>{p.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <figure className="ah-card ah-founder">
              <div className="ah-founder__top">
                <span className="ah-founder__avatar" aria-hidden="true">
                  {I.founder.initials}
                </span>
                <div>
                  <p className="ah-founder__name">{I.founder.name}</p>
                  <p className="ah-founder__role">{I.founder.role}</p>
                </div>
              </div>
              <blockquote className="ah-founder__quote">{I.founder.quote}</blockquote>
              <dl className="ah-founder__stats">
                {I.founder.stats.map((s) => (
                  <div key={s.label}>
                    <dt>{s.label}</dt>
                    <dd className="num">{s.value}</dd>
                  </div>
                ))}
              </dl>
              <ul className="ah-tags">
                {I.founder.credentials.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </figure>
          </div>
        </section>

        {/* 5 · DÚVIDAS */}
        <section id="duvidas" className="ah-section">
          <div className="ah-wrap ah-split">
            <div className="ah-sticky">
              <Eyebrow>{faq.eyebrow}</Eyebrow>
              <h2 className="ah-h2">{faq.title}</h2>
            </div>
            <Faq />
          </div>
        </section>

        {/* 6 · CHAMADA FINAL (painel claro com gradiente suave) */}
        <section className="ah-wrap ah-final-wrap">
          <div className="ah-final">
            <svg className="ah-final__curve" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 270 C260 265 420 250 600 210 C780 170 930 110 1200 30" />
            </svg>
            <div className="ah-final__inner">
              <h2 className="ah-h2">{finalCta.title}</h2>
              <p className="ah-final__sub">{finalCta.sub}</p>
              <a className="ah-btn ah-btn--primary" href={links.cadastro}>
                {finalCta.cta}
              </a>
              <p className="ah-micro">{finalCta.micro}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="ah-foot">
        <div className="ah-wrap">
          <div className="ah-foot__top">
            <a href="#topo" aria-label="ARVO, início" style={{ display: "flex" }}>
              <ArvoLogo height={20} color="var(--arvo-ink)" />
            </a>
            <nav className="ah-foot__links" aria-label="Rodapé">
              {nav.map((n) => (
                <a key={n.href} href={n.href}>
                  {n.label}
                </a>
              ))}
              <a href={links.privacidade}>Privacidade</a>
              <a href={links.termos}>Termos</a>
            </nav>
          </div>
          <p className="ah-foot__legal">
            {footer.company} · {footer.tagline}
          </p>
        </div>
      </footer>
    </div>
  );
}
