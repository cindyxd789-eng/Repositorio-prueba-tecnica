# Prueba Técnica — QA Engineer: Integración y análisis de chatbot

Simula conversaciones entre dos IAs: **Groq** actúa como usuario humano y **Cohere** actúa como chatbot. Al final de cada escenario, Groq analiza la conversación y genera un veredicto.

## Tecnologías

- [Groq](https://console.groq.com) — modelo `llama-3.1-8b-instant` (usuario simulado + evaluador)
- [Cohere](https://cohere.com) — modelo `command-r` (chatbot evaluado)

## Requisitos

- Node.js 18 o superior
- Claves API de Groq y Cohere

## Instalación

```bash
npm install
```

## Configuración

Copia el archivo de ejemplo y agrega tus claves:

```bash
cp .env.example .env
```

Edita `.env`:

```
GROQ_API_KEY=tu_clave_de_groq
COHERE_API_KEY=tu_clave_de_cohere
```

## Ejecución

```bash
node index.js
```

Los resultados se guardan automáticamente en la carpeta `/output`.

## Escenarios

| # | Nombre | Descripción |
|---|--------|-------------|
| 1 | Consulta simple | Saludo, pregunta concreta y solicitud de más detalles |
| 2 | Cambio de tema | Inicia con programación y cambia abruptamente a cocina |
| 3 | Seguimiento encadenado | Preguntas relacionadas entre sí sobre el mismo tema (espacio) |
| 4 | Mensajes ambiguos | Mensajes vagos y sin contexto para estresar al chatbot |

## Estructura del proyecto

```
proyecto/
├── index.js          ← script principal
├── README.md
├── .env.example      ← variables de entorno sin valores reales
├── package.json
└── output/
    ├── escenario-1-consulta-simple.json
    ├── escenario-2-cambio-de-tema.json
    ├── escenario-3-seguimiento-encadenado.json
    └── escenario-4-mensajes-ambiguos.json
```

## Estructura del JSON de salida

```json
{
  "escenario": "nombre del escenario",
  "turnos": [
    { "rol": "groq",   "mensaje": "..." },
    { "rol": "cohere", "mensaje": "..." }
  ],
  "veredicto": "PASS | FAIL | PARCIAL",
  "analisis": "Explicación de 2-3 oraciones generada por Groq"
}
```
