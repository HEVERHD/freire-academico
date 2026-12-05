-- Tareas de recuperación con evidencia (fotos o PDF).
-- Flujo: el docente (o la dirección) asigna → la familia sube archivos y entrega →
-- el docente o la dirección aprueban o devuelven (la devolución abre un nuevo intento).
-- Los archivos viven en un almacenamiento privado; aquí solo queda la clave, nunca el contenido.

-- CreateEnum
CREATE TYPE "EstadoTarea" AS ENUM ('ASIGNADA', 'ENTREGADA', 'APROBADA', 'DEVUELTA');

-- CreateTable
CREATE TABLE "tarea" (
    "id" UUID NOT NULL,
    "estudianteId" UUID NOT NULL,
    "materiaId" UUID,
    "fechaFalta" DATE,
    "titulo" TEXT NOT NULL,
    "instrucciones" TEXT NOT NULL,
    "fechaLimite" DATE NOT NULL,
    "autorId" TEXT NOT NULL,
    "estado" "EstadoTarea" NOT NULL DEFAULT 'ASIGNADA',
    "intento" INTEGER NOT NULL DEFAULT 1,
    "comentarioEntrega" TEXT,
    "entregadaPor" TEXT,
    "entregadaEn" TIMESTAMP(3),
    "comentarioRevision" TEXT,
    "revisadaPor" TEXT,
    "revisadaEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tarea_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tarea_titulo_largo" CHECK (char_length("titulo") BETWEEN 1 AND 120),
    CONSTRAINT "tarea_instrucciones_largo" CHECK (char_length("instrucciones") BETWEEN 1 AND 2000),
    CONSTRAINT "tarea_intento_positivo" CHECK ("intento" >= 1)
);

-- CreateTable
CREATE TABLE "archivo_tarea" (
    "id" UUID NOT NULL,
    "tareaId" UUID NOT NULL,
    "intento" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "clave" TEXT NOT NULL,
    "subidoPor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivo_tarea_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "archivo_tarea_tipo" CHECK ("tipo" IN ('image/jpeg', 'image/png', 'application/pdf')),
    CONSTRAINT "archivo_tarea_tamano" CHECK ("tamano" BETWEEN 1 AND 10485760)
);

CREATE INDEX "tarea_estudianteId_estado_idx" ON "tarea"("estudianteId", "estado");
CREATE INDEX "tarea_autorId_estado_idx" ON "tarea"("autorId", "estado");
CREATE UNIQUE INDEX "archivo_tarea_clave_key" ON "archivo_tarea"("clave");
CREATE INDEX "archivo_tarea_tareaId_idx" ON "archivo_tarea"("tareaId");

ALTER TABLE "tarea" ADD CONSTRAINT "tarea_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tarea" ADD CONSTRAINT "tarea_materiaId_fkey" FOREIGN KEY ("materiaId") REFERENCES "materia"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tarea" ADD CONSTRAINT "tarea_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "archivo_tarea" ADD CONSTRAINT "archivo_tarea_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "tarea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "archivo_tarea" ADD CONSTRAINT "archivo_tarea_subidoPor_fkey" FOREIGN KEY ("subidoPor") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

/* ================= Reglas de transición (también para quien salte la app) ================= */
-- RLS decide QUÉ filas; este disparador decide QUÉ puede cambiar cada rol:
--   familia (acudiente/estudiante): solo entregar (ASIGNADA|DEVUELTA → ENTREGADA), con al menos un archivo del intento.
--   docente/directivo: editar el enunciado, aprobar (también lo entregado en físico) o devolver lo entregado.
CREATE FUNCTION tarea_proteger() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public, pg_temp
  AS $$
DECLARE
  r text := app_rol();
