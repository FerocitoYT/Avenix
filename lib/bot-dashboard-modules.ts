export type BotDashboardModule = {
  key: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
  group: "GENERAL" | "DISCORD" | "AUTOMATION" | "INTEGRATIONS" | "SYSTEM";
  order: number;
  href: (botId: string, guildId?: string | null) => string;
  requiresGuild?: boolean;
};

export const BOT_DASHBOARD_MODULES: BotDashboardModule[] = [
 {key:"economy",label:"Economía y tienda virtual",shortLabel:"Economía",description:"Catálogo de artículos y saldos agregados de la comunidad.",icon:"shopping-bag",group:"DISCORD",order:45,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=economy`},
  {key:"reviews",label:"Sistema de reseñas",shortLabel:"Reseñas",description:"Panel de valoraciones con estrellas y renovación automática.",icon:"star",group:"DISCORD",order:44,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=reviews`},
  {key:"backups",label:"Copias de seguridad y restauración",shortLabel:"Backups",description:"Copias de estructura y recuperación OAuth de miembros.",icon:"history",group:"SYSTEM",order:94,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=backups`},
  {
    key: "overview", label: "Resumen del bot", shortLabel: "Resumen",
    description: "Estado, suscripción, conexión, servidor asignado y accesos rápidos.",
    icon: "layout-dashboard", group: "GENERAL", order: 10,
    href: botId => `/dashboard/bot/${botId}`,
  },
  {
    key: "credentials", label: "Configuración general", shortLabel: "Configuración",
    description: "Token, Application ID, servidor, presencia y datos básicos de la instancia.",
    icon: "settings", group: "GENERAL", order: 20,
    href: botId => `/dashboard/bots/configuracion?botId=${encodeURIComponent(botId)}`,
  },
  {
    key: "security", label: "Seguridad y moderación", shortLabel: "Seguridad",
    description: "Antispam, antiraid, simulación y registros de moderación.",
    icon: "shield", group: "DISCORD", order: 30, requiresGuild: true,
    href: botId => `/dashboard/bot/${botId}?section=security`,
  },
  { key:"absences",label:"Sistema de ausencias",shortLabel:"Ausencias",description:"Roles temporales, duración y gestión de ausencias.",icon:"user-check",group:"DISCORD",order:35,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=absences` },
  { key:"recruitment",label:"Formularios y contrataciones",shortLabel:"Contrataciones",description:"Editor de formularios y revisión de candidaturas.",icon:"user-check",group:"DISCORD",order:36,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=recruitment` },
  {key:"staff",label:"Gestión de Staff",shortLabel:"Staff",description:"Turnos, tareas y avisos del personal.",icon:"user-check",group:"DISCORD",order:37,requiresGuild:true,href:(botId,guildId)=>"/dashboard/bots/staff?botId="+encodeURIComponent(botId)+"&guildId="+encodeURIComponent(guildId||"")},
  { key:"employees",label:"Gestión de empleados",shortLabel:"Empleados",description:"Directorio, puestos, altas, bajas y actividades.",icon:"user-check",group:"DISCORD",order:37,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=employees` },
  { key:"analytics",label:"Estadísticas del servidor",shortLabel:"Estadísticas",description:"Actividad diaria y métricas del servidor.",icon:"activity",group:"DISCORD",order:38,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=analytics` },
  { key:"scheduled-messages",label:"Mensajes programados",shortLabel:"Programación",description:"Mensajes automáticos y recurrentes.",icon:"history",group:"AUTOMATION",order:75,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=scheduled-messages` },
  { key:"invites",label:"Seguimiento de invitaciones",shortLabel:"Invitaciones",description:"Historial y clasificación de invitadores.",icon:"user-check",group:"DISCORD",order:39,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=invites` },
  {key:"appointments",label:"Sistema de citas",shortLabel:"Citas",description:"Horarios individuales, reservas y cancelaciones desde Discord.",icon:"history",group:"AUTOMATION",order:77,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=appointments`},
  {key:"translation",label:"Traducción automática",shortLabel:"Traducción",description:"Traduce mensajes entre canales e idiomas autorizados.",icon:"workflow",group:"AUTOMATION",order:78,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=translation`},
  { key:"events",label:"Eventos y recordatorios",shortLabel:"Eventos",description:"Agenda, recordatorios y confirmaciones de asistencia.",icon:"history",group:"AUTOMATION",order:76,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=events` },
  {key:"giveaways",label:"Sorteos profesionales",shortLabel:"Sorteos",description:"Sorteos configurables, premios por posición, stock y entrega privada.",icon:"gift",group:"DISCORD",order:42,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=giveaways`},
  { key:"polls",label:"Encuestas y sugerencias",shortLabel:"Encuestas y sugerencias",description:"Votaciones y propuestas de la comunidad.",icon:"workflow",group:"DISCORD",order:40,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=polls` },
  {key:"counters",label:"Contadores dinámicos de voz",shortLabel:"Contadores de voz",description:"Estadísticas, relojes y canales informativos de Discord.",icon:"activity",group:"DISCORD",order:43,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=counters`},
  { key:"voice",label:"Canales de voz temporales",shortLabel:"Canales de voz",description:"Salas de voz automáticas y personalizadas.",icon:"settings",group:"DISCORD",order:41,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=voice` },
  {
    key: "tickets", label: "Tickets", shortLabel: "Tickets",
    description: "Paneles, categorías, formularios, roles de soporte y mensajes.",
    icon: "ticket", group: "DISCORD", order: 40, requiresGuild: true,
    href: (botId, guildId) => `/dashboard/bots/tickets?botId=${encodeURIComponent(botId)}${guildId ? `&guildId=${encodeURIComponent(guildId)}` : ""}`,
  },
  {
    key: "welcome", label: "Bienvenidas y autoroles", shortLabel: "Bienvenidas",
    description: "Mensajes de entrada y salida, mensajes privados y asignación automática de roles.",
    icon: "user-check", group: "DISCORD", order: 50, requiresGuild: true,
    href: (botId, guildId) => `/dashboard/bots/editor?botId=${encodeURIComponent(botId)}&section=welcome${guildId ? `&guildId=${encodeURIComponent(guildId)}` : ""}`,
  },
  {
    key: "verification", label: "Verificación", shortLabel: "Verificación",
    description: "Verificación mediante reacción o cuenta, rol automático y acceso opcional a un servidor destino.",
    icon: "shield", group: "DISCORD", order: 55, requiresGuild: true,
    href: botId => `/dashboard/bot/${botId}?section=verification`,
  },
  {
    key: "studio", label: "Studio de mensajes", shortLabel: "Studio",
    description: "Embeds y mensajes visuales preparados para Discord.",
    icon: "palette", group: "DISCORD", order: 60, requiresGuild: true,
    href: botId => `/dashboard/bot/${botId}?section=studio`,
  },
  {
    key: "automations", label: "Automatizaciones", shortLabel: "Automatizaciones",
    description: "Flujos, condiciones y acciones automáticas del servidor y servicios externos.",
    icon: "workflow", group: "AUTOMATION", order: 70, requiresGuild: true,
    href: (botId, guildId) => `/dashboard/bot/${botId}?section=automations${guildId ? `&guildId=${encodeURIComponent(guildId)}` : ""}`,
  },
  {
    key: "integrations", label: "Ecommerce e integraciones", shortLabel: "Integraciones",
    description: "WooCommerce, APIs externas, webhooks, eventos y próximas integraciones.",
    icon: "shopping-bag", group: "INTEGRATIONS", order: 80,
    href: botId => `/dashboard/bots/integraciones?botId=${encodeURIComponent(botId)}`,
  },
  {
    key: "deliveries", label: "Historial de eventos", shortLabel: "Entregas",
    description: "Notificaciones recibidas, entregas a Discord, errores y reintentos.",
    icon: "history", group: "INTEGRATIONS", order: 90,
    href: botId => `/dashboard/bots/integraciones/historial?botId=${encodeURIComponent(botId)}`,
  },
  {
    key: "logs", label: "Sistema de logs", shortLabel: "Logs",
    description: "Canales separados para registros generales, moderación, tickets, pagos y eventos internos del bot.",
    icon: "history", group: "SYSTEM", order: 95, requiresGuild: true,
    href: botId => `/dashboard/bot/${botId}?section=logs`,
  },
  {key:"performance",label:"Rendimiento del bot",shortLabel:"Rendimiento",description:"Perfiles de ejecución y recopilación de estadísticas.",icon:"activity",group:"SYSTEM",order:96,requiresGuild:true,href:botId=>`/dashboard/bot/${botId}?section=performance`},
  {
    key: "diagnostics", label: "Diagnóstico", shortLabel: "Diagnóstico",
    description: "Heartbeat, intents, credenciales y estado observado por la infraestructura.",
    icon: "activity", group: "SYSTEM", order: 100, requiresGuild: true,
    href: (botId, guildId) => `/dashboard/bots/diagnostico?botId=${encodeURIComponent(botId)}${guildId ? `&guildId=${encodeURIComponent(guildId)}` : ""}`,
  },
];

