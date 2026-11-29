# Arrowfall in Unity (starter project)

A first step towards a Unity version of Arrowfall. It is a single-player archery range on the real Greenwood map: the same seed grows exactly the same forest as the web game (3,208 trees and 1,917 bushes in the same places, with the same terrain heights). You walk the map in first person with the Minecraft-style bow and shoot training dummies in the field.

The web game in the rest of this repository is still the real game, with online play, bots, the marketplace and the maths-site disguise. None of that is in Unity yet.

## What you need

- **Unity Hub** and **Unity 6** (6000.0 LTS or newer), free with a Unity Personal licence: <https://unity.com/download>.
- About 5 GB of disk space for the editor.

## Setting it up (about ten minutes)

1. In Unity Hub, choose **New project**, pick the **Universal 3D** template (URP), call it `Arrowfall` and create it.
2. Copy the `unity/Arrowfall` folder from this repository into the new project's `Assets` folder, so you have `Assets/Arrowfall/Scripts`, `Assets/Arrowfall/Editor` and `Assets/Arrowfall/Resources`.
3. Switch back to Unity. When it asks to **install glTFast**, choose Install. This is Unity's own package for `.glb` models, and it imports the pine, oak and bush. If you choose Not now, the forest uses simple cones and spheres, and you can install it later from the **Arrowfall** menu.
4. Choose **Arrowfall ▸ Create Forest Scene**, then press **Play**. Click in the Game view to take control.

If Unity asks to enable the new Input System and restart, say yes. The scripts work with either input system.

## Controls

| | |
|---|---|
| Move | W A S D |
| Sprint / jump / crouch | Shift / Space / C (or hold Ctrl) |
| Draw the bow | Hold the left mouse button; let go to loose |
| Zoom while drawing | Right mouse button |
| Pick up arrows | E (within 2.6 m) |
| Free the mouse | Esc |

## What's in it

| File | What it does |
|---|---|
| `Scripts/Runtime/SeededNoise.cs` | The web game's random generator (mulberry32) and value noise, ported line for line |
| `Scripts/Runtime/WorldLayout.cs` | Heights, the open field, spawn points, trees and bushes, in the same order as `src/world/Forest.js` |
| `Scripts/Runtime/WorldBuilder.cs` | The ground mesh with a blocky 4-pixels-a-metre colour texture; the forest drawn with GPU instancing in 50 m chunks; field grass; rocks, logs and colliders |
| `Scripts/Runtime/PlayerController.cs` | First-person movement with the web game's speeds, stamina, crouch and jump |
| `Scripts/Runtime/Bow.cs`, `Arrow.cs` | The bow: (f² + 2f) / 3 power curve, 60 m/s, drag and gravity per Minecraft tick, critical hits at full draw, and arrows that stick where they land |
| `Scripts/Runtime/TargetDummy.cs` | Training dummies with 100 HP that flash, topple and stand up again |
| `Scripts/Runtime/Hud.cs` | Crosshair, draw meter, arrows, stamina, hits and floating damage numbers |
| `Scripts/Runtime/ArrowfallGame.cs` | Builds everything when you press Play: the sun with soft shadows, sky, fog, and post-processing (bloom, ACES tone mapping, colour grading, vignette, SMAA) |
| `Editor/ArrowfallMenu.cs` | The Arrowfall menu: create the scene, install glTFast |
| `Resources/Models/` | `pine_1.glb` (from the owner's own PineTree1.blend), `broadleaf_1.glb` (Meshy) and `bush_1.glb` ([Bush](https://poly.pizza/m/d6STyhH76Qe) by [Jarlan Perez](https://poly.pizza/u/Jarlan%20Perez) [CC-BY] via Poly Pizza) |

**A note on direction.** The web game uses a right-handed coordinate system and Unity a left-handed one. Positions are copied as they are, so seen from above, the Unity map is the web map's mirror image, with north and south swapped.

**How it was checked.** Unity can't run in the cloud session where this was written, so it hasn't been played in the editor yet. The layout code was compiled with .NET and gives exactly the web game's numbers. All the runtime scripts compile against Unity's engine API (with both input systems). The URP, post-processing and Input System calls were checked against small stand-ins, not the real packages. If something doesn't compile in your Unity version, the Console names the file and line.

## Possible next steps

Bots with the web game's AI, the knife, health and bandages, rounds and teams, the Christmas map, and then online play (Unity Netcode, or talking to the existing Node server).
