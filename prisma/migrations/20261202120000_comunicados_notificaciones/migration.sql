
-- CreateEnum
CREATE TYPE "AlcanceComunicado" AS ENUM ('COLEGIO', 'CURSO');

-- CreateEnum
CREATE TYPE "TipoNotificacion" AS ENUM ('ASISTENCIA', 'NOTA', 'OBSERVACION', 'COMUNICADO', 'BOLETIN');

-- CreateTable
CREATE TABLE "comunicado" (
    "id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "alcance" "AlcanceComunicado" NOT NULL,
    "cursoId" UUID,
    "autorId" TEXT NOT NULL,
    "requiereConfirmacion" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comunicado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comunicado_lectura" (
    "comunicadoId" UUID NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "leidoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comunicado_lectura_pkey" PRIMARY KEY ("comunicadoId","usuarioId")
);

-- CreateTable
CREATE TABLE "notificacion" (
    "id" UUID NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" "TipoNotificacion" NOT NULL,
    "titulo" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "enlace" TEXT,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comunicado_cursoId_idx" ON "comunicado"("cursoId");

-- CreateIndex
CREATE INDEX "comunicado_createdAt_idx" ON "comunicado"("createdAt");

-- CreateIndex
CREATE INDEX "notificacion_usuarioId_leida_createdAt_idx" ON "notificacion"("usuarioId", "leida", "createdAt");

-- AddForeignKey
ALTER TABLE "comunicado" ADD CONSTRAINT "comunicado_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "curso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comunicado" ADD CONSTRAINT "comunicado_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comunicado_lectura" ADD CONSTRAINT "comunicado_lectura_comunicadoId_fkey" FOREIGN KEY ("comunicadoId") REFERENCES "comunicado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comunicado_lectura" ADD CONSTRAINT "comunicado_lectura_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


/* ================= RLS: comunicados, lecturas y notificaciones ================= */

-- El docente puede ver quiénes son los acudientes de los estudiantes de SUS cursos
-- (necesario para avisarles y para contar cuántas familias leyeron un comunicado).
DROP POLICY acudiente_estudiante_leer ON "acudiente_estudiante";
CREATE POLICY acudiente_estudiante_leer ON "acudiente_estudiante" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'ACUDIENTE' AND "acudienteId" = app_usuario())
  OR (app_rol() = 'DOCENTE' AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
);

ALTER TABLE "comunicado"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "comunicado"         FORCE  ROW LEVEL SECURITY;
ALTER TABLE "comunicado_lectura" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "comunicado_lectura" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "notificacion"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notificacion"       FORCE  ROW LEVEL SECURITY;

-- Ver: los del colegio, los de cursos donde el usuario tiene estudiantes visibles (hijos, propios o de sus clases),
-- y los propios. El directivo, todos.
CREATE POLICY comunicado_leer ON "comunicado" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR "autorId" = app_usuario()
  OR (app_rol() IS NOT NULL AND "alcance" = 'COLEGIO')
  OR (app_rol() IS NOT NULL AND "cursoId" IN (SELECT e."cursoId" FROM "estudiante" e WHERE e."cursoId" IS NOT NULL))
);
-- Publicar: siempre a nombre propio. Directivo: colegio o cualquier curso. Docente: solo a cursos donde dicta.
CREATE POLICY comunicado_crear ON "comunicado" FOR INSERT WITH CHECK (
  "autorId" = app_usuario()
  AND (
    app_rol() = 'DIRECTIVO'
    OR (app_rol() = 'DOCENTE' AND "alcance" = 'CURSO'
        AND "cursoId" IN (SELECT dc."cursoId" FROM "docente_curso" dc WHERE dc."docenteId" = app_usuario()))
  )
);
CREATE POLICY comunicado_borrar ON "comunicado" FOR DELETE USING (app_rol() = 'DIRECTIVO' OR "autorId" = app_usuario());

-- Lecturas: cada quien registra la suya, solo de comunicados que puede ver.
-- Las ven el propio lector, el autor del comunicado y el directivo.
CREATE POLICY lectura_leer ON "comunicado_lectura" FOR SELECT USING (
  "usuarioId" = app_usuario()
  OR app_rol() = 'DIRECTIVO'
  OR "comunicadoId" IN (SELECT c."id" FROM "comunicado" c WHERE c."autorId" = app_usuario())
);
CREATE POLICY lectura_crear ON "comunicado_lectura" FOR INSERT WITH CHECK (
  "usuarioId" = app_usuario() AND app_rol() IS NOT NULL AND "comunicadoId" IN (SELECT c."id" FROM "comunicado" c)
);

-- Notificaciones: cada quien ve y marca SOLO las suyas. Las crean directivos y docentes al registrar novedades.
CREATE POLICY notificacion_leer ON "notificacion" FOR SELECT USING ("usuarioId" = app_usuario() AND app_rol() IS NOT NULL);
CREATE POLICY notificacion_marcar ON "notificacion" FOR UPDATE
  USING ("usuarioId" = app_usuario() AND app_rol() IS NOT NULL)
  WITH CHECK ("usuarioId" = app_usuario());
CREATE POLICY notificacion_crear ON "notificacion" FOR INSERT WITH CHECK (
  app_rol() IN ('DIRECTIVO', 'DOCENTE') AND ("enlace" IS NULL OR "enlace" LIKE '/%' AND "enlace" NOT LIKE '//%')
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT SELECT, INSERT, DELETE ON "comunicado" TO freire_app;
    GRANT SELECT, INSERT ON "comunicado_lectura" TO freire_app;
    GRANT SELECT, INSERT, UPDATE ON "notificacion" TO freire_app;
  END IF;
END $$;
