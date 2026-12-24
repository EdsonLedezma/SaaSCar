# Plan: WhatsApp para muchos talleres con sent.dm

Objetivo: que cada taller que se registre pueda mandar reportes, cotizaciones y avisos por WhatsApp a sus clientes, sin que tú tengas que operar cada número a mano y sin riesgo para tu cuenta de Meta.

## Respuesta corta

- **No** hagas que cada taller se registre por su cuenta en sent.dm: Sent no tiene API para crear cuentas, el alta sería manual y perderías control de plantillas, facturación y consumo.
- **No** agregues el número de cada taller "a tu Meta" como si fuera tuyo. Aunque técnicamente se puede, tú pasarías a ser dueño de un activo ajeno: si el taller se va, hay que migrarlo; si un taller manda mensajes malos, **tu** cuenta recibe las quejas y baja la calidad.
- **Sí**: usa **un Sender Profile de sent.dm por taller**, y que el WhatsApp Business de cada taller **siga siendo del taller** (su propia cuenta de WhatsApp Business en Meta), compartido contigo mediante la integración oficial de Meta (Multi-Partner Solution). Eso es lo que Sent documenta como arquitectura multi-tenant recomendada.
- Mientras tanto (y para el lanzamiento) todos los talleres pueden enviar desde **tu número compartido**. El sistema ya soporta las dos rutas y cuenta los mensajes de cada taller.

## Qué dice la documentación (verificado)

