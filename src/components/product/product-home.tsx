import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";

import { PRICE_LABEL, PRODUCT_NAME, PRODUCT_TAGLINE } from "~/lib/brand";
import { VEHICLE_STATUS_META, type VehicleStatus } from "~/lib/vehicle-status";
import { cn } from "~/lib/utils";

const kicker = "font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]";
const primaryButton =
  "inline-flex items-center gap-2 bg-[#1a1a1a] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#245ac1]";
const secondaryButton =
  "inline-flex items-center gap-2 border border-[#c9d0d8] px-6 py-3.5 text-sm font-semibold text-[#1a1a1a] transition-colors hover:border-[#245ac1] hover:text-[#245ac1]";

const FEATURES = [
  {
    title: "Tablero de todos tus autos",
    detail: "Cada auto en su etapa: recibido, diagnóstico, esperando piezas, en reparación, listo y entregado.",
  },
  {
    title: "Piezas por llegar",
    detail: "Sabes qué falta, cuánto costó y qué auto está detenido esperando una refacción.",
  },
  {
    title: "Costo y utilidad por auto",
    detail: "Lo invertido en piezas contra lo cobrado. Al entregar ves cuánto ganaste de verdad.",
  },
  {
    title: "Histórico con opinión del cliente",
    detail: "Cada entrega queda registrada con su utilidad y la calificación que dio el cliente.",
  },
  {
    title: "Inventario y cotizaciones",
    detail: "Controla tus refacciones y manda cotizaciones y documentos al cliente sin armarlos a mano.",
  },
  {
    title: "Avisos por WhatsApp",
    detail: "Tu cliente se entera cuando su auto está listo, sin que tengas que escribirle uno por uno.",
  },
] as const;

const STEPS = [
  { number: "01", title: "Crea tu cuenta", detail: "Registras tu taller en un par de minutos." },
  { number: "02", title: "Activa tu suscripción", detail: "El pago se procesa con Stripe, de forma segura." },
  { number: "03", title: "Registra tu primer auto", detail: "Desde ese momento todo queda en un solo lugar." },
] as const;

const FAQ = [
  {
    q: "¿Necesito instalar algo?",
    a: "No. Funciona desde el navegador, en computadora, tableta o celular.",
  },
  {
    q: "¿Mis clientes también necesitan una cuenta?",
    a: "No. Ellos reciben avisos y documentos por WhatsApp. Solo tú y tu equipo entran al panel.",
  },
  {
    q: "¿Puedo cancelar cuando quiera?",
    a: "Sí. Administras tu suscripción desde el panel, en la sección de facturación.",
  },
  {
    q: "¿Qué pasa con la información de mi taller?",
    a: "Cada taller ve únicamente sus propios autos, piezas e inventario.",
  },
  {
    q: "¿Y si quiero atraer más clientes?",
    a: "Dentro del panel hay un botón para pedir una landing propia, optimizada para aparecer en Google y en respuestas de asistentes de IA. Te contactamos para platicarlo.",
  },
] as const;

const BOARD: { status: VehicleStatus; cars: { name: string; note: string }[] }[] = [
  { status: "DIAGNOSING", cars: [{ name: "Jetta 2018", note: "Falla de arranque" }] },
  {
    status: "WAITING_PARTS",
    cars: [
      { name: "Silverado 2015", note: "Bomba de agua" },
      { name: "Versa 2020", note: "Amortiguadores" },
    ],
  },
  { status: "IN_PROGRESS", cars: [{ name: "Civic 2017", note: "Frenos y balatas" }] },
  { status: "READY", cars: [{ name: "Tacoma 2019", note: "Afinación mayor" }] },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: PRODUCT_NAME,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: PRODUCT_TAGLINE,
  inLanguage: "es-MX",
};

