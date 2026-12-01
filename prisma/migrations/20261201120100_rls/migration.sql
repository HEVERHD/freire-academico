-- Row Level Security FORZADO por rol y relación (un solo colegio).
--
-- La app fija en cada transacción:
--   app.usuario_id → id del usuario de la sesión (resuelto en el servidor, nunca desde el cliente)
-- El rol NO se pasa como variable: Postgres lo lee de la tabla "user" (y exige activo = true).
-- Sin app.usuario_id, las tablas académicas no devuelven filas.
--
--   DIRECTIVO  → ve y modifica todo
--   DOCENTE    → ve los cursos que dicta y sus estudiantes
--   ACUDIENTE  → ve solo a los estudiantes vinculados a él
--   ESTUDIANTE → se ve solo a sí mismo
-- Solo DIRECTIVO puede escribir.

CREATE FUNCTION app_usuario() RETURNS text
  LANGUAGE sql STABLE SET search_path = public, pg_temp
  AS $$ SELECT NULLIF(current_setting('app.usuario_id', true), '') $$;

CREATE FUNCTION app_rol() RETURNS text
  LANGUAGE sql STABLE SET search_path = public, pg_temp
  AS $$ SELECT u."rol"::text FROM "user" u WHERE u."id" = app_usuario() AND u."activo" $$;

CREATE SEQUENCE estudiante_codigo_seq;

ALTER TABLE "configuracion"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "configuracion"        FORCE  ROW LEVEL SECURITY;
ALTER TABLE "curso"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curso"                FORCE  ROW LEVEL SECURITY;
ALTER TABLE "estudiante"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "estudiante"           FORCE  ROW LEVEL SECURITY;
ALTER TABLE "acudiente_estudiante" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "acudiente_estudiante" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "docente_curso"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "docente_curso"        FORCE  ROW LEVEL SECURITY;

/* ---------- configuracion ---------- */
CREATE POLICY configuracion_leer ON "configuracion" FOR SELECT
  USING (app_rol() IS NOT NULL);
CREATE POLICY configuracion_crear ON "configuracion" FOR INSERT
  WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY configuracion_editar ON "configuracion" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');

/* ---------- docente_curso / acudiente_estudiante (no dependen de otras políticas) ---------- */
CREATE POLICY docente_curso_leer ON "docente_curso" FOR SELECT
  USING (app_rol() = 'DIRECTIVO' OR (app_rol() = 'DOCENTE' AND "docenteId" = app_usuario()));
CREATE POLICY docente_curso_crear ON "docente_curso" FOR INSERT WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY docente_curso_editar ON "docente_curso" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY docente_curso_borrar ON "docente_curso" FOR DELETE USING (app_rol() = 'DIRECTIVO');

CREATE POLICY acudiente_estudiante_leer ON "acudiente_estudiante" FOR SELECT
  USING (app_rol() = 'DIRECTIVO' OR (app_rol() = 'ACUDIENTE' AND "acudienteId" = app_usuario()));
CREATE POLICY acudiente_estudiante_crear ON "acudiente_estudiante" FOR INSERT WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY acudiente_estudiante_editar ON "acudiente_estudiante" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY acudiente_estudiante_borrar ON "acudiente_estudiante" FOR DELETE USING (app_rol() = 'DIRECTIVO');

/* ---------- estudiante ---------- */
CREATE POLICY estudiante_leer ON "estudiante" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'DOCENTE' AND "cursoId" IN (SELECT dc."cursoId" FROM "docente_curso" dc WHERE dc."docenteId" = app_usuario()))
  OR (app_rol() = 'ACUDIENTE' AND "id" IN (SELECT ae."estudianteId" FROM "acudiente_estudiante" ae WHERE ae."acudienteId" = app_usuario()))
  OR (app_rol() = 'ESTUDIANTE' AND "usuarioId" = app_usuario())
);
CREATE POLICY estudiante_crear ON "estudiante" FOR INSERT WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY estudiante_editar ON "estudiante" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY estudiante_borrar ON "estudiante" FOR DELETE USING (app_rol() = 'DIRECTIVO');

/* ---------- curso (visible si lo dicta, o si tiene un estudiante visible) ---------- */
CREATE POLICY curso_leer ON "curso" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'DOCENTE' AND "id" IN (SELECT dc."cursoId" FROM "docente_curso" dc WHERE dc."docenteId" = app_usuario()))
  OR "id" IN (SELECT e."cursoId" FROM "estudiante" e WHERE e."cursoId" IS NOT NULL)
);
CREATE POLICY curso_crear ON "curso" FOR INSERT WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY curso_editar ON "curso" FOR UPDATE
  USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY curso_borrar ON "curso" FOR DELETE USING (app_rol() = 'DIRECTIVO');

/* ---------- permisos del rol de la app: solo DML, sin DDL ni BYPASSRLS ---------- */
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    REVOKE CREATE ON SCHEMA public FROM freire_app;
    GRANT USAGE ON SCHEMA public TO freire_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", "account", "verification" TO freire_app;
    GRANT SELECT, UPDATE ON "configuracion" TO freire_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "curso", "estudiante", "acudiente_estudiante", "docente_curso" TO freire_app;
    GRANT USAGE ON SEQUENCE estudiante_codigo_seq TO freire_app;
    GRANT EXECUTE ON FUNCTION app_usuario(), app_rol() TO freire_app;
  ELSE
    RAISE NOTICE 'El rol freire_app no existe todavía: créalo y vuelve a aplicar los permisos.';
  END IF;
END $$;
