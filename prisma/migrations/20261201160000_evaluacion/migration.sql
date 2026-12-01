-- Evaluación configurable: periodos, niveles de desempeño, materias, actividades, notas y observaciones.
-- Aún no hay datos de producción: se vacían las dos tablas cuyo formato cambia (la semilla las recrea).
TRUNCATE "docente_curso", "configuracion";

-- CreateEnum
CREATE TYPE "TipoObservacion" AS ENUM ('FELICITACION', 'SEGUIMIENTO', 'COMPROMISO');

-- DropIndex
DROP INDEX "docente_curso_cursoId_idx";

-- AlterTable
ALTER TABLE "configuracion" DROP COLUMN "periodos",
ADD COLUMN     "anioLectivo" INTEGER NOT NULL,
ADD COLUMN     "decimales" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "lema" TEXT,
ALTER COLUMN "notaMinima" SET DATA TYPE DECIMAL(5,2),
ALTER COLUMN "notaMaxima" SET DATA TYPE DECIMAL(5,2),
ALTER COLUMN "notaAprobatoria" SET DATA TYPE DECIMAL(5,2);

-- AlterTable
ALTER TABLE "docente_curso" DROP CONSTRAINT "docente_curso_pkey",
DROP COLUMN "materia",
ADD COLUMN     "materiaId" UUID NOT NULL,
ADD CONSTRAINT "docente_curso_pkey" PRIMARY KEY ("docenteId", "cursoId", "materiaId");

