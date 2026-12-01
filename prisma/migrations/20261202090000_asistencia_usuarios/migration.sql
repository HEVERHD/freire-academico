
-- CreateEnum
CREATE TYPE "EstadoAsistencia" AS ENUM ('PRESENTE', 'TARDE', 'AUSENTE', 'EXCUSA');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "debeCambiarClave" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "asistencia" (
    "estudianteId" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "estado" "EstadoAsistencia" NOT NULL,
    "detalle" TEXT,
    "registradoPor" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asistencia_pkey" PRIMARY KEY ("estudianteId","fecha")
);

-- CreateIndex
CREATE INDEX "asistencia_fecha_idx" ON "asistencia"("fecha");

-- AddForeignKey
ALTER TABLE "asistencia" ADD CONSTRAINT "asistencia_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;


/* ================= RLS de asistencia ================= */
-- Leer: cualquier usuario activo, pero solo de los estudiantes que ya puede ver
-- (directivo: todos; docente: sus cursos; acudiente: sus hijos; estudiante: él mismo).
-- Escribir: directivo o docente, sobre estudiantes visibles, y nunca en fechas futuras.
ALTER TABLE "asistencia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asistencia" FORCE  ROW LEVEL SECURITY;

CREATE POLICY asistencia_leer ON "asistencia" FOR SELECT USING (
  app_rol() IS NOT NULL AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
);
CREATE POLICY asistencia_crear ON "asistencia" FOR INSERT WITH CHECK (
  app_rol() IN ('DIRECTIVO', 'DOCENTE') AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e) AND "fecha" <= CURRENT_DATE + 1
);
CREATE POLICY asistencia_editar ON "asistencia" FOR UPDATE
  USING (app_rol() IN ('DIRECTIVO', 'DOCENTE') AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
  WITH CHECK (app_rol() IN ('DIRECTIVO', 'DOCENTE') AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e) AND "fecha" <= CURRENT_DATE + 1);
CREATE POLICY asistencia_borrar ON "asistencia" FOR DELETE USING (
  app_rol() IN ('DIRECTIVO', 'DOCENTE') AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "asistencia" TO freire_app;
  END IF;
END $$;
