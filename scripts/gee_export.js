/*
  Panama Mangrove Dashboard: data export
  Author: Mark Lannaman
  Run once in the GEE Code Editor. Then go to the Tasks tab and click RUN on each export.
  Every file lands in a Google Drive folder called "panama_mangroves".

  Exports
    1. mangrove_ndvi_by_province.csv: mean NDVI inside mangroves, per province, per year (2013-2024)
    2. mangrove_area_by_province.csv: baseline (2000) mangrove area in hectares, per province
    3. panama_provinces.geojson: simplified province outlines for the web map
    4. mangrove_ndvi_stack.tif: one band per year of mangrove NDVI (100 m, 8-bit) for the time slider
    5. mangrove_natural_2024.tif and mangrove_falsecolor_2024.tif: image "lenses" for 2024
*/

var FOLDER = 'panama_mangroves';
var START = 2013, END = 2024;

////// Areas //////
var panama = ee.FeatureCollection('USDOS/LSIB_SIMPLE/2017')
  .filter(ee.Filter.eq('country_na', 'Panama'));
var provinces = ee.FeatureCollection('FAO/GAUL/2015/level1')
  .filter(ee.Filter.eq('ADM0_NAME', 'Panama'));
// Add the whole country as one extra row, so the dashboard has national totals.
var regions = provinces.select(['ADM1_NAME'])
  .merge(panama.map(function (f) { return ee.Feature(f.geometry(), {ADM1_NAME: 'Panama (all)'}); }));
var bounds = panama.geometry().bounds();

////// Baseline mangrove mask (2000) //////
var mangroveMask = ee.ImageCollection('LANDSAT/MANGROVE_FORESTS').mosaic()
  .unmask(0).gt(0).clip(panama);

////// Landsat 8: cloud masking + surface-reflectance scale factors //////
// The original app used raw values; applying the official scale factors makes NDVI accurate.
function prep(img) {
  var qa = img.select('QA_PIXEL');
  var clear = qa.bitwiseAnd(1 << 1).eq(0)   // dilated cloud
    .and(qa.bitwiseAnd(1 << 3).eq(0))        // cloud
    .and(qa.bitwiseAnd(1 << 4).eq(0));       // cloud shadow
  var sr = img.select('SR_B.').multiply(0.0000275).add(-0.2);
  return img.addBands(sr, null, true).updateMask(clear);
}
var l8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2').filterBounds(panama).map(prep);

function yearMedian(y) {
  var start = ee.Date.fromYMD(y, 1, 1);
  return l8.filterDate(start, start.advance(1, 'year')).median();
}

////// One NDVI band per year, masked to mangroves //////
var years = ee.List.sequence(START, END);
var names = years.map(function (y) { return ee.String('ndvi_').cat(ee.Number(y).format('%d')); });
var ndviStack = ee.ImageCollection.fromImages(years.map(function (y) {
  return yearMedian(y).normalizedDifference(['SR_B5', 'SR_B4']).updateMask(mangroveMask);
})).toBands().rename(names);

// Quick look in the Code Editor (optional)
Map.centerObject(panama, 7);
Map.addLayer(ndviStack.select('ndvi_2024'), {min: 0.2, max: 0.9, palette: ['#7a4b1e', '#c9d36a', '#1f9e55']}, 'Mangrove NDVI 2024');

////// 1. NDVI per province per year //////
var ndviTable = ndviStack.reduceRegions({
  collection: regions, reducer: ee.Reducer.mean(), scale: 30, tileScale: 8
});
Export.table.toDrive({
  collection: ndviTable.select(ee.List(['ADM1_NAME']).cat(names), null, false),
  description: 'mangrove_ndvi_by_province', folder: FOLDER, fileFormat: 'CSV'
});

////// 2. Baseline mangrove area per province (hectares) //////
var areaImg = ee.Image.pixelArea().divide(10000).updateMask(mangroveMask).rename('mangrove_ha');
var areaTable = areaImg.reduceRegions({
  collection: regions, reducer: ee.Reducer.sum(), scale: 30, tileScale: 8
});
Export.table.toDrive({
  collection: areaTable.select(['ADM1_NAME', 'sum'], ['ADM1_NAME', 'mangrove_ha'], false),
  description: 'mangrove_area_by_province', folder: FOLDER, fileFormat: 'CSV'
});

////// 3. Province outlines //////
Export.table.toDrive({
  collection: provinces.map(function (f) { return f.simplify(300); }).select(['ADM1_NAME']),
  description: 'panama_provinces', folder: FOLDER, fileFormat: 'GeoJSON'
});

////// 4. NDVI stack for the time slider (8-bit: 0 = no data, 1-255 = NDVI -1..1) //////
Export.image.toDrive({
  image: ndviStack.add(1).multiply(127).add(1).toByte().unmask(0),
  description: 'mangrove_ndvi_stack', folder: FOLDER,
  region: bounds, scale: 100, crs: 'EPSG:4326', maxPixels: 1e10
});

////// 5. 2024 image lenses, masked to mangroves //////
var y2024 = yearMedian(2024);
Export.image.toDrive({
  image: y2024.visualize({bands: ['SR_B4', 'SR_B3', 'SR_B2'], min: 0, max: 0.15}).updateMask(mangroveMask).unmask(0),
  description: 'mangrove_natural_2024', folder: FOLDER,
  region: bounds, scale: 100, crs: 'EPSG:4326', maxPixels: 1e10
});
Export.image.toDrive({
  image: y2024.visualize({bands: ['SR_B5', 'SR_B4', 'SR_B3'], min: 0, max: 0.4}).updateMask(mangroveMask).unmask(0),
  description: 'mangrove_falsecolor_2024', folder: FOLDER,
  region: bounds, scale: 100, crs: 'EPSG:4326', maxPixels: 1e10
});
