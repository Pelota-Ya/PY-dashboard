#!/usr/bin/env node
// Hook UserPromptSubmit: en cada mensaje le recuerda a Claude que elija y cargue las skills que aplican.
// Lo que se imprime acá se agrega como contexto del pedido. Nunca falla.
process.stdout.write(
  'Recordatorio del proyecto: antes de responder, evaluá qué skills aplican a este pedido según la tabla ' +
    '"Selección automática de skills" del CLAUDE.md de la raíz, cargalas (herramienta Skill, o leyendo su SKILL.md ' +
    'si es de un repo y todavía no está cargada) y empezá la respuesta con "Skills: …".\n',
);
