-- Tipo de notificación para tareas de recuperación (va sola: un valor nuevo de enum no se puede usar
-- en la misma transacción que lo crea, y la migración siguiente lo usa en una política).
ALTER TYPE "TipoNotificacion" ADD VALUE IF NOT EXISTS 'TAREA';
