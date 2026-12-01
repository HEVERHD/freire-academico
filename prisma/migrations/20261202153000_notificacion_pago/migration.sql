-- Tipo de notificación para pagos (recibos y recordatorios)
ALTER TYPE "TipoNotificacion" ADD VALUE IF NOT EXISTS 'PAGO';