function BoardMock() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-[#dfe4e9] bg-white p-4 shadow-[0_30px_80px_-40px_rgba(26,26,26,0.35)]"
    >
      <div className="mb-4 flex items-center justify-between border-b border-[#eef1f4] pb-3">
        <span className="font-mono text-[10px] font-bold tracking-[0.11em] text-[#707985]">TABLERO</span>
        <span className="font-mono text-[10px] text-[#9aa3ad]">5 autos en el taller</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {BOARD.map(({ status, cars }) => {
          const meta = VEHICLE_STATUS_META[status];
          return (
            <div key={status} className="rounded-xl bg-[#f8f9fa] p-2.5">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold text-[#3d4650]">
                <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                {meta.label}
              </p>
              <div className="space-y-2">
                {cars.map((car) => (
                  <div key={car.name} className="rounded-lg border border-[#dfe4e9] bg-white p-2.5">
                    <p className="text-xs font-semibold">{car.name}</p>
                    <p className="mt-0.5 text-[10px] text-[#707985]">{car.note}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProductHome() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_67%_0%,#f1f3f6_0%,#fff_60%)] text-[#1a1a1a]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 md:px-8">
        <Link href="/producto" className="flex items-center gap-3" aria-label={`${PRODUCT_NAME}, inicio`}>
          <span className="flex h-10 w-10 items-center justify-center border border-[#747f8b] pr-1 text-[24px] font-extrabold leading-none tracking-[-0.1em]">
            C<span className="text-[#245ac1]">.</span>
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.11em]">{PRODUCT_NAME}</span>
        </Link>
        <nav className="hidden items-center gap-8 text-xs font-semibold text-[#3d4650] md:flex" aria-label="Navegación principal">
          <a href="#funciones" className="hover:text-[#245ac1]">Funciones</a>
          <a href="#como-funciona" className="hover:text-[#245ac1]">Cómo funciona</a>
          <a href="#crecer" className="hover:text-[#245ac1]">Más clientes</a>
          <a href="#faq" className="hover:text-[#245ac1]">Preguntas</a>
        </nav>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <Link href="/login" className="hover:text-[#245ac1]">Iniciar sesión</Link>
          <Link href="/registro" className="hidden bg-[#1a1a1a] px-4 py-2.5 text-white transition-colors hover:bg-[#245ac1] sm:inline-block">
            Crear cuenta
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl gap-14 px-5 pb-24 pt-14 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:pt-20">
          <div>
            <p className={kicker}>SISTEMA PARA TALLERES MECÁNICOS</p>
            <h1 className="mt-5 text-5xl font-semibold leading-[0.98] tracking-[-0.06em] md:text-6xl">
              Sabe dónde está cada auto <span className="text-[#6b7581]">y cuánto ganas con él.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-[#5e6670]">
              Deja las libretas y los mensajes sueltos. Un solo tablero con tus autos, las piezas que faltan, el costo de
              cada reparación y los avisos a tus clientes por WhatsApp.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/registro" className={primaryButton}>
                Crear mi cuenta <ArrowUpRight size={16} strokeWidth={1.8} />
              </Link>
              <a href="#funciones" className={secondaryButton}>Ver qué incluye</a>
            </div>
          </div>
          <BoardMock />
        </section>

        <section className="border-y border-[#dfe4e9] bg-white">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 md:px-8">
            <p className={kicker}>EL PROBLEMA</p>
            <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.05em] md:text-4xl">
              Cuando todo vive en WhatsApp y en tu cabeza, <span className="text-[#6b7581]">algo siempre se pierde.</span>
            </h2>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                ["Autos olvidados", "Un auto espera una pieza semanas y nadie se acuerda de avisarle al cliente."],
                ["Cuentas a ojo", "Cobras sin saber cuánto invertiste en refacciones ni cuánto te quedó."],
                ["Clientes preguntando", "Pasas el día contestando \"¿ya está mi carro?\" en lugar de reparar."],
              ].map(([title, detail]) => (
                <div key={title} className="border-t border-[#1a1a1a] pt-4">
                  <h3 className="text-lg font-semibold tracking-[-0.03em]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5e6670]">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="funciones" className="mx-auto w-full max-w-6xl scroll-mt-8 px-5 py-24 md:px-8">
          <p className={kicker}>LO QUE INCLUYE</p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.05em] md:text-4xl">
            Todo lo que necesitas para llevar el taller <span className="text-[#6b7581]">sin papeles.</span>
          </h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-[#dfe4e9] bg-[#dfe4e9] sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="bg-white p-7">
                <Check size={18} strokeWidth={2} className="text-[#245ac1]" />
                <h3 className="mt-4 text-base font-semibold tracking-[-0.02em]">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5e6670]">{feature.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-8 border-y border-[#dfe4e9] bg-white">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 md:px-8">
            <p className={kicker}>CÓMO FUNCIONA</p>
            <div className="mt-10 grid gap-10 md:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.number}>
                  <span className="font-mono text-sm font-bold text-[#245ac1]">{step.number}</span>
                  <h3 className="mt-3 text-xl font-semibold tracking-[-0.03em]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5e6670]">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="crecer" className="mx-auto w-full max-w-6xl scroll-mt-8 px-5 py-24 md:px-8">
          <div className="grid gap-10 rounded-2xl bg-[#1a1a1a] p-8 text-white md:p-14 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#8fb0f0]">¿QUIERES MÁS CLIENTES?</p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.05em] md:text-4xl">
                Una landing propia para que te encuentren en Google y en la IA.
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#c3cad2]">
                Ya con tu cuenta activa, pide tu página desde el panel con el botón &quot;Crecer mi negocio&quot;. Llenas un
                formulario corto y te contactamos para explicarte cómo atraer más clientes en tu zona.
              </p>
            </div>
            <div className="lg:justify-self-end">
              <Link
                href="/"
                className="inline-flex items-center gap-2 border border-white/30 px-6 py-3.5 text-sm font-semibold transition-colors hover:border-white hover:bg-white hover:text-[#1a1a1a]"
              >
                Ver una landing de ejemplo <ArrowUpRight size={16} strokeWidth={1.8} />
              </Link>
              <p className="mt-3 text-xs text-[#9aa3ad]">Es un servicio adicional, aparte de la suscripción.</p>
            </div>
          </div>
        </section>

        <section id="precio" className="mx-auto w-full max-w-3xl scroll-mt-8 px-5 pb-24 text-center md:px-8">
          <p className={kicker}>PLAN</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.05em] md:text-4xl">
            Un solo plan, <span className="text-[#6b7581]">todo incluido.</span>
          </h2>
          <div className="mt-10 rounded-2xl border border-[#dfe4e9] bg-white p-8 shadow-[0_20px_60px_-30px_rgba(26,26,26,0.25)]">
            {PRICE_LABEL && <p className="text-4xl font-semibold tracking-[-0.06em]">{PRICE_LABEL}</p>}
            <ul className="mx-auto mt-2 max-w-sm space-y-2.5 text-left text-sm text-[#3d4650]">
              {["Autos y usuarios del taller", "Tablero, piezas, histórico e inventario", "Cotizaciones y avisos por WhatsApp"].map(
                (item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-[#245ac1]" /> {item}
                  </li>
                ),
              )}
            </ul>
            <Link href="/registro" className={`${primaryButton} mt-8`}>
              Crear mi cuenta <ArrowUpRight size={16} strokeWidth={1.8} />
            </Link>
          </div>
        </section>

        <section id="faq" className="scroll-mt-8 border-t border-[#dfe4e9] bg-white">
          <div className="mx-auto w-full max-w-3xl px-5 py-20 md:px-8">
            <p className={kicker}>PREGUNTAS FRECUENTES</p>
            <div className="mt-8 divide-y divide-[#dfe4e9] border-y border-[#dfe4e9]">
              {FAQ.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-base font-semibold tracking-[-0.02em]">
                    {item.q}
                    <span className="ml-4 text-xl font-normal text-[#245ac1] transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-[#5e6670]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dfe4e9] bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 text-xs text-[#707985] sm:flex-row sm:items-center md:px-8">
          <span className="font-extrabold uppercase tracking-[0.11em] text-[#1a1a1a]">{PRODUCT_NAME}</span>
          <span>Sistema de administración para talleres mecánicos.</span>
          <span className="flex gap-5">
            <Link href="/login" className="hover:text-[#245ac1]">Iniciar sesión</Link>
            <Link href="/registro" className="hover:text-[#245ac1]">Crear cuenta</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
