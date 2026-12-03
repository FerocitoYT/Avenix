export type DocArticle = {id:string;category:string;title:string;body:string;position:number;published:boolean};
export const defaultDocs:DocArticle[] = [
  {
    "id": "inicio",
    "category": "Primeros pasos",
    "title": "Configurar tu bot",
    "body": "Contrata una suscripción activa y entra en Axyon Control. Abre Bots y selecciona tu instancia.\nEn Configuración general introduce el ID de aplicación y el ID del servidor de Discord. Puedes obtener los IDs de servidor y canal activando el modo desarrollador de Discord.\nIntroduce el token de tu aplicación de Discord. Si utilizas verificación OAuth, configura también el Client Secret. Guarda y espera a que la infraestructura confirme la conexión. Comprueba el estado en Diagnóstico.\nNo compartas el token ni el Client Secret. Los campos vacíos conservan las credenciales ya guardadas.",
    "position": 0,
    "published": true
  },
  {
    "id": "presencia",
    "category": "Primeros pasos",
    "title": "Actividad y presencia",
    "body": "En Configuración general selecciona el servicio activo. En Actividad y estado de Discord elige Jugando, Viendo, Escuchando o Compitiendo, escribe el texto y selecciona la disponibilidad. Guarda la actividad. El panel indica que se sincroniza sin reiniciar.",
    "position": 10,
    "published": true
  },
  {
    "id": "seguridad",
    "category": "Seguridad",
    "title": "Moderación y anti-raid",
    "body": "Abre Seguridad y moderación desde tu instancia. Activa Anti-Spam y configura el número de mensajes, la ventana temporal y las repeticiones. Selecciona la acción y, si corresponde, la duración del timeout.\nConfigura filtros de enlaces, palabras y menciones masivas. En Anti-Raid ajusta las entradas máximas, ventana y edad mínima de cuenta. Define excepciones de roles y canales cuando proceda.\nPrueba primero el modo simulación sin sanciones y revisa los expedientes. Comprueba los permisos y la jerarquía de roles del bot antes de activar sanciones.",
    "position": 20,
    "published": true
  },
  {
    "id": "verificacion",
    "category": "Seguridad",
    "title": "Verificación de miembros",
    "body": "Selecciona Emoji, Captcha u OAuth en Verificación. Emoji utiliza reacciones; Captcha exige un reto web; OAuth utiliza autorización de Discord.\nConfigura el canal, rol verificado y descripción del embed. Para OAuth revisa las credenciales y la URL de redirección indicada por el panel en el portal de desarrolladores de Discord. Activa y guarda el módulo. Prueba con una cuenta sin privilegios antes de abrirlo al público.",
    "position": 30,
    "published": true
  },
  {
    "id": "tickets",
    "category": "Comunidad",
    "title": "Configurar tickets",
    "body": "Abre Tickets y selecciona el servidor. Crea un panel indicando el ID del canal, título, descripción, color y apertura mediante botones o menú desplegable.\nCrea una categoría asociada al panel. Indica la categoría de Discord donde se crearán los canales, IDs de roles de soporte, máximo de tickets por usuario, prioridad y mensaje de bienvenida. Puedes añadir hasta cinco preguntas de apertura.\nGuarda la configuración y comprueba la apertura y visibilidad del canal con un usuario de prueba. Verifica los permisos de los roles de soporte.",
    "position": 40,
    "published": true
  },
  {
    "id": "bienvenidas",
    "category": "Comunidad",
    "title": "Bienvenidas y autoroles",
    "body": "Abre Bienvenidas y autoroles. Revisa las opciones de mensajes de entrada, salida, mensajes privados y asignación automática de roles. Selecciona los destinos y roles disponibles, guarda y prueba la entrada de un miembro. El rol del bot debe estar por encima de los roles que deba asignar.",
    "position": 50,
    "published": true
  },
  {
    "id": "integraciones",
    "category": "Integraciones",
    "title": "WooCommerce y API",
    "body": "Abre Ecommerce e integraciones en tu bot. Configura la tienda o API externa y sigue las instrucciones de conexión del panel. Conserva los secretos y URL de webhook en privado.\nConsulta Historial de eventos para revisar entregas a Discord, errores y reintentos. La integración inicial de ecommerce utiliza una cola persistente y webhooks de Discord; no presupongas que todas las acciones sobre roles están disponibles.",
    "position": 60,
    "published": true
  },
  {
    "id": "diagnostico",
    "category": "Sistema",
    "title": "Diagnóstico y registros",
    "body": "Abre Diagnóstico para revisar heartbeat, intents, credenciales y estado observado por la infraestructura. En Sistema de logs configura los canales de registro según los eventos disponibles. En Rendimiento consulta los perfiles y estadísticas disponibles.\nSi el bot no conecta, comprueba la vigencia de la suscripción, IDs, credenciales e intents de Discord. No envíes secretos al soporte.",
    "position": 70,
    "published": true
  },
  {
    "id": "absences",
    "category": "Comunidad",
    "title": "Sistema de ausencias",
    "body": "Gestiona roles temporales, duración y ausencias desde el módulo Ausencias.",
    "position": 80,
    "published": true
  },
  {
    "id": "recruitment",
    "category": "Comunidad",
    "title": "Formularios y contrataciones",
    "body": "Utiliza Contrataciones para editar formularios y revisar candidaturas.",
    "position": 90,
    "published": true
  },
  {
    "id": "staff",
    "category": "Comunidad",
    "title": "Gestión de staff",
    "body": "Consulta el módulo Staff para gestionar turnos, tareas y avisos.",
    "position": 100,
    "published": true
  },
  {
    "id": "employees",
    "category": "Comunidad",
    "title": "Gestión de empleados",
    "body": "Consulta Empleados para gestionar el directorio, puestos, altas, bajas y actividades.",
    "position": 110,
    "published": true
  },
  {
    "id": "analytics",
    "category": "Comunidad",
    "title": "Estadísticas",
    "body": "Consulta las métricas y actividad diaria disponibles en Estadísticas.",
    "position": 120,
    "published": true
  },
  {
    "id": "invites",
    "category": "Comunidad",
    "title": "Invitaciones",
    "body": "Consulta el historial y clasificación de invitadores en Invitaciones.",
    "position": 130,
    "published": true
  },
  {
    "id": "giveaways",
    "category": "Comunidad",
    "title": "Sorteos",
    "body": "Abre Sorteos para configurar premios por posición, stock y entrega privada.",
    "position": 140,
    "published": true
  },
  {
    "id": "polls",
    "category": "Comunidad",
    "title": "Encuestas y sugerencias",
    "body": "Utiliza Encuestas y sugerencias para gestionar votaciones y propuestas.",
    "position": 150,
    "published": true
  },
  {
    "id": "voice",
    "category": "Comunidad",
    "title": "Canales de voz",
    "body": "Revisa las opciones de salas de voz temporales y personalizadas.",
    "position": 160,
    "published": true
  },
  {
    "id": "studio",
    "category": "Automatización",
    "title": "Studio de mensajes",
    "body": "Utiliza Studio para preparar embeds y mensajes visuales para Discord.",
    "position": 170,
    "published": true
  },
  {
    "id": "automations",
    "category": "Automatización",
    "title": "Automatizaciones",
    "body": "Consulta las opciones de flujos, condiciones y acciones del servidor y servicios externos.",
    "position": 180,
    "published": true
  },
  {
    "id": "scheduled-messages",
    "category": "Automatización",
    "title": "Mensajes programados",
    "body": "Consulta Programación para configurar mensajes automáticos y recurrentes.",
    "position": 190,
    "published": true
  },
  {
    "id": "events",
    "category": "Automatización",
    "title": "Eventos y recordatorios",
    "body": "Consulta Eventos para gestionar agenda, recordatorios y confirmaciones de asistencia.",
    "position": 200,
    "published": true
  }
];
