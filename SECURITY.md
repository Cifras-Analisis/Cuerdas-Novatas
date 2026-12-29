# Seguridad

## Comprobar una descarga

Baja la app solo desde [Releases](https://github.com/Cifras-Analisis/Cuerdas-Novatas/releases). Cada versión trae `SHA256SUMS.txt` con la huella de cada archivo.

Windows (PowerShell):

```powershell
Get-FileHash .\Cuerdas-Novatas-1.3.0-Windows-instalador.exe
```

Linux:

```bash
sha256sum --check --ignore-missing SHA256SUMS.txt
```

El APK va firmado siempre con la misma clave. Android rechaza una actualización que no la tenga. Esta es la huella SHA-256 del certificado, que puedes ver con `apksigner verify --print-certs`:

```
e0fa70e6130c7e156cf2ec37aec5b39acba5a5c945d3517506772747a23d2159
```

El instalador de Windows no tiene certificado de editor, que es de pago. Por eso SmartScreen avisa. Compara la huella antes de aceptar.

## Cómo está protegida

- **Permisos de Android:** micrófono, para oír tu instrumento; internet, para los buscadores y los enlaces que abras; y notificaciones, solo si activas los recordatorios. Para volver a programarlos al encender el teléfono usa el permiso de arranque. No pide alarmas exactas, ubicación, contactos ni acceso general a tus archivos. La foto la toma la app de cámara del teléfono.
- **Conexiones:** solo https, y solo cuando buscas partituras, traes un enlace o buscas actualizaciones. Android bloquea el tráfico sin cifrar. Los buscadores consultan una lista fija de sitios, sin cookies, sin seguir desvíos a otras páginas y con límite de tamaño y de tiempo.
- **MuseScore, LaCuerda y Ultimate Guitar:** se abren en tu navegador. La app no entra a tu cuenta de esos sitios, no pide contraseñas y no descarga nada de ellos por su cuenta.
- **Tablaturas:** se leen como texto. Nada de lo que traigan se ejecuta ni se muestra como página web. Los archivos de Guitar Pro se abren en un hilo aparte, con límite de tamaño y de tiempo. En Android la app acepta texto compartido desde otra app, y nada más.
- **Contenido ajeno:** la ventana solo muestra los archivos de la propia app, con una política que impide ejecutar código de fuera. Los enlaces se abren en tu navegador. Las partituras y copias importadas tienen límite de tamaño y se revisan antes de guardarlas.
- **Recordatorios:** los programa tu propio equipo, sin servidores ni mensajes por internet. En Android, ninguna otra app puede activarlos. En Windows y Linux la app solo arranca con el equipo si enciendes «Avisar también con la app cerrada», y deja de hacerlo al apagarlo.
- **Escritorio:** la interfaz corre aislada, sin acceso al sistema. Lo único que puede pedirle a la ventana es programar recordatorios. El ejecutable no acepta código por argumentos ni variables. En Windows comprueba además que sus archivos no hayan cambiado.
- **Copias en la nube:** desactivadas en Android. Tus avances, fotos y grabaciones no se suben a tu cuenta de Google.
- **Dependencias:** versiones fijas en `package-lock.json` y `Cargo.lock`. Los modelos se comprueban con su SHA-256 al descargarlos.

## Avisar de un problema

Abre un [issue](https://github.com/Cifras-Analisis/Cuerdas-Novatas/issues) que diga que encontraste un fallo de seguridad, sin los detalles para aprovecharlo, y acordamos por dónde enviarlos. Se corrige la última versión publicada.
