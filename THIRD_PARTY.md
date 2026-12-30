| Part | Licence |
|---|---|
| three.js | MIT, see web/vendor/LICENSE-three.txt |
| QR Code Generator by Kazuhiko Arase | MIT |
| Anek Devanagari, Gujarati, Bangla, Tamil and Telugu by Ek Type | SIL Open Font License 1.1, see web/fonts/OFL.txt |
| Plaster, floor, wood and other surfaces and the outdoor light from Poly Haven | CC0 |
| People in the landing picture: Microsoft Rocketbox avatars | MIT |
| Blender, used to render the pictures | GPL (the pictures are our own) |
| Tesseract.js, loaded only when a photo is read without a Gemini key | Apache 2.0 |

- **three-gpu-pathtracer 0.0.28** and **three-mesh-bvh 0.10.1** (Garrett Johnson, MIT), bundled in `web/vendor/pathtracer.js`; licence in `web/vendor/LICENSE-pathtracer.txt`. Used for the real photo.
- **YOLOX-Tiny** (Megvii, Apache 2.0), weights stored as 8-bit numbers in `web/vendor/eye/yolox-tiny.onnx`: finds furniture in a photo, inside the browser.
- **ONNX Runtime Web** (Microsoft, MIT) in `web/vendor/eye/`: runs that model.
- **MobileSAM** (Chaoning Zhang and others, Apache 2.0) with the mask decoder of Meta's **Segment Anything** (Apache 2.0), as `web/vendor/eye/cut-see.onnx` and `cut-ask.onnx`: cuts a room photo into its pieces, inside the browser. ONNX files from Intel's `@geti-ui/smart-tools` 1.7.1 (Apache 2.0); the final upscaling step was removed and the weights packed to 8 bits.
- **Depth Anything V2 Small, metric indoor** (`web/vendor/eye/depth-room.onnx`, packed to 8 bits): Apache 2.0, by Lihe Yang and others. ONNX export by fabio-sim, Apache 2.0. Used in the browser to estimate a room's size from one photo.
- **Furniture models** (`web/models`), from the Khronos glTF Sample Assets, made smaller for the web and dyed in the user's colours:
  - `sofa.glb`: Glam Velvet Sofa, by Eric Chadwick, 2021, Wayfair, LLC, CC BY 4.0
  - `armchair.glb`: Chair Damask Purplegold, by Eric Chadwick, 2021, Wayfair, LLC, CC BY 4.0
  - `plant.glb`: Diffuse Transmission Plant, original by Rico Cilliers, 2021, CC0; materials by Eric Chadwick, 2024, Darmstadt Graphics Group GmbH, CC BY 4.0
- **GLTFLoader** (`web/vendor/gltf.js`): three.js r188, MIT.
