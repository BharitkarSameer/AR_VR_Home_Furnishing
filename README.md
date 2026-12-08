# Home Furnishing (AR/VR)

See furniture in your own room before you buy it. A web app that works on laptop and phone:

- **3D room view** (any device): set your room's size, floor and wall color, add furniture from the catalog, drag to move, rotate, recolor, duplicate or remove. Your layout is saved in the browser.
- **View in your room (AR)**: on an Android phone (Chrome) it opens the camera and you tap the floor to place furniture at real size. On iPhone/iPad (Safari) it opens Apple's AR viewer with the selected item, or your whole layout if nothing is selected.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev        # laptop only: open the https://localhost:5173 link it prints
npm run dev:phone  # also reachable from your phone on the same Wi-Fi
```

With `dev:phone`, open the `Network: https://192.168.x.x:5173` address on your phone. The certificate is self-signed, so the browser will warn once: choose "Advanced" then "Proceed". AR needs HTTPS, which is why the warning appears.

## Controls

| Action | Laptop | Phone |
| --- | --- | --- |
| Add furniture | Click a card in the bottom dock | Tap a card |
| Move | Drag the item | Drag the item |
| Orbit / zoom | Drag empty space / scroll | One finger / pinch |
| Rotate | R / Shift+R or the toolbar | Toolbar |
| Remove | Delete key or toolbar | Toolbar |
| Top view | Grid button, top right | Same |

## Project layout

- `src/main.js` app logic: scene, interaction, AR, saving
- `src/furniture.js` catalog and procedural furniture models (real-world meters)
- `src/room.js` the room: size, floor textures, walls with dollhouse cutaway
- `src/style.css` the UI

The furniture is built from simple shapes for now so no 3D files are needed. Real product models (GLB files) can replace them later.
