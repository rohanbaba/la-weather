<img src="logo.svg" width="64" alt="">

# Rimjhim

*Rimjhim* (रिमझिम) is the Hindi word for the soft pitter-patter of rain.

**Open it: <https://rohanbaba.github.io/rimjhim/>**

A live rain map for anywhere in the world. It plays the last 2 hours of measured radar, then runs straight into a rain forecast for the next 6 or 15 hours, with smooth motion between frames. In English, Hindi, Marathi and Hinglish.

![The map showing rain moving through Northern California, with a timeline and a local forecast panel](screenshot.png)

No account, API key, build step or server is needed.

## What it does

- **Rain:** measured radar, then forecast radar, on one timeline.
- **Clouds and Satellite:** satellite views of the past few hours. Clouds also runs forward 6 or 15 hours: the latest picture keeps moving along its recent path for about an hour, then fades into forecast cloud cover. Treat that part as a rough guide.
- **Your location:** if you allow it, the map opens where you are. Otherwise it opens in Los Angeles.
- **Any city:** search by city, city and state or country, or postal code (US, India, UK, Canada, Australia, Japan and most of Europe), or click anywhere on the map.
- **My places:** save up to 12 places and see the temperature and next rain for each one at a glance.
- **When it rains:** the headline says when rain starts or stops, and the bars above the timeline show how hard it will rain in 15 minute steps.
- **Best dry window:** the longest dry stretch left today, or tomorrow if it is evening.
- **Chai alert:** when rain is within the hour, it tells you to put the chai on.
- **Rain sound:** off until you turn it on. It gets louder as the rain at your spot gets heavier.
- **Share:** a link that opens straight to the place you are looking at.
- **Install:** add it to your home screen and it opens full screen like an app.
- **This week:** the official National Weather Service forecast in the US, and a global model forecast elsewhere.
- **Rain totals:** five forecast models compared over 48 hours, so you can see how much they disagree.
- **Alerts (US):** active National Weather Service alerts, with warning areas drawn on the map.
- **Options:** language, units, city labels for temperature, gusts or rain, a wind flow layer, and dark, light or satellite maps.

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

To host your own copy on GitHub Pages, go to the repo settings and, under Pages, deploy from the `main` branch.

You need a current version of Chrome, Edge, Firefox or Safari with WebGL2.

## How the smooth motion works

Forecast radar comes as one image every 15 minutes. Fading from one to the next makes storms blink and double up, so the page tracks movement instead:

1. A background worker downloads the map tiles for each frame and converts radar colors back to reflectivity values.
2. It compares each pair of neighboring frames block by block to find how far each area of rain moved.
3. A WebGL shader slides both frames along that path, blends the values and then applies the colors.

The in-between frames are estimates for display. They add no new forecast information.

## How the chance of rain is worked out

No single weather model is best everywhere, so the app blends six of them, two of which are AI models, plus HRRR and NBM in the US. The weights were fitted to hourly rain reports from airports in 2026, then scored on places held out of the fit.

| | Reports used | Before, one model | Blend |
| --- | --- | --- | --- |
| India, June to September | 13 airports | 0.19 | 0.24 |
| India, a full day ahead | 8 airports | 0.15 | 0.20 |
| Mainland US, August to December | 10 airports | 0.34 | 0.41 |
| Elsewhere, August to December | 12 airports | 0.32 | 0.35 |

The score is the equitable threat score for "did it rain this hour": 0 is no better than luck and 1 is perfect. Hourly rain is hard to forecast, especially in the monsoon, so these numbers are low for everyone. India held back weeks as well as places. The day-ahead row used weights from the same season. Temperature is the average of five models, which cut the typical error from 1.1 to 0.9 °C in India and from 0.85 to 0.78 °C in the US.

## How the next 2 hours are forecast

Models can miss rain that is already falling. So the page takes the newest measured radar and moves it along the path it followed over the last half hour. That leads alone for an hour, then hands over to the model by 2.5 hours.

The timing comes from a small test: replaying 3 hours of real radar over 7 parts of the US on the morning of January 2, 2027. Measured in dBZ, the moved radar was off by less than the HRRR model from 1 to 3 hours ahead (9.3 to 9.6 against 10.0 to 12.0). One morning is not proof for every kind of storm.

If radar sees rain near your spot, the headline and bars use the same blend.

Once the first version is playing, the page loads the same radar at twice the detail and swaps it in.

Outside the US there is no free forecast radar, so later hours are drawn from forecast rain amounts at 117 points across your view. They show where and how much, not the shape of each storm.

## On a phone

