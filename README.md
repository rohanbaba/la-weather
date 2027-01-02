<img src="logo.svg" width="64" alt="">

# Rimjhim

*Rimjhim* (रिमझिम) is the Hindi word for the soft pitter-patter of rain.

A live weather map for Los Angeles and Southern California. It plays the last 2 hours of measured radar, then runs straight into a radar forecast for the next 6 or 15 hours, with smooth motion between frames.

![The map showing forecast rain over Southern California, with a timeline and a local forecast panel](screenshot.png)

No account, API key, build step or server is needed.

## What it does

- **Rain:** measured radar, then forecast radar, on one timeline.
- **Clouds and Photo:** infrared and true color satellite views of the past 4 hours, plus a combined clouds and rain view.
- **Your spot:** click the map, search a city or use your location to see when rain starts or stops there. The bars above the timeline show how hard it will rain, in 15 minute steps.
- **This week:** the official National Weather Service forecast.
- **Rain totals:** four forecast models compared over 48 hours, so you can see how much they disagree.
- **Alerts:** active National Weather Service alerts, with warning areas drawn on the map.
- **Options:** city labels for temperature, gusts or rain, a wind flow layer, and dark, light or satellite maps.

While the page is open, alerts refresh every 2 minutes and everything else every 10.

## Run it

Serve the folder with any static file server:

```bash
git clone https://github.com/rohanbaba/rimjhim.git
cd rimjhim
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

For a single file you can open by double clicking, run `python3 build.py` and open `dist/rimjhim.html`.

It also works on GitHub Pages: in the repo settings, under Pages, deploy from the `main` branch.

You need a current version of Chrome, Edge, Firefox or Safari with WebGL2.

## How the smooth motion works

Forecast radar comes as one image every 15 minutes. Fading from one to the next makes storms blink and double up, so the page tracks movement instead:

1. A background worker downloads the map tiles for each frame and converts radar colors back to reflectivity values.
2. It compares each pair of neighboring frames block by block to find how far each area of rain moved.
3. A WebGL shader slides both frames along that path, blends the values and then applies the colors.

The in-between frames are estimates for display. They add no new forecast information.

## Data sources

| Data | Source |
| --- | --- |
| Measured radar and HRRR forecast radar | NOAA, served by the [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/) |
| GOES-West satellite | NOAA, served by [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) |
| Forecast and alerts | [National Weather Service API](https://www.weather.gov/documentation/services-web-api) |
| Model comparison, 15 minute rain, wind and city search | [Open-Meteo](https://open-meteo.com/) |
| Base maps | Esri |

These services are free but have their own terms and usage limits. Check them before using this commercially or sending it a lot of traffic.

## Limits

- Forecast radar is a computer simulation. Storms can be off by miles or hours.
- Satellite views only show the past.
- The wind layer and city labels cover Southern California only.
- This is not an official warning source. For safety decisions, use [weather.gov/lox](https://www.weather.gov/lox/).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Layout and themes |
| `app.js` | Map, data loading, motion tracking and controls |
| `logo.svg` | App logo |
| `icon.png` | Home screen icon for phones |
| `build.py` | Bundles everything into one HTML file |
| `vendor/leaflet` | [Leaflet](https://leafletjs.com/) 1.9.4, under its own BSD 2-Clause license |
