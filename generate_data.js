import * as xlsx from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

// Lee el Excel consolidado
const filePath = path.join(process.cwd(), 'QEB_Dashboard_Base_Datos.xlsx');
const fileBuffer = fs.readFileSync(filePath);
const workbook = xlsx.read(fileBuffer, { type: 'buffer' });

// 1. Catálogo de catorcenas
const catSheet = workbook.Sheets['Catálogo_Catorcenas'];
const catRows = xlsx.utils.sheet_to_json(catSheet);
const catorcenas = {};
catRows.forEach(r => {
  catorcenas[r.cat_id] = {
    nombre: r.nombre,
    fecha_inicio: r.fecha_inicio,
    fecha_fin: r.fecha_fin,
    mes: r.mes,
    año: r.año
  };
});

// 2. Presupuestos
const presSheet = workbook.Sheets['Presupuestos'];
const presRows = xlsx.utils.sheet_to_json(presSheet);
const presupuestos = {};
const presupuestoTotal = {};
presRows.forEach(r => {
  if (!presupuestos[r.cat_id]) presupuestos[r.cat_id] = {};
  presupuestos[r.cat_id][r.asesor] = r.presupuesto_objetivo || 0;
  presupuestoTotal[r.cat_id] = (presupuestoTotal[r.cat_id] || 0) + (r.presupuesto_objetivo || 0);
});

// 3. Solicitudes
const solSheet = workbook.Sheets['Solicitudes'];
const solRows = xlsx.utils.sheet_to_json(solSheet);

// 4. Propuestas
const propSheet = workbook.Sheets['Propuestas'];
const propRows = xlsx.utils.sheet_to_json(propSheet);

// 5. Campañas
const campSheet = workbook.Sheets['Campañas'];
const campRows = xlsx.utils.sheet_to_json(campSheet);

// 6. Ventas semanales
const ventasSheet = workbook.Sheets['Ventas_Semanales'];
const ventasRows = ventasSheet ? xlsx.utils.sheet_to_json(ventasSheet) : [];

// Agregar por catorcena
const allCats = [...new Set([
  ...solRows.map(r => r.cat_id),
  ...propRows.map(r => r.cat_id),
  ...campRows.map(r => r.cat_id)
])].filter(Boolean).sort();

const D = {};
const asesores = {};
const marcas = {};
const estatusSolicitudes = {};
const estatusCampanas = {};
const funnelPorAsesor = {};
const ventasSemanales = {};

allCats.forEach(cat => {
  const catSol = solRows.filter(r => r.cat_id === cat);
  const catProp = propRows.filter(r => r.cat_id === cat);
  const catCamp = campRows.filter(r => r.cat_id === cat);

  let presSol = 0;
  const solStatus = {};
  const asesorFunnel = {};

  catSol.forEach(s => {
    presSol += s.presupuesto || 0;
    const st = s.status || 'Desconocido';
    solStatus[st] = (solStatus[st] || 0) + 1;
    const a = s.asesor || 'Sin Asignar';
    if (!asesorFunnel[a]) asesorFunnel[a] = { solicitudes:0, propuestas:0, campanas:0, presupuesto_sol:0, inversion_prop:0, inversion_camp:0 };
    asesorFunnel[a].solicitudes++;
    asesorFunnel[a].presupuesto_sol += s.presupuesto || 0;
  });

  let pressProp = 0;
  catProp.forEach(p => {
    pressProp += p.inversion || 0;
    const a = p.creador || 'Sin Asignar';
    if (!asesorFunnel[a]) asesorFunnel[a] = { solicitudes:0, propuestas:0, campanas:0, presupuesto_sol:0, inversion_prop:0, inversion_camp:0 };
    asesorFunnel[a].propuestas++;
    asesorFunnel[a].inversion_prop += p.inversion || 0;
  });

  let pressCamp = 0;
  let sinAPS = 0;
  const asesorInv = {};
  const marcaInv = {};
  const campStatus = {};

  catCamp.forEach(c => {
    const inv = c.inversion || 0;
    pressCamp += inv;
    if (c.aps === 'No' || !c.aps) sinAPS++;

    const a = c.creador || 'Sin Asignar';
    asesorInv[a] = (asesorInv[a] || 0) + inv;
    if (!asesorFunnel[a]) asesorFunnel[a] = { solicitudes:0, propuestas:0, campanas:0, presupuesto_sol:0, inversion_prop:0, inversion_camp:0 };
    asesorFunnel[a].campanas++;
    asesorFunnel[a].inversion_camp += inv;

    const m = c.marca || 'Desconocida';
    marcaInv[m] = (marcaInv[m] || 0) + inv;

    const st = c.estatus || 'Desconocido';
    campStatus[st] = (campStatus[st] || 0) + 1;
  });

  D[cat] = {
    sol: catSol.length,
    prop: catProp.length,
    camp: catCamp.length,
    presSol: presSol / 1000000,
    pressProp: pressProp / 1000000,
    pressCamp: pressCamp / 1000000,
    sinAPS
  };

  asesores[cat] = asesorInv;
  marcas[cat] = marcaInv;
  estatusSolicitudes[cat] = solStatus;
  estatusCampanas[cat] = campStatus;
  funnelPorAsesor[cat] = asesorFunnel;

  // Ventas semanales para esta catorcena
  const catVentas = ventasRows.filter(r => r.cat_id === cat);
  const semanas = {};
  catVentas.forEach(v => {
    const sem = String(v.semana);
    if (!semanas[sem]) semanas[sem] = { _total: 0 };
    const a = v.asesor || 'Sin Asignar';
    semanas[sem][a] = (semanas[sem][a] || 0) + (v.monto_venta || 0);
    semanas[sem]._total += (v.monto_venta || 0);
  });
  ventasSemanales[cat] = semanas;
});

// Generar data.ts
const output = `
export const catorcenas = ${JSON.stringify(catorcenas, null, 2)};
export const D = ${JSON.stringify(D, null, 2)};
export const presupuestos = ${JSON.stringify(presupuestos, null, 2)};
export const presupuestoTotal = ${JSON.stringify(presupuestoTotal, null, 2)};
export const asesores = ${JSON.stringify(asesores, null, 2)};
export const marcas = ${JSON.stringify(marcas, null, 2)};
export const estatusSolicitudes = ${JSON.stringify(estatusSolicitudes, null, 2)};
export const estatusCampanas = ${JSON.stringify(estatusCampanas, null, 2)};
export const funnelPorAsesor = ${JSON.stringify(funnelPorAsesor, null, 2)};
export const ventasSemanales = ${JSON.stringify(ventasSemanales, null, 2)};
`;

fs.writeFileSync(path.join(process.cwd(), 'src', 'data.ts'), output);
console.log('data.ts generado exitosamente');
