import * as xlsx from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

const files = [
  'propuestas_consolidado_cat08_v2.xlsx',
  'solicitudes_consolidado_cat 09.xlsx',
  'propuestas_consolidado_cat09.xlsx',
  'campanas_consolidado_cat09.xlsx',
  'campanas_consolidado_cat08.xlsx',
  'solicitudes_consolidado-cat_08.xlsx'
];

files.forEach(file => {
  try {
    const filePath = path.join(process.cwd(), file);
    if (fs.existsSync(filePath)) {
      console.log(`\n--- Analyzing ${file} ---`);
      const fileBuffer = fs.readFileSync(filePath);
      const workbook = xlsx.read(fileBuffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
      
      console.log(`Headers:`, data[0]);
      console.log(`First row of data:`, data[1]);
      console.log(`Total rows:`, data.length);
    } else {
      console.log(`File not found: ${file}`);
    }
  } catch (error) {
    console.error(`Error reading ${file}:`, error);
  }
});
