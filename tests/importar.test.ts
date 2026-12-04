import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buscarCurso, leerListaRapida, leerPlantilla, limpiarNombre, quitarNumeracion, revisarFilas, separarNombre } from '../lib/importar.ts';

// Todos los nombres son inventados.

test('quita la numeración en sus distintas formas', () => {
  assert.equal(quitarNumeracion('01. Ana Pérez'), 'Ana Pérez');
  assert.equal(quitarNumeracion('07 Luis  Ríos'), 'Luis Ríos');
  assert.equal(quitarNumeracion('10.Carla Mejía'), 'Carla Mejía');
  assert.equal(quitarNumeracion('3) Juan Gil'), 'Juan Gil');
  assert.equal(quitarNumeracion('Sin Número'), 'Sin Número');
});

test('limpia nombres pegados y mayúsculas', () => {
  assert.equal(limpiarNombre('01. LauraSofia Gil Mora'), 'Laura Sofia Gil Mora');
  assert.equal(limpiarNombre('02. PEDRO JOSÉ DE LA CRUZ'), 'Pedro José de la Cruz');
  assert.equal(limpiarNombre('03. Ana maría Ruiz'), 'Ana maría Ruiz'); // mezclado: se respeta
});

test('separa nombres y apellidos a la colombiana', () => {
  assert.deepEqual(separarNombre('Ana Sofía Pérez Gómez'), { nombres: 'Ana Sofía', apellidos: 'Pérez Gómez' });
  assert.deepEqual(separarNombre('Saúl Gil Mora'), { nombres: 'Saúl', apellidos: 'Gil Mora' });
  assert.deepEqual(separarNombre('Saúl Gil'), { nombres: 'Saúl', apellidos: 'Gil' });
  assert.deepEqual(separarNombre('María José de la Cruz Rojas'), { nombres: 'María José', apellidos: 'de la Cruz Rojas' });
  assert.deepEqual(separarNombre('Juan Pablo José Ruiz Díaz'), { nombres: 'Juan Pablo José', apellidos: 'Ruiz Díaz' });
});

test('lista rápida: ignora títulos y líneas vacías, marca errores y repetidos', () => {
  const filas = leerListaRapida(['Grado: 10', 'Docente: Profe', '', 'NOMBRE DE ESTUDIANTE', '01. Ana Sofía Pérez Gómez', '02. Luis Gil', '03. Ana Sofia Perez Gomez', '04. Tomás'].join('\n'));
  assert.equal(filas.length, 4);
  assert.deepEqual([filas[0].nombres, filas[0].apellidos], ['Ana Sofía', 'Pérez Gómez']);
  assert.equal(filas[0].linea, 5);
  assert.deepEqual(filas[1].errores, []);
  assert.match(filas[2].errores.join(), /Repetido \(línea 5\)/);
  assert.match(filas[3].errores.join(), /Falta el apellido/);
});

test('lista rápida: acepta lo pegado desde Excel con columnas vacías', () => {
  const filas = leerListaRapida('\t01. Ana Gil Mora\t\n\t02. Luis Ríos Paz\t');
  assert.deepEqual(filas.map((f) => f.apellidos), ['Gil Mora', 'Ríos Paz']);
});

test('plantilla: lee tabuladores o punto y coma, salta encabezado y ejemplo, agrupa acudientes', () => {
  const tsv = [
    'Curso\tNombres\tApellidos\tAcudiente\tCorreo del acudiente\tParentesco',
    'Ejemplo: 1° A\tAna Sofía\tPérez Gómez\tLuisa Gómez\tcorreo@ejemplo.com\tMadre',
    '1° A\tCarla\tMejía Paz\tRosa Paz\tROSA@correo.test\tmadre',
    '3° B\tLeo\tMejía Paz\tRosa Paz\trosa@correo.test\tMadre',
    '2° A\tSol\tVega Ruiz\t\t\t',
  ].join('\n');
  const filas = leerPlantilla(tsv);
  assert.equal(filas.length, 3);
  assert.equal(filas[0].acudiente?.email, 'rosa@correo.test');
  assert.equal(filas[0].acudiente?.parentesco, 'Madre');
  assert.equal(filas[2].acudiente, undefined);
  assert.ok(filas.every((f) => f.errores.length === 0));

  const csv = '﻿Curso;Nombres;Apellidos;Acudiente;Correo del acudiente;Parentesco\r\n"1° A";Carla;Mejía Paz;Rosa Paz;no-es-correo;Madre\r\n';
  assert.match(leerPlantilla(csv)[0].errores.join(), /Correo del acudiente inválido/);
});

