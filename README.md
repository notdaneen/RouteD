# RouteD · Dubai Marina

Unzip the folder first. Double-click index.html in Finder to run the planner locally. Keep the JS and CSS files beside it. No login, API key or extra downloads necessary.

Yellow shows direct sun. Dark blue shows shade during the day and darkness at night.

## Live location

Open the HTTPS site or run locally using localhost. Select Use my live location and allow browser access. The blue dot shows your reported position, with an accuracy circle. The start follows nearby connected points in the Dubai Marina and JBR sample. Check the route yourself since the nearest point can be across a barrier. Tap Stop live location to end tracking. Coordinates stay in browser memory and are never included in weather requests.

## Live departures

The planner opens at the current Dubai time and follows it minute by minute. Change the slider, date or forecast hour to plan manually. Tap Now to return to live mode. For an overnight demo use the 15:00 preview to see daytime shade.

## UV and weather

The coloured circles represent UV values from 0 through 11+. The dark ring marks the nearest whole index. Tap UV now in the header to see the current Dubai forecast and the hourly departure picker. Pick a date within the seven-day forecast. Time on the map controls both route cards. Their UV arrows compare area forecasts at departure and arrival. Building shade is calculated separately. Neither is a personal UV dose.

Weather by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Hourly values are interpolated to the selected minute. The app requests a fixed Marina coordinate on load and refreshes every 15 minutes while visible. It can reuse a labelled saved forecast for up to six hours. Weather requires internet on first use. Offline routing still works.

## Editing on Mac

Keep your original RouteD folder and .venv. Open the extracted RouteD-v7 folder in VS Code. The planner runs entirely in the browser, so you can save edits and refresh index.html directly.

To serve through your existing FastAPI project instead, stop its running server with Control+C, back up your original main.py and index.html, then copy the contents of RouteD-v7 into your original RouteD folder alongside .venv. In that folder's VS Code terminal run:

    .venv/bin/python -m uvicorn main:app --reload

Visit http://127.0.0.1:8000 and refresh after frontend edits. A fresh Python environment only needs the packages in requirements.txt. Keep .venv out of GitHub.

## Try it

Set a detour budget, select either card and click Show to highlight its longest modelled sunny section in gold. Each strip shows conditions from start to finish.

1. Set the date to today for weather. To reproduce the original route example, start with The Beach to Marina Mall tram area on 28 Dec 2026 at 15:00 Dubai time. Tap each route card to bring its line forward. Dashed lines indicate the other route. The walks can overlap completely.
2. Toggle building shadows or slide the time. Try the next-hour comparison. It samples every 10 minutes until 17:30 at the latest. Changing the date lets you compare seasons.
3. Select a landmark or click two points within 85 metres of the network. Pins show the snapped endpoints, not building entrances. Use the frame button to reset the view.
4. For field evaluation compare predicted shadow edges with timestamped observations from public pedestrian areas. Report discrepancies rather than treating software tests as field validation.

## Implementation and limits

engine.js uses approximate solar geometry, ground-level shadow projections at 2 m resolution and segment samples about every 3 m. Five-minute projections follow the walker. Dijkstra finds the shortest walk, then nine passes penalise direct sun at approximate arrival times. Candidates are rescored at their own walking times at 75 metres/minute. Among candidates within the selected extra walking time (0 to 10 minutes), the lowest estimated minutes in direct sun wins. This heuristic does not guarantee a global optimum. After sunset neither direct sun nor building shadow accrues.

app.js draws the map and handles input. main.py is an optional local file server. No location or personal data leaves the browser.

This is a neighbourhood simulation. It does not estimate UV, temperature, heat illness or real-world safety. Trees, elevated paths, overhangs, terrain and external buildings are omitted. Mapped paths may include stairs, roads or outdated access. The model uses 143 building height tags and estimates another 66 using 3.2 metres per storey. The 150 hatched footprints without usable height data contribute no shadows. The data may contain errors.

## Map attribution and reuse

Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
The derived database in map.js is distributed under ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/ . Keep the attribution and database licence when sharing. Local origin 55.128 E, 25.088 N, x east and y south in approximate metres. Only the largest connected component of selected ways is used.
Source extract https://api.openstreetmap.org/api/0.6/map.json?bbox=55.128,25.072,55.149,25.088
Optional regeneration with a saved response in a separate working copy replaces map.js:

    python3 build_map.py extract.json

Live data changes. Recheck landmarks, height counts and coastline polygon order if rebuilding. The included map is ready to use.