export const orderedBotDashboardModules = () =>
  [...BOT_DASHBOARD_MODULES].sort((a, b) => a.order - b.order);

// UI filtering is not an authorization boundary; the APIs independently enforce grants.
export function dashboardModulesForPlan(plan?:string|null){
 const modules=orderedBotDashboardModules();
 if(plan==="BETA")return modules.filter(m=>["overview","tickets","welcome","polls","reviews","giveaways","verification"].includes(m.key));
 if(plan==="PREMIUM")return modules.filter(m=>!["credentials","diagnostics","performance"].includes(m.key));
 return modules;
}

const EN_MODULES:Record<string,[string,string,string]>={"overview":["Overview","Dashboard","Status, subscription, connection and assigned server."],"credentials":["General settings","Settings","Token, application ID, server, presence and instance details."],"security":["Security & moderation","Security","Spam protection, raid protection, simulation and moderation logs."],"absences":["Absence management","Absences","Temporary roles, duration and absence management."],"recruitment":["Recruitment forms","Recruitment","Form editor and application review."],"staff":["Staff management","Staff","Staff shifts, tasks and notices."],"employees":["Employee management","Employees","Directory, positions, onboarding and activity."],"analytics":["Server analytics","Analytics","Daily activity and server metrics."],"scheduled-messages":["Scheduled messages","Scheduled messages","Automated and recurring messages."],"invites":["Invite tracking","Invites","Invite history and leaderboards."],"appointments":["Appointment system","Appointments","Schedules, bookings and cancellations from Discord."],"translation":["Automatic translation","Translation","Translate messages between authorized channels and languages."],"events":["Events & reminders","Events","Calendar, reminders and RSVPs."],"giveaways":["Professional giveaways","Giveaways","Configurable giveaways, prizes, inventory and private delivery."],"polls":["Polls & suggestions","Polls & suggestions","Community votes and suggestions."],"counters":["Dynamic voice counters","Voice counters","Statistics, clocks and informational channels."],"voice":["Temporary voice channels","Voice channels","Automatic and custom voice rooms."],"tickets":["Tickets","Tickets","Panels, categories, forms, support roles and messages."],"welcome":["Welcome & auto roles","Welcome","Join and leave messages, DMs and automatic roles."],"verification":["Verification","Verification","Reaction or account verification and automatic roles."],"studio":["Message studio","Studio","Embeds and visual Discord messages."],"automations":["Automations","Automations","Workflows, conditions and automated actions."],"integrations":["Ecommerce & integrations","Integrations","WooCommerce, APIs, webhooks and events."],"deliveries":["Event history","Deliveries","Received events, Discord deliveries, errors and retries."],"logs":["Logging system","Logs","Separate channels for moderation, ticket, payment and bot logs."],"performance":["Bot performance","Performance","Runtime profiles and statistics."],"diagnostics":["Diagnostics","Diagnostics","Heartbeat, intents, credentials and observed runtime state."],"reviews":["Review system","Reviews","Star ratings and automatic panel renewal."],"backups":["Backups & restoration","Backups","Structure backups and OAuth member recovery."]};
export function localizedDashboardModule(module:BotDashboardModule,lang:"es"|"en"):BotDashboardModule{const v=lang==="en"?EN_MODULES[module.key]:undefined;return v?{...module,label:v[0],shortLabel:v[1],description:v[2]}:module;}
