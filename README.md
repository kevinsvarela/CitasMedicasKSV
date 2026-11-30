# CitasMedicas

Sistema de citas médicas en tres capas: Data y Business en PHP con Slim, Presentation en Angular y la base de datos en MySQL.

| Parte | Dónde corre | Puerto |
| --- | --- | --- |
| Base de datos (MySQL) | Docker | 3307 |
| Data | Docker | 8080 |
| Business (API) | Docker | 9090 |
| Presentation (Angular) | Local con pnpm | 4200 |

## Requisitos

- Docker Desktop
- Node.js 22 o superior y pnpm

## Levantar el proyecto

1. Desde la raíz del repositorio, levantar la base de datos, Data y Business:

   ```bash
   docker compose up -d --build
   ```

   La primera vez MySQL carga `db_dump/scripts.sql` con la estructura y los datos de prueba. Si ya existe la carpeta `mysql`, el script no se vuelve a cargar; para empezar con los datos de prueba de nuevo hay que bajar los contenedores (`docker compose down`) y borrar esa carpeta.

2. En otra terminal, levantar la Presentation:

   ```bash
   cd Presentation
   pnpm install
   pnpm start
   ```

3. Abrir http://localhost:4200 e iniciar sesión con alguno de los usuarios de prueba que están en [SUPUESTOS.md](SUPUESTOS.md).

## Pruebas

### Business (PHPUnit)

La imagen normal de Business no trae PHPUnit. Para correr las pruebas hay que construirla con las dependencias de desarrollo:

```bash
docker compose build --build-arg COMPOSER_DEV=1 webnegocio
docker compose up -d webnegocio
docker compose exec webnegocio vendor/bin/phpunit
```

### Presentation (Vitest)

```bash
cd Presentation
pnpm test
```