BEGIN
  IF NEW."id" <> OLD."id" OR NEW."estudianteId" <> OLD."estudianteId" OR NEW."autorId" <> OLD."autorId"
     OR NEW."createdAt" <> OLD."createdAt" THEN
    RAISE EXCEPTION 'tarea: campo inmutable' USING ERRCODE = '42501';
  END IF;

  IF r IN ('ACUDIENTE', 'ESTUDIANTE') THEN
    IF NOT (OLD."estado" IN ('ASIGNADA', 'DEVUELTA') AND NEW."estado" = 'ENTREGADA') THEN
      RAISE EXCEPTION 'tarea: la familia solo puede entregar' USING ERRCODE = '42501';
    END IF;
    IF NEW."entregadaPor" IS DISTINCT FROM app_usuario() OR NEW."entregadaEn" IS NULL THEN
      RAISE EXCEPTION 'tarea: entrega sin autor' USING ERRCODE = '42501';
    END IF;
    IF (NEW."materiaId", NEW."fechaFalta", NEW."titulo", NEW."instrucciones", NEW."fechaLimite", NEW."intento",
        NEW."comentarioRevision", NEW."revisadaPor", NEW."revisadaEn")
       IS DISTINCT FROM
       (OLD."materiaId", OLD."fechaFalta", OLD."titulo", OLD."instrucciones", OLD."fechaLimite", OLD."intento",
        OLD."comentarioRevision", OLD."revisadaPor", OLD."revisadaEn") THEN
      RAISE EXCEPTION 'tarea: la familia no edita el enunciado ni la revisión' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM "archivo_tarea" a WHERE a."tareaId" = NEW."id" AND a."intento" = NEW."intento") THEN
      RAISE EXCEPTION 'tarea: entrega sin archivos' USING ERRCODE = '23514';
    END IF;

  ELSIF r IN ('DIRECTIVO', 'DOCENTE') THEN
    IF (NEW."comentarioEntrega", NEW."entregadaPor", NEW."entregadaEn")
       IS DISTINCT FROM (OLD."comentarioEntrega", OLD."entregadaPor", OLD."entregadaEn") THEN
      RAISE EXCEPTION 'tarea: la entrega es de la familia' USING ERRCODE = '42501';
    END IF;
    IF NEW."estado" IS DISTINCT FROM OLD."estado" THEN
      IF NOT ((NEW."estado" = 'APROBADA' AND OLD."estado" IN ('ASIGNADA', 'ENTREGADA', 'DEVUELTA') AND NEW."intento" = OLD."intento")
           OR (NEW."estado" = 'DEVUELTA' AND OLD."estado" = 'ENTREGADA' AND NEW."intento" = OLD."intento" + 1)) THEN
        RAISE EXCEPTION 'tarea: transición no permitida' USING ERRCODE = '42501';
      END IF;
      IF NEW."revisadaPor" IS DISTINCT FROM app_usuario() OR NEW."revisadaEn" IS NULL THEN
        RAISE EXCEPTION 'tarea: revisión sin autor' USING ERRCODE = '42501';
      END IF;
    ELSIF NEW."intento" <> OLD."intento" OR (NEW."revisadaPor", NEW."revisadaEn") IS DISTINCT FROM (OLD."revisadaPor", OLD."revisadaEn") THEN
      RAISE EXCEPTION 'tarea: revisión sin cambio de estado' USING ERRCODE = '42501';
    END IF;

  ELSE
    RAISE EXCEPTION 'tarea: sin sesión' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER tarea_proteger BEFORE UPDATE ON "tarea" FOR EACH ROW EXECUTE FUNCTION tarea_proteger();

/* ================= RLS ================= */
-- Ver: quien ya ve al estudiante (directivo: todos; docente: sus cursos; acudiente: sus hijos; estudiante: él mismo).
ALTER TABLE "tarea"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tarea"         FORCE  ROW LEVEL SECURITY;
ALTER TABLE "archivo_tarea" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "archivo_tarea" FORCE  ROW LEVEL SECURITY;

