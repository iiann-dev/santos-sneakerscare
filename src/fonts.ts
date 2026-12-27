import { loadFont as loadArchivo } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMarker } from "@remotion/google-fonts/PermanentMarker";

// Remotion blocks rendering until these are ready, so text never renders in a fallback face.
export const archivo = loadArchivo();
export const inter = loadInter("normal", { weights: ["600", "700"], subsets: ["latin"] });
export const marker = loadMarker();