| Hecho | Fuente |
| --- | --- |
| Sent recomienda **Sender Profiles** (una organización, un perfil por taller) como modelo multi-tenant por defecto. Contactos y plantillas son siempre propios de cada perfil. | [Multi-tenant en Sent](https://docs.sent.dm/start/advanced/multi-tenant-architectures.md) |
| Un perfil se crea con `POST /v3/sender-profiles` (`name`, `short_name`) y se opera con tu clave de organización + cabecera `x-profile-id`, o con la `api_key` propia que devuelve al crearse (se muestra una sola vez). | [Sender Profiles API](https://docs.sent.dm/start/advanced/sender-profiles-api.md) |
| El WhatsApp del perfil se conecta con `POST /v3/channels/whatsapp` (`waba_id` + `phone_number_id`). El WABA debe haberse **compartido con tu organización vía Multi-Partner Solution**; el token lo resuelve Sent, no se envía. Sin `phone_number_id` el canal queda `ACTION_NEEDED` y los mensajes del perfil **fallan** (no caen al número de la organización). | [Add WhatsApp channel](https://docs.sent.dm/reference/api/channels/SentDmServicesEndpointsCustomerAPIv3ChannelsAddWhatsappChannelEndpoint.md) |
| Para conectar un WABA en el dashboard: "Log in with Meta", elegir/crear el WABA y el número. El usuario de Facebook debe ser **administrador del Business Manager** y el negocio debe pasar la **verificación de Meta** (aparte del KYC de Sent). El número **no puede estar ligado a otro WABA** (incluida la app WhatsApp Business). | [Connect WhatsApp](https://docs.sent.dm/start/guides/connect-whatsapp.md) |
| Las plantillas son por perfil: cada taller con número propio necesita sus plantillas aprobadas por Meta. Cambiar de WABA obliga a reenviarlas. | mismas páginas |
| La facturación del perfil se controla con `billing`: `inherit: true` te cobra a ti; `inherit: false` cobra al taller; sin bloque, paga primero el taller y tú cubres el faltante. | Multi-tenant en Sent |
| Los eventos de webhook identifican al perfil en `payload.account_id`. En cuenta compartida hay que atribuir por `message_id` (lo que ya hace la bitácora). | Multi-tenant en Sent |
| Sent indica que no hay un endpoint público que inicie el Embedded Signup; ese flujo se hace desde su dashboard. Hoy **no hay documentado un alta 100 % autoservicio para el cliente final**. | [Guía waba-embedded-signup](https://skills.sh/sentdm/sent-plugin/waba-embedded-signup) |

> Pendiente de confirmar con Sent (support@sent.dm): (1) si ofrecen un enlace/flujo de Embedded Signup para que el taller conecte su WhatsApp sin tu intervención; (2) límite de perfiles por organización; (3) si el número de un taller puede seguir usándose en la app WhatsApp Business de su celular a la vez que la API (modo "coexistence" de Meta).

## Opciones evaluadas

| Opción | Cómo funciona | Pros | Contras | Veredicto |
| --- | --- | --- | --- | --- |
| **A. Número compartido** | Todos envían desde tu WhatsApp ya verificado en Sent. | Cero onboarding; funciona desde el día 1; la bitácora ya atribuye por taller. | El cliente ve **tu marca**, no la del taller; un taller que genere reportes/bloqueos baja la calidad de **todos**; el límite de mensajes de Meta es compartido. | **Fase 1 (lanzamiento).** |
| **B. Agregar su número a tu cuenta Meta** | Te pasan el número y lo registras en tu WABA. | Rápido. | Tú eres responsable de contenido ajeno; mezcla de calidad; salida del cliente = migración dolorosa; el WABA tiene tope de números. | **Descartada.** |
| **C. Sender Profile + WABA propio del taller (Multi-Partner Solution)** | Un perfil por taller; el taller es dueño de su WABA y lo comparte contigo. | Mensajes salen con **su** nombre y número; calidad y límites aislados; plantillas/contactos propios; tú no eres dueño del activo; atribución nativa. | Requiere Meta Business verificado, plantillas por taller y un onboarding guiado. | **Destino (Fase 2).** |
| **D. Una cuenta de Sent por taller** | Cada taller se da de alta en sent.dm. | Aislamiento total. | Sin API de alta; facturación y compliance manuales; tú pierdes visibilidad. | Descartada. |
| **E. Embedded Signup propio (Tech Provider)** | Tu app lanza el flujo de Meta y registra el número sola. | Experiencia 100 % autoservicio. | Meta App Review + verificación como Tech Provider; semanas de trabajo; hoy Sent no lo expone como API pública. | **Fase 3 (solo si Sent lo habilita o el volumen lo justifica).** |

## Recomendación por fases

### Fase 0 — hoy (desarrollo)
- `SENT_SANDBOX="true"`: los envíos se simulan y **se cuentan igual** (columna `sandbox` en la bitácora).
- Cuenta admin con su taller de pruebas para validar el flujo completo.

### Fase 1 — lanzamiento: número compartido
1. Verifica en producción tu WhatsApp Business (Meta Business Manager → ya está en Sent) y apruébale las 3 plantillas UTILITY (`REPORT`, `QUOTE`, `STATUS`).
2. **Antes de aprobar las plantillas, agrega la variable `taller`** (p. ej. "{{taller}} te comparte el reporte de tu {{vehiculo}}…") para que el cliente sepa quién le escribe aunque el número sea tuyo. Cambiar una plantilla ya aprobada exige reaprobación, así que conviene hacerlo ahora. En el código es una línea en `src/server/sent.ts` (parámetros de la plantilla) y pasar `ctx.workshopName`.
3. Pon `SENT_SANDBOX="false"`.
4. Controla abuso desde la consola: `/admin/mensajes` muestra mensajes por taller, tipo, entregados y fallidos. Define un tope razonable por taller en el plan (p. ej. N mensajes/mes) y aplícalo cuando lo necesites; los datos ya están.

### Fase 2 — número propio por taller (plan "Pro" o bajo petición): onboarding asistido
El taller **no** se registra en Sent: tú lo guías en una videollamada de 20–30 min. Checklist:

**Del taller (previo):**
- Tener (o crear) un **Meta Business Manager** y que su usuario de Facebook sea administrador.
- Completar la **verificación del negocio** en Meta (documentos; puede tardar días).
- Un **número dedicado** (no ligado a otro WABA ni a la app WhatsApp Business) que reciba el código de verificación por SMS/llamada.
- Aprobar que sus plantillas lleven el nombre del taller.

**Tuyo:**
1. En el dashboard de Sent → *Channels → WhatsApp → Connect Account → "Log in with Meta"* (con el taller presente iniciando sesión en Meta). Esto comparte el WABA del taller con tu organización.
2. **Perfil de Sent:** en `/admin`, abre la fila del taller y pulsa **«Crear perfil en sent.dm»** (elige quién paga los mensajes, ver abajo). El sistema llama a `POST /v3/sender-profiles` con tu clave de organización, guarda el ID del perfil y deja WhatsApp en «En proceso». El taller nunca ve sent.dm.
3. `POST /v3/channels/whatsapp` con `x-profile-id: <id>`, `waba_id` y `phone_number_id`. Verifica `status: ACTIVE` con `GET /v3/channels`.
4. Crea y envía a aprobación las 3 plantillas **en ese perfil** (`x-profile-id`); espera la aprobación de Meta.
5. En `/admin` → fila del taller → pega el **Sender Profile ID**, el número y marca **"Número propio (activo)"**. Desde ese momento el sistema envía con `x-profile-id` (ya implementado) y la bitácora lo marca como ruta `PROFILE`.
6. Manda un mensaje de prueba desde el panel del taller (`SENT_SANDBOX="false"`) y revisa en `/admin/mensajes` que aparezca como "Número propio".

**Facturación de mensajes (decide una política):**
- *Incluido en el plan* → `billing: { inherit: true }` (te lo cobra Sent a ti; lo recuperas con la suscripción de Stripe). Usa la bitácora para vigilar el costo por taller.
- *Por uso* → `billing: { inherit: false }`; el taller carga saldo en Sent. Más fricción, cero riesgo para ti.

### Fase 3 — autoservicio
Cuando haya decenas de talleres: pedir a Sent el flujo de Embedded Signup para clientes finales o convertirte en Tech Provider de Meta y automatizar los pasos 1–5 desde `/panel` ("Conectar mi WhatsApp"). Solo vale la pena si el onboarding asistido se vuelve el cuello de botella.

## Qué ya está construido en el sistema

- `Workshop.sentProfileId / whatsappStatus / whatsappPhone`: define si un taller envía por número compartido o propio (`NONE` · `PENDING` · `ACTIVE`).
- `src/server/sent.ts`: si el taller tiene perfil activo, agrega `x-profile-id` a `POST /v3/messages`. *(No probado contra la API real de Sent: valídalo en sandbox con tu primer perfil.)*
- Tabla `MessageLog`: un registro por envío (`workshopId`, tipo, ruta, estado, sandbox, intentos). No tiene llave foránea a propósito: **borrar un auto o un taller no borra el consumo**. El webhook de Sent la mantiene al día aunque el auto ya no exista.
- Consola `/admin`: talleres con KPIs, mensajes por taller y por día, formulario para registrar el perfil de Sent de cada taller y "Ver como" en solo lectura.

## Riesgos y cómo se cubren

| Riesgo | Mitigación |
| --- | --- |
| Un taller envía spam desde el número compartido y daña tu calidad en Meta. | Checkbox de consentimiento por envío (ya existe), solo plantillas UTILITY, vigilancia en `/admin/mensajes` y paso a número propio para talleres de alto volumen. |
| Límites de mensajería de Meta compartidos entre todos los talleres (número compartido). | Pasar a Fase 2 a los talleres más activos; ver cuántos mensajes manda cada uno. |
| Costo por conversación de Meta/Sent crece más que el plan. | `MessageLog` permite calcular costo por taller; ajustar precio del plan o cobrar por uso. |
| Plantillas rechazadas por Meta. | Mantenerlas genéricas y transaccionales; aprobar primero en tu perfil y clonar el texto para cada taller. |
| Taller que se va: su número y WABA siguen siendo suyos. | Con la opción C no hay migración: se elimina el perfil en Sent y el WABA sigue en su Meta. |
| Eventos de webhook fuera de orden. | Cada registro guarda `lastEventAt` y solo aplica eventos más recientes. |
