# Cargas del catálogo de vehículos

El catálogo global se alimenta por importadores separados. Cada fila conserva su fuente e identificador externo. Las tablas de talleres y clientes no participan en estas cargas.

## Fuentes y alcance

- [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/): marcas y nombres de modelos reportados por fabricantes. La lista no prueba que una versión se venda en México ni que exista para un año determinado.
- [FuelEconomy.gov, EPA/DOE](https://www.fueleconomy.gov/feg/ws/index.shtml): configuraciones, motor, combustible, transmisión, tracción y consumo. Todas las variantes de esta fuente se guardan con `marketCode = US`; sus especificaciones quedan en `DRAFT`. No son capacidades de servicio, torques ni diagramas.
- [Simple Icons](https://simpleicons.org/) y archivos identificados de [Wikimedia Commons](https://commons.wikimedia.org/): logos publicados en Vercel Blob con fuente, enlace y metadatos de atribución.

## Ejecución

Desde la raíz de SaaSCar, los importadores muestran una vista previa sin escribir hasta que se agrega `--write`:

```bash
pnpm catalog:vpic --makes=ACURA,BUICK,CADILLAC,CHRYSLER,GMC,INFINITI,LEXUS,LINCOLN,MITSUBISHI,SUBARU,VOLVO,PORSCHE,RAM
pnpm catalog:vpic --makes=ACURA,BUICK,CADILLAC,CHRYSLER,GMC,INFINITI,LEXUS,LINCOLN,MITSUBISHI,SUBARU,VOLVO,PORSCHE,RAM --write

pnpm catalog:epa:bulk
pnpm catalog:epa:bulk --write

pnpm catalog:logos
pnpm catalog:logos --write
```

El importador EPA descarga el CSV oficial completo y aplica reglas explícitas para asociar los nombres de configuración a 21 modelos vPIC entre 2023 y 2026. Se puede usar una copia local con `--file=C:/ruta/vehicles.csv`. Valida columnas, cantidad de filas, IDs duplicados y vínculos previos; registra el SHA-256 y los conteos en `CatalogImportRun`. Las claves únicas y `skipDuplicates` permiten repetir la carga. Si EPA revisa un valor ya importado, se actualiza el valor conservando su fuente.

Los logos ya publicados se conservan; `catalog:logos --write` solo sube los que faltan. Necesita `CATALOG_BLOB_READ_WRITE_TOKEN` o `BLOB_READ_WRITE_TOKEN` en `.env`.

## Estado al 9 de noviembre de 2026

| Dato | Cantidad |
| --- | ---: |
| Marcas | 29 |
| Modelos | 1,908 |
| Variantes US | 389 |
| Especificaciones | 2,723 |
| Logos publicados | 29 |
| Documentos y diagramas | 0 |

De los 1,908 nombres de modelos, **21 modelos de 10 marcas** tienen especificaciones en las variantes EPA importadas. El resto son entradas de índice vPIC: todavía no tienen ficha técnica. La consola `/admin/catalogo` muestra primero los modelos con datos y permite abrir el índice completo por separado. El catálogo para talleres solo lista modelos con especificaciones.

Esta carga añadió 13 marcas, 398 modelos, 362 variantes, 2,561 especificaciones y 13 logos. El CSV EPA usado fue el de [descarga oficial](https://www.fueleconomy.gov/feg/download.shtml), actualizado el 4 de noviembre de 2026; SHA-256 `e840f1532db12a92a5f57228f137ee08704dd070aa201d02fc5d6d8a5ebe8b74`.
