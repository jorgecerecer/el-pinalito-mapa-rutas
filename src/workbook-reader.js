import { extractRouteModel } from "./route-model.js?v=20260730-1";

export async function readRouteFromWorkbook(excelNamespace = Excel) {
  return excelNamespace.run(async (context) => {
    const active = context.workbook.worksheets.getActiveWorksheet();
    const config = context.workbook.worksheets.getItemOrNullObject("CONFIG");
    const used = active.getUsedRange(true);
    const configRange = config.getRange("B2:B3");
    active.load("name");
    config.load("isNullObject");
    used.load("values,rowIndex");
    configRange.load("values");
    await context.sync();
    if (config.isNullObject) throw new Error("MISSING_CONFIG_SHEET");
    return extractRouteModel({
      activeSheetName: active.name,
      configValues: configRange.values,
      routeValues: used.values,
      routeRangeStartRow: used.rowIndex
    });
  });
}
