# Island Lab

A tabletop terrain editor for generating small landscapes and exporting the surface for use in other tools.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=island-lab&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=island-lab) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![Procedural terrain with thermal erosion, water and mesh export](docs/preview.webp)

## Try it

- Start with map 427 and switch from massif to atoll or archipelago. Raise the sea to reveal separate islands, then alter the erosion passes.
- Drag the landscape or use the arrow keys to orbit. Switch to a top view or a wireframe to inspect the mesh below the water.
- Save the recipe to JSON or choose an OBJ, an 8-bit PNG heightmap, a 16-bit binary height field or a transparent screenshot.

## How it works

The [terrain model](src/terrain.ts) uses seeded value noise, domain warping and a radial landform mask. Thermal erosion transfers material across horizontal and vertical neighbours above a threshold. A separate delta buffer makes each step simultaneous. The tests check mass conservation, geometry winding, reproducibility, binary byte order and the three available grid sizes.

The [WebGL 2 viewer](src/scene.js) uses flat-shaded triangles, instanced rocks and trees, a depth-coloured sea and a directional shadow map. Adjusting the climate or water level preserves the elevation samples.

### Export conventions

- Terrain patches measure 1,200 × 1,200 m. The OBJ uses Y up, sea at zero and UVs from the same grid. The height range spans 420 metres. The viewer exaggerates vertical relief by 20 percent.
- PNG stores normalised height from 0 to 255. The .r16 file is headerless, unsigned little endian, left to right and north to south. Use 65, 129 or 257 samples per side as shown in the file name. Divide by 65,535 and subtract sea level as a fraction before multiplying by 420.
- Only the terrain goes into the OBJ. The preview’s water, trees, rocks and display base are decorative.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`. A browser with WebGL 2 support is required. The bundle includes the [Three.js](https://threejs.org/) license.

## Scope

These are synthetic islands. Coastline length is an estimate based on grid crossings and varies with sampling resolution. Local storage retains the most recent recipe. The erosion step is a visual approximation.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
