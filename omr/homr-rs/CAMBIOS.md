# Origen y cambios

Copia de [pzfreo/homr-rs](https://github.com/pzfreo/homr-rs) (AGPL-3.0-only), revisión
`19207e6c0bd5d3e69c19207cb1baf23f227d8d59`, port a Rust de
[homr](https://github.com/liebharc/homr) de Christian Liebhardt.

Cambios de Cuerdas Novatas (diciembre de 2026):

- Se quitaron los binarios de `src/bin` y de `bench/`.
- `src/segnet.rs`: convolución propia para WebAssembly (`run_wasm`), con los canales
  entrelazados por fila y multiplicación-suma relajada. Cambia el orden de las sumas, así que
  los últimos bits pueden diferir de homr; las clases por píxel son las mismas salvo empates.
