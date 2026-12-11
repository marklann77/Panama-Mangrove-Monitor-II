// Panama elevation for the dashboard's terrain (NASADEM, exported at 90 m)
var region = ee.Geometry.Rectangle([-83.3, 6.9, -76.9, 9.9]);
var dem = ee.Image('NASA/NASADEM_HGT/001').select('elevation');

Map.centerObject(region, 7);
Map.addLayer(dem.clip(region), {min: 0, max: 2500}, 'Elevation preview');

Export.image.toDrive({
  image: dem.toInt16(),
  description: 'panama_dem',
  folder: 'panama_mangroves',
  region: region,
  scale: 90,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});
