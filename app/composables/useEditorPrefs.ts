import { useStorage } from "@vueuse/core";

export type Tool = "select" | "pan";

const tool = ref<Tool>("select");
// Snapping is a habit of the person, not of the project, so it is kept in this browser (the grid itself is a project setting).
const snap = useStorage("haexmas.snap", true);

/** The tool and the snapping switch of the editor; one instance for the toolbar, the canvas and the keys. */
export const useEditorPrefs = () => ({ tool, snap });
