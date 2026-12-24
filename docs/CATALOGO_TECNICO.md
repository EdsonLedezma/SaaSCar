# Catálogo técnico de vehículos

El catálogo es global. `Vehicle` sigue representando un auto ingresado por un taller y conserva sus campos libres (`make`, `model`, `year`, `engine`) para no romper registros previos. Su nuevo `catalogVariantId` es opcional y apunta a una configuración verificada del catálogo.

## Estructura

`CatalogMake` → `CatalogModel` → `CatalogGeneration` (opcional) → `CatalogVariant` (año modelo, mercado y configuración). `CatalogEngine` se reutiliza entre variantes de una marca. `code` en la variante es un identificador estable dentro de modelo, año y mercado; puede ser `base` cuando la fuente aún no distingue motor o versión. No se debe asumir que un vehículo vendido en Estados Unidos tiene las mismas especificaciones que uno vendido en México.

`CatalogSource` registra procedencia, términos y política de reutilización. Las tablas `Catalog*ExternalId` conservan los identificadores de cada proveedor y permiten importaciones idempotentes. `CatalogImportRun` deja un historial de ejecuciones. `CatalogDocument` cubre manuales, procedimientos, diagramas, boletines y recalls; `CatalogDocumentFitment` determina las variantes a las que aplica y `CatalogAsset` almacena referencias a archivos externos o a objetos propios. `CatalogSpecification` guarda datos puntuales, como capacidad de aceite o torque, con fuente y estado de revisión.

Los documentos y especificaciones entran en `DRAFT`. Solo se publican después de comprobar fuente, variante, unidades y derechos de uso. Un URL accesible no equivale a permiso para copiar o alojar un archivo. Un diagrama sin permiso de redistribución se conserva como enlace (`externalUrl`) si la fuente admite enlazarlo; no se carga a `storageKey`.

## Fuentes investigadas (26 de octubre de 2026)

| Fuente | Qué aporta | Acceso y límite |
| --- | --- | --- |
| [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/Home/Index) | Marcas, modelos, años y decodificación VIN; IDs estables para importación. | API JSON/CSV/XML pública. Tiene control de tráfico. Datos de vehículos destinados a EE. UU.; no es una fuente de procedimientos ni diagramas. |
| [NHTSA recalls, complaints y manufacturer communications](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | Campañas de seguridad, quejas y comunicaciones/boletines. | API y archivos descargables según conjunto. Las quejas son reportes de consumidores, no diagnósticos confirmados. Validar aplicabilidad por mercado y versión. |
| [FuelEconomy.gov](https://www.fueleconomy.gov/feg/ws/index.shtml) | Configuraciones de vehículos, combustible, consumo, emisiones y atributos técnicos generales. | API JSON/XML y [CSV descargable](https://www.fueleconomy.gov/feg/download.shtml). Datos de pruebas EPA para mercado estadounidense; consumo no equivale a capacidad de fluidos ni instrucción de reparación. |
| [INEGI RAIAVL](https://www.inegi.org.mx/datosprimarios/iavl/default.html) | Marcas y modelos presentes en ventas, producción o exportación de vehículos ligeros en México. | Tabulados y publicaciones oficiales; útil para priorizar cobertura mexicana. No ofrece manuales, diagramas ni configuraciones mecánicas completas. Revisar condiciones del conjunto antes de importarlo. |

### Orden sugerido de carga

1. Crear fuentes y cargar marcas/modelos con IDs de vPIC. Normalizar nombres sin perder el nombre original de cada fuente.
2. Cruzar con RAIAVL para priorizar modelos relevantes en México; crear variantes `MX` solo cuando exista evidencia de año y configuración. No copiar automáticamente variantes `US` a `MX`.
3. Enriquecer variantes verificadas con FuelEconomy.gov y guardar su ID externo. Mantener separados los valores estimados de EPA de las especificaciones de servicio.
4. Agregar recalls y boletines como documentos con vínculo a la fuente y aplicabilidad comprobada.
5. Incorporar procedimientos, torques, fluidos y diagramas propios o licenciados, con revisión técnica antes de publicar.

### Reglas para importadores futuros

- Hacer `upsert` usando `Catalog*ExternalId`, no el nombre visible. Guardar `CatalogImportRun` con conteos y errores.
- No crear una variante específica a partir de un resultado VIN con campos vacíos o ambiguos; dejarla como pendiente de revisión.
- Validar que `generationId` pertenezca a `modelId` y que `engineId` pertenezca a la marca del modelo antes de guardar `CatalogVariant`.
- Para `CatalogAsset`, exigir exactamente una ubicación (`storageKey` o `externalUrl`) en la capa de aplicación. PostgreSQL no recibe archivos binarios.
- Mantener el catálogo separado de `Vehicle`: un VIN o los datos del cliente no se comparten entre talleres.

El proyecto actualmente no tiene migraciones versionadas y usa `prisma db push`. Al añadir `CatalogSubscription` se volvió a sincronizar el esquema con la base configurada.

## Primera carga y acceso de pago

El 26 de octubre de 2026 se cargaron en la base configurada: **16 marcas, 1 510 modelos vPIC, 27 variantes US de FuelEconomy.gov y 162 atributos importados**. Los atributos EPA permanecen en `DRAFT`, con aviso visible de que no tienen revisión técnica. No se cargaron diagramas ni manuales de reparación.

Las cargas se pueden repetir sin duplicar identificadores externos:

```sh
node --env-file=.env scripts/import-vpic-catalog.mjs --write
node --env-file=.env scripts/import-epa-variants.mjs --write
```

Sin `--write`, los scripts consultan las APIs y muestran conteos sin escribir en PostgreSQL. Los scripts usan la base indicada por `POSTGRES_PRISMA_URL`.

`CatalogSubscription` es independiente de `Workshop.subscriptionStatus`. La ruta `/catalogo` y el detalle de cada modelo comprueban esa suscripción en el servidor. La suscripción del catálogo usa el mismo cliente Stripe del taller, pero un precio y estado separados. Configurar `STRIPE_CATALOG_PRICE_ID` con un precio recurrente antes de ofrecer el checkout. Los webhooks identifican el producto mediante `subscription.metadata.product = catalog`; los eventos del catálogo solo actualizan `CatalogSubscription`. Sin ese precio configurado, el checkout responde como no disponible.
