-- El docente ve los acudientes de SUS estudiantes, sin que las políticas de "estudiante" y
-- "acudiente_estudiante" se referencien entre sí (Postgres rechaza esa recursión).
-- La verificación va en una función plpgsql (no se expande dentro de la política) que corre con los
-- permisos y el RLS de quien consulta.
CREATE FUNCTION docente_ve_estudiante(p_estudiante uuid) RETURNS boolean
  LANGUAGE plpgsql STABLE SET search_path = public, pg_temp
  AS $$
BEGIN
  IF app_rol() IS DISTINCT FROM 'DOCENTE' THEN RETURN false; END IF;
  RETURN EXISTS (
    SELECT 1 FROM "docente_curso" dc
    WHERE dc."docenteId" = app_usuario()
      AND dc."cursoId" = (SELECT e."cursoId" FROM "estudiante" e WHERE e."id" = p_estudiante)
  );
END $$;

DROP POLICY acudiente_estudiante_leer ON "acudiente_estudiante";
CREATE POLICY acudiente_estudiante_leer ON "acudiente_estudiante" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'ACUDIENTE' AND "acudienteId" = app_usuario())
  OR docente_ve_estudiante("estudianteId")
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT EXECUTE ON FUNCTION docente_ve_estudiante(uuid) TO freire_app;
  END IF;
END $$;
