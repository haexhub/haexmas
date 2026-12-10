import { removeRow } from "~/lib/document/rows";
import { CommandError, invalid } from "../errors";
import type { CommandDef } from "../registry";
import { findLayer, findProject, nonNegative, projectLayers, text, checkedThickness } from "./args";

const layerId = { type: "string", description: "Id of the layer." } as const;
const thickness = { type: "number", description: "Plate thickness in mm, greater than 0 and at most 100 (default 4)." } as const;
const gap = { type: "number", description: "Gap to the layer behind in mm, not negative (default 0)." } as const;

/** Positions are whole numbers, back (0) to front; renumbering keeps them gap-free after an insert or reorder. */
function renumber(layers: { position: number }[]): void {
  layers.forEach((layer, index) => {
    layer.position = index;
  });
}

export const layerCommands: CommandDef[] = [
  {
    name: "layer.create",
    effect: "change",
    actors: "both",
    description: { de: "Legt eine Ebene an", en: "Creates a layer" },
    input: {
      type: "object",
      required: ["project", "name"],
      properties: {
        project: { type: "string", description: "Id of the project." },
        name: { type: "string", description: "Name of the layer, not empty." },
        thickness,
        gap,
        position: {
          type: "integer",
          description: "Where to insert, 0 is the back. Default: in front of all other layers.",
        },
      },
    },
    run(draft, args: { project: string; name: string; thickness?: number; gap?: number; position?: number }, ctx) {
      const project = findProject(draft, args.project);
      const name = text(args.name, "name");
      const existing = projectLayers(draft, project.id);
      const position = args.position ?? existing.length;
      if (position < 0 || position > existing.length) {
        throw invalid(
          `position must be between 0 and ${existing.length}, got ${position}.`,
          "args.position",
        );
      }
      const id = ctx.newId();
      draft.layers[id] = {
        id,
        projectId: project.id,
        name,
        position,
        thickness: checkedThickness(args.thickness ?? 4, "thickness"),
        gap: nonNegative(args.gap ?? 0, "gap"),
        visible: true,
      };
      const ordered = [...existing];
      ordered.splice(position, 0, draft.layers[id]!);
      renumber(ordered);
      return { ids: [id], summary: `Layer "${name}" created at position ${position}` };
    },
  },
  {
    name: "layer.update",
    effect: "change",
    actors: "both",
    description: { de: "Ändert Name, Dicke, Abstand oder Sichtbarkeit einer Ebene", en: "Changes name, thickness, gap or visibility of a layer" },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: layerId,
        name: { type: "string", description: "New name, not empty." },
        thickness,
        gap,
        visible: { type: "boolean", description: "Show or hide the layer." },
      },
    },
    run(draft, args: { id: string; name?: string; thickness?: number; gap?: number; visible?: boolean }) {
      const layer = findLayer(draft, args.id);
      const changes: string[] = [];
      if (args.name !== undefined) {
        layer.name = text(args.name, "name");
        changes.push("name");
      }
      if (args.thickness !== undefined) {
        layer.thickness = checkedThickness(args.thickness, "thickness");
        changes.push("thickness");
      }
      if (args.gap !== undefined) {
        layer.gap = nonNegative(args.gap, "gap");
        changes.push("gap");
      }
      if (args.visible !== undefined) {
        layer.visible = args.visible;
        changes.push("visible");
      }
      if (changes.length === 0) {
        throw invalid("Give at least one field to change.", "args", ["name", "thickness", "gap", "visible"]);
      }
      return { ids: [layer.id], summary: `Layer "${layer.name}": ${changes.join(", ")} changed` };
    },
  },
  {
    name: "layer.reorder",
    effect: "change",
    actors: "both",
    description: { de: "Ordnet die Ebenen von hinten nach vorn", en: "Orders the layers from back to front" },
    input: {
      type: "object",
      required: ["project", "order"],
      properties: {
        project: { type: "string", description: "Id of the project." },
        order: {
          type: "array",
          description: "Every layer id of the project once, back to front.",
          items: { type: "string" },
        },
      },
    },
    run(draft, args: { project: string; order: string[] }) {
      const project = findProject(draft, args.project);
      const layers = projectLayers(draft, project.id);
      const known = layers.map((layer) => layer.id);
      const unique = new Set(args.order);
      const missing = known.filter((id) => !unique.has(id));
      const unknown = args.order.filter((id) => !known.includes(id));
      if (unique.size !== args.order.length || missing.length > 0 || unknown.length > 0) {
        throw invalid(
          `order must list every layer of the project exactly once` +
            (unknown.length > 0 ? `; unknown: ${unknown.join(", ")}` : "") +
            (missing.length > 0 ? `; missing: ${missing.join(", ")}` : "") +
            ".",
          "args.order",
          known,
        );
      }
      renumber(args.order.map((id) => draft.layers[id]!));
      return { ids: args.order, summary: `Layers ordered: ${args.order.length}` };
    },
  },
  {
    name: "layer.delete",
    effect: "destructive",
    actors: "both",
    description: {
      de: "Löscht eine Ebene; Teile darauf werden gelöscht oder verschoben, sonst scheitert der Befehl",
      en: "Deletes a layer; its parts are deleted or moved, otherwise the command fails",
    },
    input: {
      type: "object",
      required: ["id"],
      properties: {
        id: layerId,
        deleteParts: { type: "boolean", description: "Delete the parts on the layer with it." },
        moveToLayer: { type: "string", description: "Id of a layer of the same project that takes the parts." },
      },
    },
    run(draft, args: { id: string; deleteParts?: boolean; moveToLayer?: string }) {
      const layer = findLayer(draft, args.id);
      if (args.deleteParts && args.moveToLayer !== undefined) {
        throw invalid("Use either deleteParts or moveToLayer, not both.", "args.moveToLayer");
      }
      const onLayer = Object.values(draft.parts).filter((part) => part.layerId === layer.id);
      if (onLayer.length > 0 && !args.deleteParts && args.moveToLayer === undefined) {
        throw new CommandError({
          code: "conflict",
          message: `Layer "${layer.name}" holds ${onLayer.length} parts: ${onLayer.map((p) => `${p.name} (${p.id})`).join(", ")}. Set deleteParts or moveToLayer.`,
          path: "args.id",
          validValues: ["deleteParts", "moveToLayer"],
        });
      }
      let moved = 0;
      if (args.moveToLayer !== undefined) {
        const target = findLayer(draft, args.moveToLayer, "moveToLayer");
        if (target.id === layer.id || target.projectId !== layer.projectId) {
          throw invalid("moveToLayer must be another layer of the same project.", "args.moveToLayer");
        }
        for (const part of onLayer) part.layerId = target.id;
        moved = onLayer.length;
      } else if (args.deleteParts) {
        for (const part of onLayer) removeRow(draft.parts, part.id);
      }
      removeRow(draft.layers, layer.id);
      const rest = projectLayers(draft, layer.projectId);
      renumber(rest);
      return {
        ids: [layer.id],
        summary:
          `Layer "${layer.name}" deleted` +
          (moved > 0 ? `, ${moved} parts moved` : onLayer.length > 0 ? `, ${onLayer.length} parts deleted` : ""),
      };
    },
  },
];
