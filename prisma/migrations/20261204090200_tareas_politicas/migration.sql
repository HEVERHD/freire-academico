-- Las políticas de "tarea" y "archivo_tarea" se consultaban entre sí (y archivo_tarea a sí misma para
-- contar), y Postgres lo rechaza como recursión. Igual que docente_ve_estudiante, esas verificaciones
-- van en funciones plpgsql (no se expanden dentro de la política) que corren con los permisos y el RLS
-- de quien consulta.

CREATE FUNCTION tarea_tiene_archivos(p_tarea uuid) RETURNS boolean
  LANGUAGE plpgsql STABLE SET search_path = public, pg_temp
  AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM "archivo_tarea" a WHERE a."tareaId" = p_tarea);
END $$;

CREATE FUNCTION archivos_en_intento(p_tarea uuid, p_intento integer) RETURNS integer
  LANGUAGE plpgsql STABLE SET search_path = public, pg_temp
  AS $$
BEGIN
  RETURN (SELECT count(*) FROM "archivo_tarea" a WHERE a."tareaId" = p_tarea AND a."intento" = p_intento);
END $$;

DROP POLICY tarea_borrar ON "tarea";
CREATE POLICY tarea_borrar ON "tarea" FOR DELETE USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'DOCENTE' AND "autorId" = app_usuario() AND "estado" = 'ASIGNADA' AND "intento" = 1
      AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e)
      AND NOT tarea_tiene_archivos("id"))
);

DROP POLICY archivo_tarea_crear ON "archivo_tarea";
CREATE POLICY archivo_tarea_crear ON "archivo_tarea" FOR INSERT WITH CHECK (
  app_rol() IN ('ACUDIENTE', 'ESTUDIANTE')
  AND "subidoPor" = app_usuario()
  AND EXISTS (SELECT 1 FROM "tarea" t
              WHERE t."id" = "archivo_tarea"."tareaId" AND t."estado" IN ('ASIGNADA', 'DEVUELTA')
                AND t."intento" = "archivo_tarea"."intento")
  AND archivos_en_intento("tareaId", "intento") < 5
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT EXECUTE ON FUNCTION tarea_tiene_archivos(uuid), archivos_en_intento(uuid, integer) TO freire_app;
  END IF;
END $$;
