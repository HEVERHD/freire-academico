
-- CreateEnum
CREATE TYPE "TipoRecargo" AS ENUM ('NINGUNO', 'FIJO', 'PORCENTAJE');

-- CreateEnum
CREATE TYPE "ConceptoCobro" AS ENUM ('MATRICULA', 'MENSUALIDAD');

-- CreateEnum
CREATE TYPE "MedioPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'NEQUI', 'DAVIPLATA', 'OTRO');

-- CreateTable
CREATE TABLE "config_pagos" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "diaLimite" INTEGER NOT NULL DEFAULT 5,
    "mesInicio" INTEGER NOT NULL DEFAULT 2,
    "mesFin" INTEGER NOT NULL DEFAULT 11,
    "mensualidad" INTEGER NOT NULL,
    "matricula" INTEGER NOT NULL DEFAULT 0,
    "mesMatricula" INTEGER NOT NULL DEFAULT 1,
    "recargoTipo" "TipoRecargo" NOT NULL DEFAULT 'NINGUNO',
    "recargoValor" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "descuentoHermanos" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "descuentoProntoPago" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "diaProntoPago" INTEGER NOT NULL DEFAULT 0,
    "diasRecordatorio" INTEGER NOT NULL DEFAULT 3,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "config_pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarifa_grado" (
    "grado" INTEGER NOT NULL,
    "mensualidad" INTEGER NOT NULL,
    "matricula" INTEGER,

    CONSTRAINT "tarifa_grado_pkey" PRIMARY KEY ("grado")
);

-- CreateTable
CREATE TABLE "cobro" (
    "id" UUID NOT NULL,
    "estudianteId" UUID NOT NULL,
    "concepto" "ConceptoCobro" NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "descripcion" TEXT NOT NULL,
    "valorBase" INTEGER NOT NULL,
    "descuento" INTEGER NOT NULL DEFAULT 0,
    "motivoDescuento" TEXT,
    "fechaLimite" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cobro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pago" (
    "id" UUID NOT NULL,
    "recibo" SERIAL NOT NULL,
    "cobroId" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "valor" INTEGER NOT NULL,
    "totalDelDia" INTEGER NOT NULL,
    "medio" "MedioPago" NOT NULL,
    "referencia" TEXT,
    "registradoPor" TEXT NOT NULL,
    "anulado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cobro_anio_mes_idx" ON "cobro"("anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "cobro_estudianteId_concepto_anio_mes_key" ON "cobro"("estudianteId", "concepto", "anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "pago_recibo_key" ON "pago"("recibo");

-- CreateIndex
CREATE INDEX "pago_cobroId_idx" ON "pago"("cobroId");

-- AddForeignKey
ALTER TABLE "cobro" ADD CONSTRAINT "cobro_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_cobroId_fkey" FOREIGN KEY ("cobroId") REFERENCES "cobro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


/* ================= RLS de pagos =================
 * Lo financiero solo lo ven el DIRECTIVO y el ACUDIENTE de ese estudiante.
 * Docentes y cuentas de estudiante no ven pagos. Solo el directivo registra y anula.
 */
ALTER TABLE "config_pagos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "config_pagos" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "tarifa_grado" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tarifa_grado" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "cobro"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cobro"        FORCE  ROW LEVEL SECURITY;
ALTER TABLE "pago"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pago"         FORCE  ROW LEVEL SECURITY;

CREATE POLICY config_pagos_leer ON "config_pagos" FOR SELECT USING (app_rol() IN ('DIRECTIVO', 'ACUDIENTE'));
CREATE POLICY config_pagos_escribir ON "config_pagos" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');
CREATE POLICY tarifa_leer ON "tarifa_grado" FOR SELECT USING (app_rol() IN ('DIRECTIVO', 'ACUDIENTE'));
CREATE POLICY tarifa_escribir ON "tarifa_grado" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');

CREATE POLICY cobro_leer ON "cobro" FOR SELECT USING (
  app_rol() = 'DIRECTIVO'
  OR (app_rol() = 'ACUDIENTE' AND "estudianteId" IN (SELECT e."id" FROM "estudiante" e))
);
CREATE POLICY cobro_escribir ON "cobro" FOR ALL USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');

CREATE POLICY pago_leer ON "pago" FOR SELECT USING (
  app_rol() IN ('DIRECTIVO', 'ACUDIENTE') AND "cobroId" IN (SELECT c."id" FROM "cobro" c)
);
CREATE POLICY pago_crear ON "pago" FOR INSERT WITH CHECK (app_rol() = 'DIRECTIVO' AND "registradoPor" = app_usuario() AND "valor" > 0);
CREATE POLICY pago_anular ON "pago" FOR UPDATE USING (app_rol() = 'DIRECTIVO') WITH CHECK (app_rol() = 'DIRECTIVO');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'freire_app') THEN
    GRANT SELECT, INSERT, UPDATE ON "config_pagos" TO freire_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "tarifa_grado", "cobro" TO freire_app;
    GRANT SELECT, INSERT ON "pago" TO freire_app;
    GRANT UPDATE ("anulado") ON "pago" TO freire_app;
    GRANT USAGE ON SEQUENCE "pago_recibo_seq" TO freire_app;
  END IF;
END $$;
