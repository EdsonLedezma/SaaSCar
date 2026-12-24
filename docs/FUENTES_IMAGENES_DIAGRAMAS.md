# Imágenes, diagramas y correspondencia con vehículos

Investigación del 26 de octubre de 2026. Este documento separa fotografías comerciales, logotipos e información técnica: tienen fuentes, derechos y reglas de aplicación diferentes.

## Estado del proyecto

- Hay seis logotipos locales en `public/logosmarcas` (BMW, Chevrolet, Ford, Mazda, Nissan y Toyota). `floating-brands.tsx` los referencia con rutas fijas. No hay fotos de modelos en el catálogo.
- `CatalogAsset` ya guarda un archivo de un `CatalogDocument`; `CatalogDocumentFitment` conecta el documento con variantes específicas. Sirve como base para diagramas, pero no para logotipos ni fotografías generales.
- El endpoint `/api/admin/upload` usa `BLOB_READ_WRITE_TOKEN` y carga imágenes del vehículo **del taller** en un Blob público. Debe seguir separado de las imágenes **globales del catálogo** y de los diagramas de pago.

## Fuentes candidatas

| Material | Fuente | Qué permite y qué hay que comprobar |
| --- | --- | --- |
| Diagramas eléctricos, componentes, procedimientos | [TecRMI](https://www.tecalliance.net/products?highlight=tecrmi-data&solution=repair-maintenance) y su [documentación de servicios](https://tecrmi-services.tecalliance.net/docs/ServiceOverview.html) | API REST/SOAP por tipo de vehículo, módulos de cableado, fusibles, ubicaciones y manuales. Es la opción más directa para una integración por variante. Solicitar licencia comercial, cobertura MX y permiso expreso para almacenar/servir SVG, HTML o imágenes desde Vercel Blob; acceso a la API no implica ese permiso. |
| Diagramas y datos de reparación | [Autodata API](https://developer.autodata-group.com/page), [documentación](https://developer.autodata-group.com/docs) | Ofrece identificación, diagramas y procedimientos mediante API. Requiere API key y acuerdo comercial. Confirmar campos de vehículo, mercados, precios y derechos de caché/redistribución antes de integrarla. |
| Boletines y campañas con ilustraciones | [NHTSA Manufacturer Communications](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | PDFs públicos con metadatos por marca/modelo/año; algunos incluyen dibujos o fotos. Es complemento, no biblioteca completa de cableado. Como suelen ser documentos del fabricante, publicación en NHTSA no equivale automáticamente a permiso para copiar imágenes al Blob; inicialmente guardar enlace y metadatos. Cobertura principalmente estadounidense. |
| Fotos de modelos | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Simple_media_reuse_guide) | Seleccionar **archivo por archivo**; guardar autor, URL de origen, licencia y crédito. Hay fotos aptas para uso comercial con atribución, pero la categoría o el nombre del archivo no prueban por sí solos año, versión ni mercado. Su [API de metadatos](https://commons.wikimedia.org/wiki/Help:Machine-readable_data) ayuda a registrar licencia y autor. |
| Fotos uniformes por configuración | [IMAGIN.studio](https://docs.imagin.studio/guides/getting-images/i.-core-data-and-setup/selecting-a-car) | Solicitudes por marca, familia, año y parámetros opcionales de carrocería, versión, motor, color y ángulo. Puede devolver la coincidencia más cercana o un placeholder cuando faltan datos, así que hay que validar cada asignación. Solicitar contrato que permita copiar imágenes a nuestros Blob; su documentación de inserción describe URLs de su CDN, no concede por sí sola derecho de rehosting. |
| Logos faltantes | [Simple Icons](https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md) o archivos de [Commons](https://commons.wikimedia.org/wiki/Category:Logos_of_automobile_manufacturers) | Comprobar derechos **por icono** y guías de marca. La licencia del proyecto Simple Icons no elimina derechos de marca. Priorizar archivos ya proporcionados por el propietario de este proyecto y conservar procedencia de los nuevos. |

Un ejemplo concreto: la foto [“2024 Nissan Versa front view”](https://commons.wikimedia.org/wiki/File:2024_Nissan_Versa_front_view.jpg) identifica un **Versa SR 2024** y está bajo **CC BY 4.0**, con crédito al autor Deathpallie325. Puede ser candidata para ese año y acabado, con atribución; no debe asignarse automáticamente a todos los Versa ni a un Versa mexicano sin verificar equivalencia visual.

Los álbumes de prensa pueden parecer convenientes, pero no todos permiten este uso: [Toyota USA Newsroom](https://pressroom.toyota.com/image/) señala que sus materiales son solo para uso editorial y prohíbe publicidad o fines comerciales. No importar en masa imágenes de prensa al catálogo de pago sin una licencia distinta.

## Correspondencia exacta

1. Resolver vehículo con `CatalogMake` → `CatalogModel` → `CatalogGeneration` → `CatalogVariant`, conservando `marketCode`, año, motor, carrocería, transmisión y `trim`. Para diagramas, usar identificador específico del proveedor (`CatalogVariantExternalId`) y, si está disponible, VIN decodificado con validación manual de los campos ambiguos.
2. Asociar un diagrama a `CatalogDocument` y sus variantes mediante `CatalogDocumentFitment`. Registrar sistema (por ejemplo, arranque o ABS), rango de fechas de producción, VIN de inicio/fin y versión del documento. Cuando falta información para resolver un rango, mostrar “aplicabilidad por verificar”, no presentar el diagrama como exacto.
3. Crear una entidad separada de imagen de catálogo con cuatro asociaciones explícitas: marca (logo), modelo (foto genérica), generación (foto de carrocería) y variante (foto exacta). Una imagen de modelo no debe verse como prueba de la versión. Orden de búsqueda: variante exacta → generación con mercado/año confirmado → modelo genérico con rótulo → placeholder.
4. Mantener el ID de la imagen del proveedor, metadatos del archivo, licencia, autor, URL de origen, fecha de revisión y hash junto con la ruta del Blob. Si un proveedor solo permite mostrar desde su CDN, guardar `externalUrl` y **no** subir una copia.

## Diseño para Vercel Blob

- **Público:** logotipos y fotografías con derecho de redistribución. Rutas inmutables como `catalogo/marcas/nissan/logo/<hash>.svg` y `catalogo/modelos/nissan/versa/2024/us/sr/frente/<hash>.webp`.
- **Privado:** diagramas, procedimientos y PDFs del catálogo de pago **solo si el contrato permite alojarlos**. Usar un Blob privado y token propio; servirlos mediante una ruta del servidor que compruebe `CatalogSubscription` y el `CatalogDocumentFitment` antes de devolver el archivo. Un Blob público tiene URL accesible sin pasar por el paywall.
- **Base de datos:** PostgreSQL guarda vínculos, licencias, hashes y aplicabilidad; Blob guarda bytes. No guardar un URL privado como enlace directo en HTML. Tratar cada blob como inmutable para evitar imágenes viejas en caché.
- **Aislamiento:** conservar `BLOB_READ_WRITE_TOKEN` del taller para sus fotos actuales; configurar tokens de catálogo separados si se crean almacenes públicos y privados propios. Evitar copiar diagramas licenciados al almacén público.

[Vercel Blob](https://vercel.com/docs/vercel-blob) permite varios almacenes por proyecto y distingue acceso público y privado. La [documentación de seguridad](https://vercel.com/docs/vercel-blob/security) confirma que los blobs públicos son accesibles mediante su URL y que los privados requieren lectura autenticada. La versión actual de `@vercel/blob` del proyecto (`^2.4.0`) admite almacenamiento privado según la [guía de Vercel](https://vercel.com/docs/vercel-blob/private-storage).

## Próxima implementación propuesta

1. Completar la identificación de acabados comerciales en `CatalogVariant` antes de asociar fotos de vehículos a una versión exacta.
2. Pedir cotización y condiciones de API, cobertura mexicana y rehosting a TecRMI y Autodata antes de diseñar la carga de diagramas. Si no permiten rehosting, integrar vista autorizada o enlaces en vez de copiar archivos.

## Logos y explorador implementados

`CatalogImage` guarda el logo publicado y lo asocia a `CatalogMake`. `pnpm catalog:logos` valida los 16 archivos; `pnpm catalog:logos --write` los sube o actualiza de forma idempotente en Vercel Blob bajo `catalogo/marcas/`. Seis provienen de `public/logosmarcas`, ocho de Simple Icons y dos de Wikimedia Commons. Usa `CATALOG_BLOB_READ_WRITE_TOKEN` si está configurado y, mientras se separan los buckets, `BLOB_READ_WRITE_TOKEN` como alternativa.

La consola `/admin/catalogo` muestra las marcas con logo, conteos y modelos paginados. Requiere rol `ADMIN`. El lote de fotografías piloto se retiró de Blob y de PostgreSQL; no aparece en las fichas del catálogo.
