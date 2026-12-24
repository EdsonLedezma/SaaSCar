# Taller: inventario, PDFs y WhatsApp

## Configuración

1. Copia `.env.example` a `.env` y rellénalo siguiendo los comentarios de cada sección (PostgreSQL, NextAuth, Stripe, `BLOB_READ_WRITE_TOKEN` y `PUBLIC_APP_URL`, origen HTTPS público del despliegue).
   Crea tu cuenta de administrador con `pnpm admin:create tu@correo.com "Contraseña" "Nombre"`: entra por `/login` a `/admin` (talleres, KPIs y mensajes por taller) y tiene un taller de pruebas sin cobro de Stripe. Cada taller cliente se registra en `/registro` y paga con Stripe.
   Plan para dar WhatsApp a varios talleres (número compartido vs número propio por taller): `docs/PLAN_WHATSAPP_MULTITALLER.md`.
2. Ejecuta `pnpm install`, `pnpm exec prisma db push` y `pnpm dev`. El esquema añade catálogo de inventario, movimientos, precio al cliente y bitácora de envíos. Las piezas existentes conservan sus importes; no se convierten automáticamente en stock.
3. En sent.dm crea una clave de API v3. Mientras el canal de WhatsApp está pendiente de aprobación usa una clave de prueba y `SENT_SANDBOX=true`.
4. Crea tres plantillas **UTILITY** (reporte, cotización y estado) y registra sus IDs en `SENT_TEMPLATE_REPORT_ID`, `SENT_TEMPLATE_QUOTE_ID` y `SENT_TEMPLATE_STATUS_ID`. Sus variables deben llamarse `nombre`, `vehiculo`, `estado` y `documento_url`. Coloca `{{documento_url}}` en el cuerpo de cada plantilla para que el cliente pueda abrir el PDF. Verifica en el panel de sent.dm que las plantillas y el canal estén aprobados antes de cambiar `SENT_SANDBOX=false`.
5. En sent.dm registra el webhook `https://TU_DOMINIO/api/sent/webhook` para los eventos `message.*`; copia el secreto `whsec_*` a `SENT_WEBHOOK_SECRET`. Envía un evento de prueba desde el panel de sent.dm.

## Operación

- En `/panel/inventario` se crean refacciones con existencia inicial, costo, precio al cliente y mínimo. Las entradas y ajustes exigen un motivo y no pueden dejar stock negativo.
- En cada vehículo se puede elegir una refacción del catálogo. El consumo descuenta existencias en una transacción; eliminar esa pieza devuelve la cantidad. Las piezas externas se registran sin afectar inventario. El costo queda fijado al momento de asignar la pieza y el precio al cliente se usa en la cotización.
- Las fotos JPEG, PNG y WebP (máximo 8 MB) se suben al bucket de Vercel Blob. El reporte PDF incluye las primeras 12 fotos JPEG/PNG; WebP permanece en la galería del vehículo.
- En el detalle del vehículo se puede previsualizar un PDF de reporte, cotización o aviso. Al enviar, se guarda una instantánea del documento y un enlace aleatorio individual; modificaciones posteriores al vehículo no cambian el PDF enviado. La casilla de consentimiento registra que el administrador confirmó el permiso del cliente.
- El envío usa `POST /v3/messages`, `channel: ["whatsapp"]`, plantilla e `Idempotency-Key`. El estado inicial `QUEUED` indica aceptación, no entrega. El webhook firmado actualiza el estado a `SENT`, `DELIVERED`, `READ`, `FAILED` o `BLOCKED`. En sandbox el estado local se muestra como `SANDBOX`.

## Seguridad y límites

El enlace del PDF contiene un token aleatorio de 256 bits. Cualquier persona con el enlace puede abrirlo, por lo que no se debe publicar; borrar el registro del vehículo revoca el enlace. Las fotografías en Vercel Blob usan URLs públicas y deben tratarse como evidencia compartible. El webhook valida HMAC y antigüedad del evento antes de actualizar la bitácora. Los importes del PDF son estimados y no equivalen a un comprobante fiscal.

Documentación de referencia: [migración v2 a v3](https://docs.sent.dm/start/advanced/migration-v2-v3), [envío de mensajes](https://docs.sent.dm/start/guides/sending-messages), [webhooks](https://docs.sent.dm/start/webhooks/security).