-- CreateTable
CREATE TABLE "periodo" (
    "id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "peso" DECIMAL(5,2) NOT NULL,
    "cerrado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "periodo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nivel_desempeno" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "desde" DECIMAL(5,2) NOT NULL,
    "hasta" DECIMAL(5,2) NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "nivel_desempeno_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materia" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "area" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "materia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actividad" (
    "id" UUID NOT NULL,
    "cursoId" UUID NOT NULL,
    "materiaId" UUID NOT NULL,
    "periodoId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "peso" DECIMAL(5,2) NOT NULL,
    "fecha" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "actividad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nota" (
    "actividadId" UUID NOT NULL,
    "estudianteId" UUID NOT NULL,
    "valor" DECIMAL(5,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nota_pkey" PRIMARY KEY ("actividadId","estudianteId")
);

-- CreateTable
CREATE TABLE "observacion" (
    "id" UUID NOT NULL,
    "estudianteId" UUID NOT NULL,
    "autorId" TEXT NOT NULL,
    "tipo" "TipoObservacion" NOT NULL,
    "texto" TEXT NOT NULL,
    "visibleAcudiente" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "observacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "periodo_numero_key" ON "periodo"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "nivel_desempeno_nombre_key" ON "nivel_desempeno"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "materia_nombre_key" ON "materia"("nombre");

-- CreateIndex
CREATE INDEX "actividad_cursoId_materiaId_periodoId_idx" ON "actividad"("cursoId", "materiaId", "periodoId");

-- CreateIndex
CREATE INDEX "nota_estudianteId_idx" ON "nota"("estudianteId");

-- CreateIndex
CREATE INDEX "observacion_estudianteId_idx" ON "observacion"("estudianteId");

-- CreateIndex
CREATE INDEX "docente_curso_cursoId_materiaId_idx" ON "docente_curso"("cursoId", "materiaId");

-- AddForeignKey
ALTER TABLE "docente_curso" ADD CONSTRAINT "docente_curso_materiaId_fkey" FOREIGN KEY ("materiaId") REFERENCES "materia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividad" ADD CONSTRAINT "actividad_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "curso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividad" ADD CONSTRAINT "actividad_materiaId_fkey" FOREIGN KEY ("materiaId") REFERENCES "materia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividad" ADD CONSTRAINT "actividad_periodoId_fkey" FOREIGN KEY ("periodoId") REFERENCES "periodo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nota" ADD CONSTRAINT "nota_actividadId_fkey" FOREIGN KEY ("actividadId") REFERENCES "actividad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nota" ADD CONSTRAINT "nota_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacion" ADD CONSTRAINT "observacion_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacion" ADD CONSTRAINT "observacion_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


/* ================= RLS de las tablas nuevas ================= */

-- ¿El usuario de la sesión es docente de esa materia en ese curso?
CREATE FUNCTION docente_dicta(p_curso uuid, p_materia uuid) RETURNS boolean
  LANGUAGE sql STABLE SET search_path = public, pg_temp
  AS $$ SELECT app_rol() = 'DOCENTE' AND EXISTS (
          SELECT 1 FROM "docente_curso" dc
          WHERE dc."docenteId" = app_usuario() AND dc."cursoId" = p_curso AND dc."materiaId" = p_materia) $$;

CREATE FUNCTION periodo_cerrado(p_periodo uuid) RETURNS boolean
  LANGUAGE sql STABLE SET search_path = public, pg_temp
  AS $$ SELECT COALESCE((SELECT p."cerrado" FROM "periodo" p WHERE p."id" = p_periodo), true) $$;

ALTER TABLE "periodo"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "periodo"         FORCE  ROW LEVEL SECURITY;
ALTER TABLE "nivel_desempeno" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "nivel_desempeno" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "materia"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "materia"         FORCE  ROW LEVEL SECURITY;
ALTER TABLE "actividad"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "actividad"       FORCE  ROW LEVEL SECURITY;
ALTER TABLE "nota"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "nota"            FORCE  ROW LEVEL SECURITY;
ALTER TABLE "observacion"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "observacion"     FORCE  ROW LEVEL SECURITY;

/* Catálogos: cualquier usuario activo los lee; solo el directivo los cambia. */
CREATE POLICY periodo_leer ON "periodo" FOR SELECT USING (app_rol() IS NOT NULL);
CREATE POLICY periodo_escribir ON "periodo" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY nivel_leer ON "nivel_desempeno" FOR SELECT USING (app_rol() IS NOT NULL);
CREATE POLICY nivel_escribir ON "nivel_desempeno" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY materia_leer ON "materia" FOR SELECT USING (app_rol() IS NOT NULL);
CREATE POLICY materia_escribir ON "materia" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');

/* Actividades: el docente solo las de su curso+materia y con el periodo abierto. */
CREATE POLICY actividad_leer ON "actividad" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR docente_dicta("cursoId", "materiaId")
  OR (app_rol() IN ('ACUDIENTE', 'ESTUDIANTE') AND "cursoId" IN (SELECT e."cursoId" FROM "estudiante" e WHERE e."cursoId" IS NOT NULL))
);
CREATE POLICY actividad_crear ON "actividad" FOR INSERT WITH CHECK (
  app_rol() = 'DIRECTIVO' OR (docente_dicta("cursoId", "materiaId") AND NOT periodo_cerrado("periodoId"))
);
CREATE POLICY actividad_editar ON "actividad" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO' OR (docente_dicta("cursoId", "materiaId") AND NOT periodo_cerrado("periodoId")))
  WITH CHECK (app_rol() = 'DIRECTIVO' OR (docente_dicta("cursoId", "materiaId") AND NOT periodo_cerrado("periodoId")));
CREATE POLICY actividad_borrar ON "actividad" FOR DELETE USING (
  app_rol() = 'DIRECTIVO' OR (docente_dicta("cursoId", "materiaId") AND NOT periodo_cerrado("periodoId"))
);

/* Notas */
CREATE POLICY nota_leer ON "nota" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR EXISTS (SELECT 1 FROM "actividad" a WHERE a."id" = "actividadId" AND docente_dicta(a."cursoId", a."materiaId"))
  OR (app_rol() IN ('ACUDIENTE', 'ESTUDIANTE') AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
);
-- Escribir: directivo, o el docente de esa materia/curso con el periodo abierto, y el estudiante debe ser de ese curso.
CREATE POLICY nota_crear ON "nota" FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM "actividad" a JOIN "estudiante" e ON e."id" = "estudianteId" AND e."cursoId" = a."cursoId"
    WHERE a."id" = "actividadId"
      AND (app_rol() = 'DIRECTIVO' OR (docente_dicta(a."cursoId", a."materiaId") AND NOT periodo_cerrado(a."periodoId")))
  )
);
CREATE POLICY nota_editar ON "nota" FOR UPDATE
  USING (EXISTS (SELECT 1 FROM "actividad" a WHERE a."id" = "actividadId"
          AND (app_rol() = 'DIRECTIVO' OR (docente_dicta(a."cursoId", a."materiaId") AND NOT periodo_cerrado(a."periodoId")))))
  WITH CHECK (EXISTS (SELECT 1 FROM "actividad" a WHERE a."id" = "actividadId"
          AND (app_rol() = 'DIRECTIVO' OR (docente_dicta(a."cursoId", a."materiaId") AND NOT periodo_cerrado(a."periodoId")))));
CREATE POLICY nota_borrar ON "nota" FOR DELETE USING (
  EXISTS (SELECT 1 FROM "actividad" a WHERE a."id" = "actividadId"
    AND (app_rol() = 'DIRECTIVO' OR (docente_dicta(a."cursoId", a."materiaId") AND NOT periodo_cerrado(a."periodoId"))))
);

-- La nota debe estar dentro de la escala configurada (defensa en la base, además de la validación de la app).
CREATE FUNCTION nota_en_escala() RETURNS trigger
  LANGUAGE plpgsql SET search_path = public, pg_temp
  AS $$
DECLARE minimo numeric; maximo numeric;
BEGIN
  SELECT c."notaMinima", c."notaMaxima" INTO minimo, maximo FROM "configuracion" c WHERE c."id" = 1;
  IF minimo IS NULL THEN RAISE EXCEPTION 'Configuración del colegio no disponible'; END IF;
  IF NEW."valor" < minimo OR NEW."valor" > maximo THEN
    RAISE EXCEPTION 'Nota fuera de la escala (% – %)', minimo, maximo USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nota_en_escala BEFORE INSERT OR UPDATE ON "nota" FOR EACH ROW EXECUTE FUNCTION nota_en_escala();

/* Observaciones: el acudiente/estudiante solo ve las marcadas como visibles de sus estudiantes. */
CREATE POLICY observacion_leer ON "observacion" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'DOCENTE' AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
  OR (app_rol() IN ('ACUDIENTE', 'ESTUDIANTE') AND "visibleAcudiente" AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
);
CREATE POLICY observacion_crear ON "observacion" FOR INSERT WITH CHECK (
  "autorId" = app_usuario()
  AND (app_rol() = 'DIRECTIVO' OR (app_rol() = 'DOCENTE' AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)))
);
CREATE POLICY observacion_editar ON "observacion" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO' OR (app_rol() = 'DOCENTE' AND "autorId" = app_usuario()))
  WITH CHECK (app_rol() = 'DIRECTIVO' OR (app_rol() = 'DOCENTE' AND "autorId" = app_usuario()));
CREATE POLICY observacion_borrar ON "observacion" FOR DELETE
  USING (app_rol() = 'DIRECTIVO' OR (app_rol() = 'DOCENTE' AND "autorId" = app_usuario()));

/* Permisos del rol de la app (solo DML) */
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "periodo", "nivel_desempeno", "materia", "actividad", "nota", "observacion" TO freire_app;
    GRANT EXECUTE ON FUNCTION docente_dicta(uuid, uuid), periodo_cerrado(uuid) TO freire_app;
  ELSE
    RAISE NOTICE 'El rol freire_app no existe todavía: créalo y vuelve a aplicar los permisos.';
  END IF;
END $$;
