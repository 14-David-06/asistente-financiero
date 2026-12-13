import Link from "next/link";
import styles from "./page.module.css";

function BrandMark() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="M7 22.5 14.5 15l4.8 4.8L26 13"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 13H26v5.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path
        d="M4.2 10h11.6m-4.8-4.8 4.8 4.8-4.8 4.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DashboardPreview() {
  return (
    <div className={styles.dashboard} aria-label="Vista previa del panel financiero">
      <div className={styles.dashboardTopbar}>
        <div className={styles.windowDots} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className={styles.dashboardDate}>Tu resumen · Octubre 2026</span>
        <div className={styles.avatar}>M</div>
      </div>

      <div className={styles.dashboardBody}>
        <div className={styles.dashboardHeading}>
          <div>
            <p className={styles.eyebrow}>TU BALANCE TOTAL</p>
            <p className={styles.balance}>$8.420.500</p>
          </div>
          <span className={styles.balanceChange}>↗ 12,8%</span>
        </div>

        <div className={styles.chartCard}>
          <div className={styles.chartLegend}>
            <span>Ingresos y gastos</span>
            <span className={styles.chartPeriod}>Últimos 6 meses⌄</span>
          </div>
          <div className={styles.chart}>
            <div className={styles.chartLabels} aria-hidden="true">
              <span>$6M</span>
              <span>$4M</span>
              <span>$2M</span>
              <span>$0</span>
            </div>
            <svg
              className={styles.chartSvg}
              viewBox="0 0 430 150"
              role="img"
              aria-label="Gráfico de ingresos en crecimiento de mayo a octubre"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#5c8a67" stopOpacity=".2" />
                  <stop offset="100%" stopColor="#5c8a67" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 118 C25 112 32 84 70 91 S117 110 142 76 S187 80 213 62 S259 85 286 52 S332 68 358 38 S402 45 430 17 V150 H0Z"
                fill="url(#chartFill)"
              />
              <path
                d="M0 118 C25 112 32 84 70 91 S117 110 142 76 S187 80 213 62 S259 85 286 52 S332 68 358 38 S402 45 430 17"
                fill="none"
                stroke="#477453"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx="430" cy="17" r="5" fill="#477453" />
            </svg>
          </div>
          <div className={styles.months} aria-hidden="true">
            <span>May</span>
            <span>Jun</span>
            <span>Jul</span>
            <span>Ago</span>
            <span>Sep</span>
            <span>Oct</span>
          </div>
        </div>

        <div className={styles.transactions}>
          <div className={styles.transactionHeading}>
            <span>Movimientos recientes</span>
            <span className={styles.seeAll}>Ver todos</span>
          </div>
          <div className={styles.transaction}>
            <span className={`${styles.transactionIcon} ${styles.marketIcon}`}>M</span>
            <span className={styles.transactionName}>Mercado del barrio</span>
            <span className={styles.transactionType}>Alimentación</span>
            <span className={styles.transactionAmount}>−$48.200</span>
          </div>
          <div className={styles.transaction}>
            <span className={`${styles.transactionIcon} ${styles.incomeIcon}`}>↙</span>
            <span className={styles.transactionName}>Pago de nómina</span>
            <span className={styles.transactionType}>Ingresos</span>
            <span className={styles.incomeAmount}>+$2.850.000</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const features = [
  {
    number: "01",
    icon: "↗",
    title: "Todo, en un solo lugar",
    description:
      "Conecta tus cuentas y entiende tu panorama financiero sin saltar entre aplicaciones.",
  },
  {
    number: "02",
    icon: "◎",
    title: "Gastos bajo control",
    description:
      "Organiza tus movimientos por categorías y descubre a dónde va tu dinero.",
  },
  {
    number: "03",
    icon: "✳",
    title: "Metas que sí avanzan",
    description:
      "Define objetivos de ahorro y sigue tu progreso paso a paso, sin complicaciones.",
  },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Finora, inicio">
          <BrandMark />
          <span>finora</span>
        </Link>
        <nav className={styles.nav} aria-label="Navegación principal">
          <a href="#beneficios">Beneficios</a>
          <a href="#como-funciona">Cómo funciona</a>
        </nav>
        <div className={styles.headerActions}>
          <Link className={styles.loginLink} href="/login">
            Iniciar sesión
          </Link>
          <Link className={styles.headerButton} href="/login">
            Empieza gratis <ArrowIcon />
          </Link>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.announcement}>
            <span className={styles.announcementDot} />
            <span>Tu dinero, con un nuevo propósito</span>
            <ArrowIcon />
          </div>
          <h1>
            Que tu dinero
            <br />
            trabaje para <span>ti.</span>
          </h1>
          <p className={styles.heroDescription}>
            Organiza tus finanzas, entiende tus hábitos y avanza hacia lo que de
            verdad importa. Todo desde un solo lugar.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.primaryButton} href="/login">
              Empieza gratis <ArrowIcon />
            </Link>
            <a className={styles.textButton} href="#como-funciona">
              Descubre cómo funciona <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className={styles.socialProof}>
            <div className={styles.avatarStack} aria-hidden="true">
              <span>V</span>
              <span>A</span>
              <span>C</span>
              <span>+</span>
            </div>
            <p>
              <strong>Más claridad, menos estrés.</strong>
              <br />
              Tus finanzas empiezan a sentirse diferentes.
            </p>
          </div>
        </div>

        <div className={styles.heroVisual}>
          <div className={styles.visualGlow} />
          <div className={styles.noteCard}>
            <span className={styles.noteIcon}>✳</span>
            <span>
              <strong>Vas por buen camino</strong>
              <small>Ahorraste 18% más este mes</small>
            </span>
          </div>
          <DashboardPreview />
          <div className={styles.savingsCard}>
            <span className={styles.savingsIcon}>↗</span>
            <span>
              <small>Meta de viaje</small>
              <strong>$1.250.000</strong>
            </span>
            <span className={styles.savingsProgress}>
              <span />
            </span>
          </div>
          <span className={styles.decorativeStar} aria-hidden="true">
            ✳
          </span>
        </div>
      </section>

      <section className={styles.trustStrip} aria-label="Ventajas de Finora">
        <span>Una forma más simple de cuidar lo tuyo</span>
        <div>
          <span>✳ Hecho para tu día a día</span>
          <span>↗ Decisiones con confianza</span>
          <span>♡ A tu propio ritmo</span>
        </div>
      </section>

      <section className={styles.features} id="beneficios">
        <div className={styles.sectionIntro}>
          <p className={styles.sectionEyebrow}>MENOS ENREDOS. MÁS CLARIDAD.</p>
          <h2>
            Tu vida financiera,
            <br />
            <span>en buenas manos.</span>
          </h2>
          <p>
            Herramientas sencillas para tomar mejores decisiones, sin
            tecnicismos ni hojas de cálculo infinitas.
          </p>
        </div>
        <div className={styles.featureGrid}>
          {features.map((feature) => (
            <article className={styles.featureCard} key={feature.number}>
              <div className={styles.featureTop}>
                <span className={styles.featureIcon}>{feature.icon}</span>
                <span className={styles.featureNumber}>{feature.number}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className={styles.featureArrow} aria-hidden="true">
                ↗
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.bottomCta} id="como-funciona">
        <span className={styles.ctaSparkle} aria-hidden="true">
          ✳
        </span>
        <p className={styles.sectionEyebrow}>EL MEJOR MOMENTO ES AHORA</p>
        <h2>Un poquito más de calma, un clic a la vez.</h2>
        <p>Empieza a construir una relación más tranquila con tu dinero.</p>
        <Link className={styles.ctaButton} href="/login">
          Da tu primer paso <ArrowIcon />
        </Link>
      </section>

      <footer className={styles.footer}>
        <Link className={styles.brand} href="/" aria-label="Finora, inicio">
          <BrandMark />
          <span>finora</span>
        </Link>
        <span>Finanzas más claras, vida más ligera.</span>
        <span>© 2026 Finora</span>
      </footer>
    </main>
  );
}
