# EstacionKusMedios Digital — Radio PWA

Reproductor de radio en vivo tipo Progressive Web App (PWA) compatible con **Icecast** y **AzuraCast**.

## Emisoras incluidas

| Emisora | Tipo | Género |
|---|---|---|
| RadioAventuraMX | Icecast | Variado |
| RunaRadio Irapuato | AzuraCast | Comunitaria |
| EstacionKusFM | AzuraCast | Música y Entretenimiento |

## Características

- Reproductor de audio HTML5 con streaming en vivo
- Metadatos en tiempo real (canción, artista, carátula)
- Compatibilidad con servidores Icecast y AzuraCast
- Interfaz PWA instalable en móvil y escritorio
- Modo claro y oscuro
- Historial de canciones reproducidas
- Controles de volumen y navegación entre emisoras
- Ecualizador visual animado
- MediaSession API (controles en notificaciones del sistema)
- Atajos de teclado (espacio, flechas)
- Service Worker para cache offline
- Diseño responsivo (móvil y escritorio)

## Tecnologías

- HTML5, CSS3, JavaScript vanilla
- Service Worker + manifest.json (PWA)
- AzuraCast NowPlaying API
- Icecast status-json.xsl

## Instalación local

```bash
# Clonar el repositorio
git clone https://github.com/luisitoys12/radio-pwa.git
cd radio-pwa

# Servir con cualquier servidor estático
npx serve .
# o
python3 -m http.server 3000
```

## Despliegue

El sitio se despliega automáticamente en GitHub Pages desde la rama `main`.

## Licencia

MIT — Creado por [EstacionKusMedios Digital](https://estacionkusmedios.org)
