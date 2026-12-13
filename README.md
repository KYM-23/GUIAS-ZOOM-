# Guías Zoom — Aplicación Web Multiplataforma (PWA)

Aplicación web minimalista y responsive (PWA) para registrar, validar, visualizar, copiar y administrar números de guías de envío Zoom de **10 dígitos numéricos**.

## Funcionalidades implementadas
- **Dos funciones separadas y elegibles**: Selector principal para elegir entre **Registrar guías** (solo ingreso y validación rápida) y **Visualizar guías** (solo consulta, copiado y administración de la lista).
- **Ingreso y validación automática**: Acepta exclusivamente 10 dígitos numéricos (`0-9`), bloqueando letras y caracteres especiales al escribir o pegar.
- **Control de duplicados**: Impide registrar un número de guía repetido y resalta el registro existente.
- **Lista clara y legible**: Muestra los números con tipografía grande (`tabular-nums`), ordenados del más reciente al más antiguo, junto al contador total en tiempo real.
- **Copiado rápido**: Copia individual por guía o copia de toda la lista en un clic.
- **Eliminación segura**: Eliminación individual con opción **Deshacer** y limpieza total con modal de confirmación.
- **Persistencia local**: Guarda automáticamente los registros en `localStorage` para mantenerlos al recargar o cerrar la aplicación.
- **Soporte PWA**: Incluye `manifest.webmanifest`, íconos PNG y `sw.js` para uso sin conexión e instalación en Windows, Mac, Android e iOS.

## Cómo ejecutar localmente
Para probar todas las funciones PWA (incluido Service Worker e instalación):
1. Inicia un servidor HTTP estático apuntando a esta carpeta (por ejemplo `npx serve`, `python -m http.server`, o el servidor incluido `serve.ps1`).
2. Abre `http://localhost:8080` en Chrome, Edge o Safari.
3. En móviles (Android/iPhone) puedes usar la opción **"Instalar aplicación"** o **"Agregar a pantalla de inicio"**.
