# SMURFIT 2.0 · Panorama, centro de decisiones para empresas

**En el computador:** doble clic en `index.html`.

**En el celular:** doble clic en `ABRIR_EN_CELULAR.bat` (necesita Node.js). Muestra una dirección como `http://192.168.x.x:8080`;
ábrela en el celular conectado a la misma red Wi-Fi. Si Windows pregunta por el firewall, permite solo redes privadas.
Cierra la ventana para detenerlo. El celular guarda sus propios datos (usa Reportes → copia de seguridad para pasarlos).

**Instalarla como app:** en iPhone, Safari → Compartir → «Agregar a inicio». En Android, para la opción «Instalar app»
y el uso sin conexión hace falta publicar la carpeta en una dirección **https** (por ejemplo GitHub Pages o Netlify);
con la dirección de la red local solo se puede agregar un acceso directo.

## Cómo está organizada

| Botón | Qué se hace |
|---|---|
| **Inicio** | Salud de la empresa, 4 accesos, gráficas (dólar, ingresos y lluvia) y pendientes de hoy |
| **Enviar** | 1) ruta, 2) tamaño y peso, 3) elegir. Mapa y distancia reales, transportadoras y precios anotados |
| **Comprar** | Buscar proveedores en internet, guardarlos, calificarlos, comparar precios con flete. Inventario |
| **Dinero** | Ingresos y gastos, calculadoras. Dólar (TRM) e importaciones |
| **Decidir** | Escenarios, riesgos, decisiones y cifras de Colombia |

El círculo con tus iniciales (arriba a la derecha) tiene Reportes, Ajustes, modo oscuro y cambio de empresa. Lo
secundario de cada pantalla está plegado: se abre tocando su título.

## De dónde sale la información

| Dato | Fuente | Alcance |
|---|---|---|
| Proveedores y empresas de transporte | SECOP II «Proveedores registrados», datos.gov.co | Empresas registradas para vender al Estado, con los datos que cada una declaró. No es un directorio completo ni verificado. Se excluyen personas naturales y no se piden datos de representantes legales |
| Ruta, kilómetros y horas | OSRM (OpenStreetMap), servidor público de demostración | Para uso ligero; si falla, se estima la distancia |
| Mapa | Natural Earth (dominio público), incluido en la app | Contornos, sin calles |
| TRM | Superintendencia Financiera, datos.gov.co | Oficial |
| Indicadores del país | Banco Mundial | Anuales, con rezago |
| Clima | Open-Meteo | Pronóstico a 7 días |

**Precios de envío:** son estimados para comparar modalidades; no se encontró una fuente pública con tarifas en vivo.
Cada transportadora tiene enlace a su sitio y un campo para anotar el precio real. Las tarifas base se editan en Ajustes.

Los datos de la empresa se guardan en el navegador, no dentro de esta carpeta. Para llevarlos a otro computador:
Reportes → «Descargar respaldo», y allá «Restaurar copia». Las cuentas son locales (separan usuarios en un equipo, no
son un sistema de seguridad). Para compartir datos entre equipos haría falta un servidor.

## Archivos

HTML, CSS y JavaScript sin frameworks. `js/web.js` (búsqueda y rutas), `js/map.js` y `js/colombia.js` (mapa),
`js/mod-*.js` (un archivo por módulo), `js/app.js` (navegación), `css/app.css` (diseño), `manifest.webmanifest` y
`sw.js` (instalación). Esta carpeta es autónoma: se puede mover o comprimir completa.
