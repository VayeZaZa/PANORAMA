<p align="center">
  <img src="assets/icon-512.png" alt="Panorama" width="120">
</p>

<h1 align="center">Panorama</h1>
<p align="center"><b>El centro de decisiones para pequeñas empresas colombianas.</b><br>Decisiones con datos reales, no a ojo.</p>

---

## ¿Qué es?

Panorama es una aplicación de escritorio (Windows) y móvil (Android) que reúne en un solo lugar la información que una pyme necesita para decidir. Se adapta al sector de cada negocio: café, cacao, agro, comercio, manufactura, alimentos, servicios, tecnología, construcción, logística u otro.

- 💵 **Inicio**: dólar del día (TRM), clima de tu ciudad y alertas útiles.
- 🚚 **Envíos**: cotiza y compara transporte en Colombia con mapa y distancia real.
- 🏭 **Proveedores**: busca empresas reales registradas en Colombia (SECOP II), con su contacto.
- 📈 **Dinero**: ingresos, gastos y cuánto debes vender para no perder.
- 🎯 **Escenarios**: juega con «¿qué pasaría si…?» antes de que pase.
- 💬 **Chat y equipo**: chat interno, mensajes directos y tareas para las personas invitadas a la empresa.
- 📄 **Reportes**: Excel, Word y PDF listos para compartir.
- 🙂 **Perfil**: foto propia o avatares tiernos inspirados en cada sector.

🎬 **Mira el video de introducción (49 s):** [media/panorama-introduccion.mp4](media/panorama-introduccion.mp4)

## Instalación

Descarga los archivos desde la sección **[Releases](../../releases/latest)** de este repositorio.

| Equipo | Archivo | Cómo abrirla |
|---|---|---|
| 💻 Windows | `Panorama.exe` | Doble clic. No requiere instalación. |
| 📱 Android | `Panorama.apk` | Cópialo al celular y ábrelo. Si lo pide, permite instalar apps de esta fuente. |

Sin cuenta, la app funciona y guarda los datos solo en tu equipo. Si creas una cuenta, los datos se guardan en la nube y se activan el chat y las invitaciones del equipo.

### Para desarrolladores

Requiere [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install
npm run desktop       # abre la app de escritorio
npm test              # pruebas automáticas
npm run dist:win      # genera el .exe en dist/
npm run android:apk   # genera el .apk de Android
```

## Tecnología

JavaScript sin frameworks · Electron (Windows) · Capacitor (Android) · Supabase (cuentas, base de datos y chat en tiempo real).