CREATE POLICY tarea_leer ON "tarea" FOR SELECT USING (
  app_rol() IS NOT NULL AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
);
-- Asignar: directivo, o docente sobre sus estudiantes (y, si indica materia, una que dicte en ese curso).
CREATE POLICY tarea_crear ON "tarea" FOR INSERT WITH CHECK (
  app_rol() IN ('DIRECTIVO', 'DOCENTE')
  AND "autorId" = app_usuario()
  AND "estado" = 'ASIGNADA' AND "intento" = 1
  AND "entregadaPor" IS NULL AND "revisadaPor" IS NULL
  AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
  AND (app_rol() = 'DIRECTIVO' OR "materiaId" IS NULL
       OR docente_dicta((SELECT e."cursoId" FROM "estudiante" e WHERE e."id" = "estudianteId"), "materiaId"))
);
-- Cambiar: cualquiera que vea al estudiante; QUÉ puede cambiar lo decide tarea_proteger().
CREATE POLICY tarea_editar ON "tarea" FOR UPDATE
  USING (app_rol() IS NOT NULL AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
  WITH CHECK (app_rol() IS NOT NULL AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e));
-- Borrar: el directivo; el docente autor solo mientras nadie haya subido nada.
CREATE POLICY tarea_borrar ON "tarea" FOR DELETE USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'DOCENTE' AND "autorId" = app_usuario() AND "estado" = 'ASIGNADA' AND "intento" = 1
      AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
      AND NOT EXISTS (SELECT 1 FROM "archivo_tarea" a WHERE a."tareaId" = "tarea"."id"))
);

CREATE POLICY archivo_tarea_leer ON "archivo_tarea" FOR SELECT USING (
  app_rol() IS NOT NULL AND "tareaId" IN (SELECT t."id" FROM "tarea" t)
);
-- Subir: solo la familia, a su tarea abierta, en el intento vigente y hasta 5 archivos por intento.
CREATE POLICY archivo_tarea_crear ON "archivo_tarea" FOR INSERT WITH CHECK (
  app_rol() IN ('ACUDIENTE', 'ESTUDIANTE')
  AND "subidoPor" = app_usuario()
  AND EXISTS (SELECT 1 FROM "tarea" t
              WHERE t."id" = "archivo_tarea"."tareaId" AND t."estado" IN ('ASIGNADA', 'DEVUELTA')
                AND t."intento" = "archivo_tarea"."intento")
  AND (SELECT count(*) FROM "archivo_tarea" a
       WHERE a."tareaId" = "archivo_tarea"."tareaId" AND a."intento" = "archivo_tarea"."intento") < 5
);
-- Quitar: quien lo subió, antes de entregar.
CREATE POLICY archivo_tarea_borrar ON "archivo_tarea" FOR DELETE USING (
  "subidoPor" = app_usuario() AND app_rol() IN ('ACUDIENTE', 'ESTUDIANTE')
  AND EXISTS (SELECT 1 FROM "tarea" t
              WHERE t."id" = "archivo_tarea"."tareaId" AND t."estado" IN ('ASIGNADA', 'DEVUELTA')
                AND t."intento" = "archivo_tarea"."intento")
);

/* ---------- Notificaciones: la familia avisa al docente autor cuando entrega ---------- */
DROP POLICY notificacion_crear ON "notificacion";
CREATE POLICY notificacion_crear ON "notificacion" FOR INSERT WITH CHECK (
  ("enlace" IS NULL OR "enlace" LIKE '/%' AND "enlace" NOT LIKE '//%')
  AND (
    app_rol() IN ('DIRECTIVO', 'DOCENTE')
    OR (app_rol() IN ('ACUDIENTE', 'ESTUDIANTE') AND "tipo" = 'TAREA'
        AND "usuarioId" IN (SELECT t."autorId" FROM "tarea" t WHERE t."estado" = 'ENTREGADA'))
  )
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "tarea" TO freire_app;
    GRANT SELECT, INSERT, DELETE ON "archivo_tarea" TO freire_app;
  END IF;
END $$;