One finger scrolls the page and two fingers move the map, so the map never traps you. The pin moves with a tap.

## What Satellite mode shows

Weather satellites see about 1 to 3 kilometers per pixel, which looks soft up close. Satellite mode shows their real picture with nothing drawn on it except your pin. Zoomed in past city level, where that picture turns blurry, it keeps only the clouds from that picture and draws them over Esri's sharp ground imagery, which is older. Clouds are picked out by brightness, so snow and very bright ground can look like cloud, and thin cloud can be missed.

After dark, the US and Europe show the satellite's own night view. India, East Asia and Australia have no free night color picture, so the app draws infrared clouds over NASA's Black Marble city lights.

## Made for India too

- Visitors whose device is set to Indian time start in Mumbai, unless they share their location.
- Search by any of about 19,500 PIN codes.
- Feels-like temperature, humidity and air quality on India's own AQI scale. Air quality is a model estimate for the wider area, not a reading from a nearby station.
- Heat and thunderstorm lines when the forecast shows them.
- Official warnings from SACHET, matched to your exact spot by each warning's outline. This needs the small copy job in `tools/india-alerts.mjs` to run on a schedule, because browsers can't read that feed directly. Without it, the app links to the official sites.
- On slow or data-saving connections, the app skips the extra radar detail.

## What you get where

| | Mainland US | Rest of the world |
| --- | --- | --- |
| Past rain | NOAA radar | RainViewer radar, where a country shares it |
| Future rain on the map | Radar plus HRRR forecast radar | Radar plus a grid of blended model rain |
| Clouds | GOES | Meteosat (Europe, Africa, India), Himawari (East Asia, Australia), GOES (Americas) |
| Satellite | GOES | Meteosat for Europe, Africa and India (infrared after dark in India), Himawari infrared for East Asia and Australia, GOES for the Americas |
| Week ahead | National Weather Service | Open-Meteo |
| Alerts | National Weather Service | SACHET in India when the copy job runs, otherwise a link to the official source |

## Data sources

| Data | Source |
| --- | --- |
| Measured radar and HRRR forecast radar | NOAA, served by the [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/) |
| Measured radar outside the US | [Weather data by RainViewer](https://www.rainviewer.com/) |
| GOES and Himawari satellites | NOAA and JMA, served by [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) |
| Forecast and alerts | [National Weather Service API](https://www.weather.gov/documentation/services-web-api) |
| Meteosat satellites | Contains modified EUMETSAT Meteosat data, from [EUMETView](https://view.eumetsat.int/). Only images at least an hour old |
| World forecast, model comparison, 15 minute rain, wind and city search | [Open-Meteo](https://open-meteo.com/) |
| Air quality | CAMS, through [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) |
| Warnings in India | [SACHET](https://sachet.ndma.gov.in/), National Disaster Management Authority |
| PIN codes | India Post directory, through the MIT licensed [india-pincode](https://www.npmjs.com/package/india-pincode) package. Outliers were corrected against neighboring PINs |
| Postal codes outside the US and India | [postcodes.io](https://postcodes.io/) for the UK, [Zippopotam](https://api.zippopotam.us/) for others |
| Base maps | Esri |

These services are free but have their own terms and usage limits. Open-Meteo's free service is for non-commercial use and RainViewer's is for personal and small community projects, so check them before adding ads, charging, or sending a lot of traffic.

## Limits

- Forecast radar is a computer simulation. Storms can be off by miles or hours.
- Satellite views only show the past.
- Forecast radar covers the mainland US only. Elsewhere, later hours are less detailed.
- Radar coverage varies by country, and some places have none.
- This is not an official warning source. For safety decisions, use [weather.gov](https://www.weather.gov/).

## Privacy

There are no accounts, cookies or analytics in this app. Saved places stay in your browser. Your location is rounded to about a kilometer and sent only to the weather and map services listed above, so they can return your forecast and map. If you share your live location, the link is rounded to about 10 kilometers.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Layout and themes |
| `app.js` | Map, data loading, motion tracking and controls |
| `logo.svg` | App logo |
| `icon.png`, `icon-*.png` | Home screen icons |
| `manifest.webmanifest`, `sw.js` | Install support. The service worker keeps a copy of the app, never weather data |
| `share-storm.jpg` | Preview image for shared links |
| `pins/` | PIN code locations, split by first digit |
| `tools/india-alerts.mjs` | Copies India's official warnings into one file the app can read |
| `build.py` | Run after edits: refreshes file versions and bundles everything into one HTML file |
| `vendor/leaflet` | [Leaflet](https://leafletjs.com/) 1.9.4, under its own BSD 2-Clause license |
