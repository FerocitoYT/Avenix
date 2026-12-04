export type DocImage={src:string;alt:string;caption:string};
export type DocArticle={id:string;category:string;title:string;body:string;position:number;published:boolean;images?:DocImage[]};
export function validDocImage(value:unknown):value is DocImage {if(!value||typeof value!=="object")return false;const i=value as DocImage;return typeof i.src==="string"&&/^\/docs\/[a-z0-9-]+\.(svg|png|jpg|webp)$/.test(i.src)&&typeof i.alt==="string"&&i.alt.trim().length>0&&i.alt.length<=200&&typeof i.caption==="string"&&i.caption.length<=250;}
export const defaultDocs:DocArticle[] = [
  {
    "id": "inicio",
    "category": "Primeros pasos",
    "title": "Configurar tu bot",
    "body": "1. Abre Discord Developer Portal, selecciona tu aplicación y consulta Application ID en General Information.\n2. En Discord, activa Ajustes de usuario → Avanzado → Modo desarrollador. Haz clic derecho en el servidor y copia su ID.\n3. En Axyon Control → Mis bots → Ajustes del bot introduce las credenciales de tu propia aplicación. No pegues tokens en canales ni capturas.\n4. Invita el bot a tu servidor mediante la configuración de instalación de Discord. Concede solo los permisos que necesiten los módulos.\n5. Guarda y comprueba Diagnóstico. Si no conecta, revisa el token, la suscripción y los intents privilegiados que necesitas.",
    "position": 0,
    "published": true,
    "images": [
      {
        "src": "/docs/inicio.svg",
        "alt": "Configuración del bot",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "presencia",
    "category": "Primeros pasos",
    "title": "Actividad y presencia",
    "body": "1. Selecciona tu instancia y abre Ajustes del bot.\n2. Elige tipo de actividad y texto. Configura la disponibilidad si está disponible.\n3. Guarda y comprueba el perfil del bot en Discord. Puede tardar unos instantes en reflejarse.",
    "position": 10,
    "published": true,
    "images": [
      {
        "src": "/docs/presencia.svg",
        "alt": "Actividad de Discord",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "seguridad",
    "category": "Seguridad",
    "title": "Moderación y anti-raid",
    "body": "1. Abre Esenciales → Moderación y seguridad.\n2. Configura umbrales de mensajes, repeticiones, menciones y entradas de usuarios. Empieza con valores conservadores.\n3. Añade excepciones de roles y canales cuando corresponda. Activa simulación antes de aplicar sanciones.\n4. Comprueba los registros y la jerarquía del bot. El bot no puede moderar miembros por encima de su rol.\n5. Prueba en un canal controlado antes de activar las sanciones.",
    "position": 20,
    "published": true,
    "images": [
      {
        "src": "/docs/seguridad.svg",
        "alt": "Protección del servidor",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "verificacion",
    "category": "Seguridad",
    "title": "Verificación de miembros",
    "body": "1. Elige Emoji, Captcha u OAuth según el flujo que necesitas.\n2. Configura canal, rol y presentación del panel. Para OAuth utiliza la URL de redirección indicada por Axyon.\n3. Guarda y prueba con un usuario sin privilegios.\n4. La recuperación OAuth solo funciona con miembros que hayan autorizado guilds.join y mantengan una autorización válida. Una copia de estructura por sí sola no recupera usuarios.",
    "position": 30,
    "published": true,
    "images": [
      {
        "src": "/docs/verificacion.svg",
        "alt": "Verificación",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "tickets",
    "category": "Comunidad",
    "title": "Configurar tickets",
    "body": "1. Crea un panel de apertura y selecciona su canal de publicación.\n2. Define título, descripción, color y el tipo de selector. Crea las categorías de tickets.\n3. Asigna roles de soporte, categoría de destino y máximo de tickets. Añade hasta cinco preguntas si necesitas información inicial.\n4. Guarda y prueba la apertura con un usuario normal. Comprueba que otros usuarios no puedan leer el ticket.",
    "position": 40,
    "published": true,
    "images": [
      {
        "src": "/docs/tickets.svg",
        "alt": "Flujo de tickets",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "bienvenidas",
    "category": "Comunidad",
    "title": "Bienvenidas y autoroles",
    "body": "1. Selecciona Bienvenidas en Esenciales.\n2. Configura los mensajes y destinos de entrada y salida que quieras activar.\n3. Si activas autoroles, selecciona roles situados por debajo del bot.\n4. Comprueba el resultado con una entrada real de prueba.",
    "position": 50,
    "published": true,
    "images": [
      {
        "src": "/docs/bienvenidas.svg",
        "alt": "Bienvenida",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "integraciones",
    "category": "Integraciones",
    "title": "WooCommerce y API",
    "body": "1. Abre Integraciones y configura la fuente de ecommerce o API.\n2. Copia los datos de conexión del panel únicamente en la plataforma autorizada.\n3. Envía un evento de prueba y revisa Historial de eventos.\n4. Comprueba los destinos y errores antes de habilitar tráfico real. No publiques los secretos de webhook.",
    "position": 60,
    "published": true,
    "images": [
      {
        "src": "/docs/integraciones.svg",
        "alt": "Integración externa",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "diagnostico",
    "category": "Sistema",
    "title": "Diagnóstico y registros",
    "body": "1. Consulta el estado observado y la última señal de actividad del bot.\n2. Si el token no es válido, corrige las credenciales en Ajustes del bot.\n3. Comprueba los permisos, el servidor y los intents según el módulo afectado.\n4. Revisa Logs y Rendimiento. Al contactar con soporte incluye el error y la hora, nunca el token.",
    "position": 70,
    "published": true,
    "images": [
      {
        "src": "/docs/diagnostico.svg",
        "alt": "Diagnóstico",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "absences",
    "category": "Comunidad",
    "title": "Sistema de ausencias",
    "body": "1. Abre Personal → Ausencias.\n2. Revisa la configuración del rol temporal y la duración de las ausencias.\n3. Guarda y comprueba con un miembro de prueba que el rol se asigna y retira cuando corresponde.",
    "position": 80,
    "published": true,
    "images": [
      {
        "src": "/docs/absences.svg",
        "alt": "Ausencias",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "recruitment",
    "category": "Comunidad",
    "title": "Formularios y contrataciones",
    "body": "1. Abre Personal → Contrataciones y prepara el formulario.\n2. Configura las preguntas y el destino de revisión que ofrece el panel.\n3. Publica el formulario y prueba una candidatura. Revisa el resultado desde el área de gestión.",
    "position": 90,
    "published": true,
    "images": [
      {
        "src": "/docs/recruitment.svg",
        "alt": "Contrataciones",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "staff",
    "category": "Comunidad",
    "title": "Gestión de staff",
    "body": "1. Abre Personal → Staff con tu bot seleccionado.\n2. Configura los turnos, tareas y avisos disponibles para tu equipo.\n3. Comprueba que los miembros autorizados reciben los avisos y que los registros corresponden al servidor correcto.",
    "position": 100,
    "published": true,
    "images": [
      {
        "src": "/docs/staff.svg",
        "alt": "Gestión de staff",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "employees",
    "category": "Comunidad",
    "title": "Gestión de empleados",
    "body": "1. Abre Personal → Empleados.\n2. Revisa el directorio, puestos y acciones de alta o baja disponibles.\n3. Comprueba los roles y registra las actividades del equipo sin introducir información sensible innecesaria.",
    "position": 110,
    "published": true,
    "images": [
      {
        "src": "/docs/employees.svg",
        "alt": "Empleados",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "analytics",
    "category": "Comunidad",
    "title": "Estadísticas",
    "body": "1. Abre Comunidad → Estadísticas.\n2. Consulta las métricas de actividad diaria disponibles y el intervalo mostrado.\n3. Si faltan datos, verifica que el bot está conectado y que la recopilación está habilitada en Rendimiento.",
    "position": 120,
    "published": true,
    "images": [
      {
        "src": "/docs/analytics.svg",
        "alt": "Estadísticas",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "invites",
    "category": "Comunidad",
    "title": "Invitaciones",
    "body": "1. Abre Comunidad → Invitaciones.\n2. Consulta el historial y clasificación de invitadores.\n3. Comprueba los permisos del bot para consultar invitaciones. Las entradas sin invitación identificable pueden no atribuirse.",
    "position": 130,
    "published": true,
    "images": [
      {
        "src": "/docs/invites.svg",
        "alt": "Invitaciones",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "giveaways",
    "category": "Comunidad",
    "title": "Sorteos",
    "body": "1. Abre Comunidad → Sorteos y configura los datos del sorteo.\n2. Define premios, posiciones, stock y entrega privada cuando corresponda.\n3. Comprueba las condiciones de participación y prueba la publicación antes de abrir un sorteo real.",
    "position": 140,
    "published": true,
    "images": [
      {
        "src": "/docs/giveaways.svg",
        "alt": "Sorteos",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "polls",
    "category": "Comunidad",
    "title": "Encuestas y sugerencias",
    "body": "1. Abre Comunidad → Encuestas y sugerencias.\n2. Prepara la pregunta y las opciones de respuesta disponibles.\n3. Publica y prueba con una cuenta normal. Revisa los resultados antes de cerrar la votación.",
    "position": 150,
    "published": true,
    "images": [
      {
        "src": "/docs/polls.svg",
        "alt": "Encuestas",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "voice",
    "category": "Comunidad",
    "title": "Canales de voz",
    "body": "1. Abre Comunidad → Salas temporales (Canales de voz).\n2. Selecciona el canal de entrada y la categoría donde se crearán las salas.\n3. Configura el nombre, límite de usuarios y privacidad. Activa y guarda.\n4. Entra en el canal de entrada para comprobar la creación de la sala. El bot necesita gestionar canales y mover miembros cuando corresponda.",
    "position": 160,
    "published": true,
    "images": [
      {
        "src": "/docs/voice.svg",
        "alt": "Salas temporales",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "studio",
    "category": "Automatización",
    "title": "Studio de mensajes",
    "body": "1. Abre Esenciales → Studio de mensajes.\n2. Prepara el título, descripción y apariencia del mensaje o embed.\n3. Revisa la vista previa y el canal de destino antes de publicar. Comprueba permisos de envío e inserción de enlaces.",
    "position": 170,
    "published": true,
    "images": [
      {
        "src": "/docs/studio.svg",
        "alt": "Studio de mensajes",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "automations",
    "category": "Automatización",
    "title": "Automatizaciones",
    "body": "1. Abre Automatización → Automatizaciones.\n2. Define el evento que inicia el flujo, las condiciones y acciones disponibles.\n3. Comprueba los destinos y permisos. Prueba con un evento controlado antes de habilitar el flujo.",
    "position": 180,
    "published": true,
    "images": [
      {
        "src": "/docs/automations.svg",
        "alt": "Automatizaciones",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "scheduled-messages",
    "category": "Automatización",
    "title": "Mensajes programados",
    "body": "1. Abre Automatización → Mensajes programados.\n2. Configura el canal de destino, contenido y horario o repetición disponible.\n3. Comprueba la zona horaria del horario y guarda. Verifica la primera entrega y los permisos del canal.",
    "position": 190,
    "published": true,
    "images": [
      {
        "src": "/docs/scheduled-messages.svg",
        "alt": "Mensajes programados",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "events",
    "category": "Automatización",
    "title": "Eventos y recordatorios",
    "body": "1. Abre Automatización → Eventos y crea un evento con título, descripción, fecha y canal.\n2. Configura recordatorios y botones: asistir, quizá, no asistir, retirar respuesta o información.\n3. Personaliza texto, color, activación y respuesta privada de cada botón.\n4. Guarda, comprueba el mensaje publicado y revisa las respuestas de asistencia en el dashboard.",
    "position": 200,
    "published": true,
    "images": [
      {
        "src": "/docs/events.svg",
        "alt": "Evento de comunidad",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "appointments",
    "category": "Automatización",
    "title": "Reservas y citas",
    "position": 210,
    "published": true,
    "body": "Cada cita admite una reserva individual por horario. No es un calendario de disponibilidad recurrente.\n1. Abre Automatización → Citas y crea un horario con fecha, título y canal de publicación.\n2. Configura los botones Reservar, Cancelar e Información y sus respuestas privadas.\n3. Guarda y prueba la reserva con dos usuarios: el segundo debe recibir un aviso si la cita ya está ocupada.\n4. Consulta las reservas desde el panel. El usuario puede cancelar su propia reserva antes de comenzar la cita.",
    "images": [
      {
        "src": "/docs/appointments.svg",
        "alt": "Sistema de citas",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "translation",
    "category": "Automatización",
    "title": "Traducción automática",
    "position": 220,
    "published": true,
    "body": "La traducción utiliza DeepL y requiere que Axyon configure el proveedor, además de Message Content Intent en el bot.\n1. Abre Traducción y añade una ruta con canal de origen, canal de destino e idioma.\n2. Informa a los miembros de que el texto se envía al proveedor y confirma el aviso de privacidad.\n3. Activa y guarda. Escribe un mensaje de prueba en el canal de origen.\n4. Revisa el último resultado. No se traducen mensajes privados, archivos ni mensajes de bots. Los canales deben ser públicos y del mismo servidor; se aplican límites de uso.",
    "images": [
      {
        "src": "/docs/translation.svg",
        "alt": "Traducción automática",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "counters",
    "category": "Comunidad",
    "title": "Contadores dinámicos de voz",
    "position": 230,
    "published": true,
    "body": "Los contadores muestran información en el nombre de canales de voz, no en mensajes.\n1. Abre Comunidad → Contadores de voz. Añade un contador y selecciona un canal existente o crea uno nuevo.\n2. Selecciona la categoría. Puedes mover el canal sin cambiar su ID ni la configuración del contador.\n3. Escribe una plantilla, por ejemplo Miembros: {members}, En voz: {invoice}, Hora: {time}, o Staff: {rolemembers}. Selecciona el rol o la zona horaria solo si la plantilla lo requiere.\n4. Activa, guarda y consulta la sincronización. El bot detecta eventos y revisa los contadores periódicamente, pero Discord limita los cambios de nombre; un reloj por minuto no está garantizado.\n5. Si aparece N/D en miembros por rol o bots, comprueba Server Members Intent y la disponibilidad de la caché. El bot necesita Gestionar canales.",
    "images": [
      {
        "src": "/docs/counters.svg",
        "alt": "Contadores de voz",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  },
  {
    "id": "backups",
    "category": "Sistema",
    "title": "Copias de seguridad y restauración",
    "position": 240,
    "published": true,
    "body": "Las copias de Axyon guardan estructura de canales, categorías, roles y, opcionalmente, asignaciones de miembros. No guardan mensajes ni credenciales.\n1. Abre Sistema → Backups y restauración. Crea una copia manual o configura la frecuencia automática.\n2. Selecciona un rol autorizado para comandos /backup. Sin rol configurado, los comandos no se permiten.\n3. Usa /backup create para elegir contenido, /backup list para consultar IDs, /backup info para detalles y /backup export para descargar el JSON firmado. También puedes exportar desde la web.\n4. Importa un JSON firmado con /backup import o desde el dashboard. Debe corresponder a tu cuenta y servidor.\n5. Previsualiza antes de restaurar. Recupera categorías antes de sus canales, recrea roles y revisa permisos. Las operaciones selectivas admiten hasta cinco elementos o asignaciones; los permisos privilegiados requieren revisión manual.\n6. Si finaliza la suscripción, el sistema intenta enviar las copias al Discord vinculado del titular antes de eliminarlas. Si no puede entregarlas, se conservan. Guarda el JSON privado para una futura reactivación.",
    "images": [
      {
        "src": "/docs/backups.svg",
        "alt": "Backup & Restore",
        "caption": "Guía visual de referencia · esquema ilustrativo"
      }
    ]
  }
];
