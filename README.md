# Porag Dhaka — Open World

A sunny, stylized open-world browser game set in Dhaka, Bangladesh. Walk the
Hatirjheel lakefront under the Metro Rail viaduct, ride rickshaws and CNG
autos, drive buses, taxis, an SUV, ambulance and fire truck, sail a boat on
the Buriganga river past Sadarghat, swim, fly a helicopter and a fighter jet
from Hazrat Shahjalal International Airport, visit Mirpur 10 and the
Sher-e-Bangla Stadium, the army cantonment, police station, an enterable bank,
and sail south to Saint Martin Island.

## Screenshots

![Porag Dhaka menu](screenshots/dhaka-menu.png)

![Dhaka boulevard and metro rail](screenshots/dhaka-boulevard.png)

![Mirpur in Porag Dhaka](screenshots/dhaka-mirpur.png)

Play: https://poragme.github.io/porag-dhaka-open-world/

## Controls

- WASD / arrows — walk (Shift run, Space jump)
- E — enter/exit vehicles with door animation (car, CNG, rickshaw, bus,
  motorcycle, SUV, taxi, microbus, ambulance, fire truck, boat, helicopter,
  fighter jet). Pressing E at a stopped traffic car asks the driver politely;
  he gets out and walks away.
- Driving: W/S throttle and brake, A/D steer, Space handbrake, H horn
- Helicopter: W/S forward, A/D turn, Space up, C down
- Fighter jet: W throttle, A/D turn, Space climb (needs speed), C descend
- F — toy Water Blaster (NPCs laugh; spraying near police earns a fine)
- G — wave greeting · R — repair at the garage · Q — graphics High/Low
- M — big map · P / Esc — pause · mouse drag camera, wheel zoom
- Touch: joystick plus E / Jump / Horn buttons

## Features

- Dhaka zones: Hatirjheel lake and curved bridge, Metro Rail with two
  stations and moving trains, Gulshan/Banani glass towers plus a tall modern
  skyline with rooftop water tanks, AC units and a helipad, Mirpur 10
  roundabout, Sher-e-Bangla National Cricket Stadium, Mirpur Zoo gate,
  Hazrat Shahjalal International Airport with runway and a take-off loop,
  Buriganga river with bridge, Sadarghat river port and a moving launch,
  Saint Martin Island with beach huts and coconut palms, Dhaka Cantonment,
  police station with patrol cars, enterable Porag Bank with ATM and staff.
- Traffic: colourful pedal rickshaws with pullers, green CNG autos, local
  buses, motorcycles, sedans, sports cars, pickups, SUVs, hatchbacks,
  microbuses, taxis, an ambulance and a fire truck — lane driving, red-light
  stops, honking, seated drivers.
- 88 pedestrians, tea stalls, footpath vendors, Bangla signboards, billboards.
- Crash animation and damage: camera shake, dust/spark particles, crash
  sound, slow-motion on heavy hits, crumpled body, cracked windshield, engine
  smoke, wobble, slower top speed; repair at the garage for TK.
- Reflections and shadows: PMREM environment reflections on car paint and
  glass towers, reflective wet road patches, directional sun shadows, and an
  animated lake/river/sea shader with fresnel sky reflection, building
  reflection streaks, sun glint, ripples and shore foam.
- Slightly broken Dhaka roads: cracked asphalt, tar patches, faded lane
  paint, potholes that bump the car.
- 13 missions with TK rewards, minimap and big map with zone labels, police
  fine/stars system (no violence), swimming.
- Graphics quality toggle (Q): High for reflections and shadows, Low for
  weak PCs and phones (small touch devices default to Low).

No guns, weapons, hitting or killing — the Water Blaster is a toy and NPCs
jump aside from cars.

## Tech and assets

Three.js (r188), plain HTML/CSS/JS, no build step. Character, car, plane,
boat, helicopter, jet, police, soldier and building GLB models are CC0-style
assets reused from the Porag City project; rickshaws, CNGs, buses,
motorcycles, the new car variants, metro trains, stadium, airport, bridges,
river launch, island, signs and props are shaped procedural geometry with
canvas textures. Asset size about 8 MB.

Honest limits: this is a stylized browser game, not photoreal UE5. It was
verified in headless Chrome (real keyboard play-tests and screenshots), not
on real hardware; use Graphics Low on a weak PC or Galaxy-class phone.
