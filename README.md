# VillaManager

[![pruebas](https://github.com/jjsoftwarecreations/villa-manager/actions/workflows/pruebas.yml/badge.svg)](https://github.com/jjsoftwarecreations/villa-manager/actions/workflows/pruebas.yml)

App web para llevar alojamientos de alquiler desde el celular o la computadora: reservas,
limpiezas con evidencia, gastos y cuentas del mes.

**[Abrir la demostración](https://jjsoftwarecreations.github.io/villa-manager/)**: no pide cuenta y
todos los datos son inventados.

**Mobile-first web app for short-term rental hosts.** [Live demo](https://jjsoftwarecreations.github.io/villa-manager/) · [More in English](#in-english)

![Demostración: la persona de limpieza sube una foto, marca los pasos en su celular y el avance aparece al momento en el de la administradora](docs/demo.gif)

## Qué hace

- **Reservas** en un calendario por casa. No deja cruzar dos estancias y propone los montos con el
  precio por noche y la comisión de la plataforma.
- **Limpiezas** con una lista por zonas. La lista se abre al subir una foto o un video de cómo
  estaba la casa, y el avance se ve en vivo en las demás pantallas.
- **Cuentas del mes**: ganancia, limpieza, gastos, resultado y ocupación.
- **Avisos** cuando una casa recibe gente pronto y su limpieza sigue sin cerrar.
- **Huéspedes** con su contacto cifrado, y solo si dieron permiso para guardarlo.
- **Dos papeles**: administración ve todo; limpieza ve únicamente sus limpiezas, sin precios ni
  huéspedes.

![Reservas: ocupación de cada casa en el mes](docs/reservas.png)

<img src="docs/limpieza-celular.png" width="560" alt="Una limpieza en el celular, antes y después de subir la evidencia" />

## Pruébalo en tu equipo

Necesitas Node 22 o más reciente.

```bash
npm install
npm run dev
```

Entra como Julia (administración) en una pestaña y como Elías (limpieza) en otra: lo que marca
Elías aparece al momento en la pantalla de Julia. En la demostración los datos se guardan solo en
tu navegador.

## Con una base de datos

La app usa [Supabase](https://supabase.com) cuando encuentra sus dos variables:

1. Crea un proyecto y aplica las migraciones: `npx supabase link` y luego `npx supabase db push`.
2. Copia `.env.example` como `.env` y pon la dirección del proyecto y la clave pública (`anon`).
3. En Authentication, crea tu cuenta. La primera queda como administración; las siguientes, como
   limpieza.
4. Desactiva el registro abierto en Authentication, para que solo entre quien tú invites.

## Cómo está organizado

```
src/datos/        reglas, tipos y las dos fuentes de datos: demo.ts y supabase.ts
src/componentes/  menú, calendario y piezas comunes
src/paginas/      una pantalla por archivo
supabase/         tablas, permisos y candados, en SQL
tests/            pruebas
```

Las pantallas no saben de dónde salen los datos: hablan con la interfaz de
[`repositorio.ts`](src/datos/repositorio.ts). Los permisos y las reglas importantes viven en la
base, así que tampoco se pueden saltar llamando a la API: el cruce de reservas es una restricción de
exclusión de PostgreSQL, y para abrir una lista de limpieza la base comprueba que el archivo de
evidencia exista de verdad.

## Pruebas

```bash
npm test
npm run lint
```

- `contrato.ts` son las mismas pruebas para la demostración y para Supabase. Contra Supabase corren
  en GitHub Actions, con un proyecto vacío.
- `base.test.ts` ejecuta las migraciones en un PostgreSQL embebido e intenta saltarse los permisos.
- `pantallas.test.tsx` recorre las pantallas como lo haría una persona.

## In English

VillaManager is a mobile-first web app for short-term rental hosts: a booking calendar that blocks
overlapping stays, cleaning checklists that unlock with photo or video evidence and update live,
monthly accounts and encrypted guest contacts. Built with React, TypeScript, Tailwind and Supabase
(PostgreSQL row-level security). The demo runs entirely in the browser with made-up data.

---

© 2026 JJ Software Creations. Código publicado como muestra de trabajo. Todos los derechos reservados.
