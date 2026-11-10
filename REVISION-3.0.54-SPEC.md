# Revision 3.0.54 — Restore Delta City interactive map recognition

The canonical Delta City Article is now recognized by its stable ID. Previously the renderer required the exact title Delta City and an immediate Places parent. A title or parent change could silently replace the interactive city map with the ordinary Article artwork button, showing a magnifying-glass cursor and opening the image instead of highlighting districts.

The legacy exact-title/direct-Places check remains as a compatibility fallback. The city map image is explicitly below the interactive SVG layer and cannot intercept pointer events. Blue district hover/focus shading, tooltips, canonical geometry and district navigation remain intact. No child-place pins are added to the main map.

No Article records, text, relationships or district-page behavior are changed. The patch is based on published v3.0.53 and excludes unrelated ongoing local work.

Validation: 106 automated tests pass. Local Chrome regression checks cover actual Article rendering after renaming and reparenting, all 28 district polygons, absence of the image-zoom button, blue hover and focus shading, tooltip display, and no data changes at three viewport widths and two rendering scales. The live Forge world could not be inspected because Computer Use could not verify the browser URL; installation remains pending.

Update Campaign Wiki to v3.0.54, then reload the world. No wiki import or reinstall is needed.