test('empareja el curso escrito de distintas formas', () => {
  const cursos = [{ id: 'a', nombre: '10° A' }, { id: 'b', nombre: '1° A' }];
  assert.equal(buscarCurso('10A', cursos)?.id, 'a');
  assert.equal(buscarCurso('10 a', cursos)?.id, 'a');
  assert.equal(buscarCurso('1°A', cursos)?.id, 'b');
  assert.equal(buscarCurso('11 A', cursos), undefined);
});

test('al editar la vista previa se recalculan los errores', () => {
  const [f] = leerListaRapida('01. Tomás');
  const [corregida] = revisarFilas([{ ...f, apellidos: 'Gil Mora' }], false);
  assert.deepEqual(corregida.errores, []);
});

test('reconoce los grados escritos de distintas formas', async () => {
  const { gradoDeTexto, nombreGrado } = await import('../lib/grados.ts');
  assert.equal(gradoDeTexto('Jardín'), -1);
  assert.equal(gradoDeTexto('Pre jardin'), -2);
  assert.equal(gradoDeTexto('Párvulo'), -3);
  assert.equal(gradoDeTexto('Trancision'), 0); // con la errata frecuente
  assert.equal(gradoDeTexto('Primero'), 1);
  assert.equal(gradoDeTexto('grado 5'), 5);
  assert.equal(gradoDeTexto('5° A'), 5);
  assert.equal(gradoDeTexto('10 y 11'), undefined);
  assert.equal(nombreGrado(-1), 'Jardín');
});

test('Excel: "Docente." es título, "Hoja3" no dice el curso y "Grado: Jardín" sí', async () => {
  const { gruposDeHojas, gradoEscrito, sugerirCurso } = await import('../lib/importar.ts');
  const hoja = (nombre: string, lineas: string[]) => ({ nombre, filas: lineas.map((t) => ({ celdas: [t] })) });
  const grupos = gruposDeHojas([
    hoja('Hoja3', ['Grado: Jardin', 'Docente. Profe Prueba', 'NOMBRE DE ESTUDIANTE', '01. Ana Gil Paz', '02. Leo Ríos Mora']),
    hoja('Hoja5', ['Grado: Primero', 'Docente: Otra Profe', '1. Sol Vega Luna']),
  ]);
  assert.equal(grupos.length, 2); // "Docente." ya no abre un grupo aparte
  assert.equal(grupos[0].lineas.length, 2);
  assert.equal(gradoEscrito(grupos[0]), 'Jardin');

  const cursos = [{ id: 'a', nombre: '3° A', grado: 3 }, { id: 'b', nombre: '1° A', grado: 1 }];
  assert.equal(sugerirCurso(grupos[0], cursos), undefined); // antes elegía 3° A por "Hoja3"
  assert.equal(sugerirCurso(grupos[1], cursos)?.id, 'b'); // "Primero" → el único curso de grado 1
});

test('importación: cada fila con un curso existente o uno de los cursos nuevos', async () => {
  const { ImportacionSchema } = await import('../lib/esquemas.ts');
  const id = '00000000-0000-4000-8000-000000000001';
  const ok = ImportacionSchema.safeParse({
    filas: [{ nombres: 'Ana', apellidos: 'Gil Paz', cursoNuevo: 'Jardín' }, { nombres: 'Leo', apellidos: 'Ríos', cursoId: id }],
    cursosNuevos: [{ nombre: 'Jardín', grado: -1 }],
  });
  assert.ok(ok.success);
  assert.equal(ImportacionSchema.safeParse({ filas: [{ nombres: 'Ana', apellidos: 'Gil Paz', cursoNuevo: 'Otro' }], cursosNuevos: [{ nombre: 'Jardín', grado: -1 }] }).success, false);
  assert.equal(ImportacionSchema.safeParse({ filas: [{ nombres: 'Ana', apellidos: 'Gil Paz' }] }).success, false);
  assert.equal(ImportacionSchema.safeParse({ filas: [{ nombres: 'Ana', apellidos: 'Gil Paz', cursoId: id }] }).success, true);
  assert.equal(ImportacionSchema.safeParse({ filas: [{ nombres: 'Ana', apellidos: 'Gil Paz', cursoNuevo: 'X' }], cursosNuevos: [{ nombre: 'X', grado: -9 }] }).success, false);
});
