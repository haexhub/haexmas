import type { ManifestTool, Schema } from "./schemaWalk";

/**
 * What the host's agent sees of each tool: name, texts, input schema, effect and example
 * sentences. This is the one source of the `tools` block in `haextension/manifest.json`
 * (`pnpm ext:manifest` writes it, `manifest.test.ts` fails when the file differs), so the
 * schemas here follow the manifest rules: only type, description, properties, required, items and
 * enum, and no fractions.
 */

const project: Schema = {
  type: "string",
  description: "Id of the project. Optional when exactly one project is open; otherwise take it from list_projects.",
};
const agent: Schema = { type: "string", description: "Your name as the user should see it in the history, for example Claude." };
const brief: Schema = { type: "string", description: "The job you were given, in one sentence. It is shown next to every change." };
const commandList: Schema = {
  type: "array",
  description: "The commands, run in order as one step. Each is { command, args }. Later commands can use the ids of earlier ones as { ref: '#0.ids[0]' }.",
  items: {
    type: "object",
    description: "One command: its name and its arguments, as describe_commands lists them.",
    required: ["command"],
    properties: {
      command: { type: "string", description: "Name of the command, for example part.place." },
      args: { type: "object", description: "The arguments of the command." },
    },
  },
};

export const TOOL_DEFINITIONS: ManifestTool[] = [
  {
    name: "list_projects",
    title: { de: "Projekte auflisten", en: "List projects" },
    description: "Lists all projects with name, last change and the number of parts, layers and materials. Loads no project.",
    inputSchema: { type: "object", properties: {} },
    effect: "read",
    examples: {
      de: ["Welche Projekte gibt es?", "Zeig mir meine Schwibbögen", "An welchen Entwürfen arbeite ich gerade?"],
      en: ["Which projects do I have?", "Show me my arches", "What designs am I working on?"],
    },
  },
  {
    name: "read_project",
    title: { de: "Projekt lesen", en: "Read project" },
    description:
      "Reads a project: build space, layers with depth, template instances, objects and parts with size, placement, material, color (with its texture), lock and origin. " +
      "depth overview (default) has no contour points; full adds them. A project that does not fit in one answer is cut to the first page: parts holds that page, totalParts the whole count, and nextOffset (offset of the next page) is set; ask again with it, or give limit and offset yourself.",
    inputSchema: {
      type: "object",
      properties: {
        project,
        depth: { type: "string", enum: ["overview", "full"], description: "overview (default) without contour points, or full with them." },
        ids: { type: "array", items: { type: "string" }, description: "With full: only these parts and objects." },
        limit: { type: "integer", description: "At most this many parts per answer. Use it when the answer is too large." },
        offset: { type: "integer", description: "Skip this many parts; the nextOffset of the previous answer." },
      },
    },
    effect: "read",
    examples: {
      de: ["Was ist im Projekt alles drin?", "Zeig mir die Teile auf der vordersten Ebene", "Welche Teile hat der Nutzer gesperrt?"],
      en: ["What is in the project?", "Show me the parts on the front layer", "Which parts did the user lock?"],
    },
  },
  {
    name: "search_catalog",
    title: { de: "Katalog durchsuchen", en: "Search catalog" },
    description:
      "Searches the catalog of parts and objects by words, tags, kind, material, color, origin, size and price. " +
      "Answers a list without contour points; with depth full or ids the whole entry with its variants and sources. Every variant lists all colors it can be had in, each with its texture (null: plain). " +
      "Also answers all materials of the catalog: kind, color (with texture), transparency, default thickness, sheet format, minimum web, and how many variants and parts use each.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words that must appear in the name or a tag." },
        tags: { type: "array", items: { type: "string" }, description: "Tags; all must match." },
        kind: { type: "string", description: "part, object or plate." },
        material: { type: "string", description: "Id or name of a material." },
        color: { type: "string", description: "Id or name of a color; matches when any variant can be had in it." },
        origin: { type: "string", enum: ["hand", "import", "template", "agent"], description: "Where the part comes from." },
        size: {
          type: "object",
          description: "Width limits in mm.",
          properties: { minWidth: { type: "number", description: "At least this wide." }, maxWidth: { type: "number", description: "At most this wide." } },
        },
        maxPrice: {
          type: "object",
          description: "The lowest price of a variant is at most this.",
          required: ["amount", "currency"],
          properties: { amount: { type: "number", description: "Amount in the currency, for example 2.5." }, currency: { type: "string", description: "ISO code, for example EUR." } },
        },
        ids: { type: "array", items: { type: "string" }, description: "Return exactly these entries, in full." },
        limit: { type: "integer", description: "At most this many entries, default 20, at most 100." },
        offset: { type: "integer", description: "Skip this many entries." },
        depth: { type: "string", enum: ["list", "full"], description: "list (default) or full with contour." },
      },
    },
    effect: "read",
    examples: {
      de: ["Haben wir schon eine Tanne im Katalog?", "Suche Bäume aus Acryl unter 3 Euro", "Welche Teile haben wir vom Typ Haus?"],
      en: ["Do we already have a fir tree in the catalog?", "Find trees made of acrylic under 3 euros", "Which house parts do we have?"],
    },
  },
  {
    name: "get_preview",
    title: { de: "Vorschau abrufen", en: "Get preview" },
    description:
      "Returns the front view of a project as SVG text in millimetres, one group per layer from back to front, in the colors of the parts, " +
      "with bounds and a box for each part. Textures are drawn as patterns; when the drawing would be too large with them it shows plain colors and says textures: dropped (kept otherwise, absent when no part has a texture). Use it to check your result. Not a raster image.",
    inputSchema: {
      type: "object",
      properties: {
        project,
        layers: { type: "array", items: { type: "string" }, description: "Ids of the layers to show. Default: all." },
        region: {
          type: "object",
          description: "A section in mm. Default: the build space.",
          required: ["x", "y", "width", "height"],
          properties: {
            x: { type: "number", description: "Left edge in mm." },
            y: { type: "number", description: "Bottom edge in mm." },
            width: { type: "number", description: "Width in mm." },
            height: { type: "number", description: "Height in mm." },
          },
        },
        ids: { type: "array", items: { type: "string" }, description: "Only these parts or objects." },
      },
    },
    effect: "read",
    examples: {
      de: ["Zeig mir, wie der Schwibbogen gerade aussieht", "Mach ein Bild von der zweiten Ebene", "Prüfe das Ergebnis visuell"],
      en: ["Show me what the arch looks like now", "Make a picture of the second layer", "Check the result visually"],
    },
  },
  {
    name: "run_checks",
    title: { de: "Prüfungen ausführen", en: "Run checks" },
    description:
      "Checks a project for problems that stop it from being made: parts outside the build space or sheet, loose islands, webs that are too thin, invalid contours. " +
      "Answers findings with kind, severity, part, place in mm and a message. An empty list means no problems found. Error findings stop the design from being made, hints are for you to look at.",
    inputSchema: {
      type: "object",
      properties: {
        project,
        kinds: { type: "array", items: { type: "string" }, description: "Only these kinds of checks. Default: all." },
      },
    },
    effect: "read",
    examples: {
      de: ["Ist der Entwurf fertigungsreif?", "Gibt es lose Inseln in den Konturen?", "Sind irgendwo die Stege zu dünn?"],
      en: ["Is the design ready to be made?", "Are there loose islands in the contours?", "Are any webs too thin?"],
    },
  },
  {
    name: "describe_commands",
    title: { de: "Befehle beschreiben", en: "Describe commands" },
    description:
      "Lists the commands apply_commands accepts, with effect and input schema, the templates with their parameters, the forms of the place argument and the limits. Read it before the first change.",
    inputSchema: {
      type: "object",
      properties: { names: { type: "array", items: { type: "string" }, description: "Only these commands. Default: all." } },
    },
    effect: "read",
    examples: {
      de: ["Was kann ich in diesem Projekt alles tun?", "Wie platziere ich ein Teil rechts neben ein anderes?", "Welche Parameter hat die Schwibbogen-Vorlage?"],
      en: ["What can I do in this project?", "How do I place a part to the right of another?", "What parameters does the arch template have?"],
    },
  },
  {
    name: "apply_commands",
    title: { de: "Befehle ausführen", en: "Apply commands" },
    description:
      "Changes projects and the catalog with a list of commands (at most 200), run all or nothing as one history step. " +
      "Call describe_commands first. A later command can refer to the ids an earlier one made with { ref: '#0.ids[0]' }. " +
      "A batch that touches a part the user locked fails with locked and changes nothing. Deleting is not allowed here: use delete_items.",
    inputSchema: {
      type: "object",
      required: ["agent", "brief", "commands"],
      properties: {
        project,
        agent,
        brief,
        commands: commandList,
        maxDeviation: { type: "number", description: "How far curves may differ from the straight pieces that replace them, in mm. Default 0.05." },
      },
    },
    effect: "change",
    examples: {
      de: ["Baue mir fünf Tannen in grünem Acryl", "Stelle die Laterne rechts neben das Haus", "Lege einen Schwibbogen mit 700 mm Breite an"],
      en: ["Build me five fir trees in green acrylic", "Put the lantern to the right of the house", "Create an arch 700 mm wide"],
    },
  },
  {
    name: "undo_redo",
    title: { de: "Rückgängig und Wiederholen", en: "Undo and redo" },
    description:
      "Undoes or redoes steps of the history of a project, including steps the user made. Answers which steps it applied, by whom, and whether more can be undone or redone.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        project,
        action: { type: "string", enum: ["undo", "redo"], description: "undo or redo." },
        steps: { type: "integer", description: "How many steps, default 1, at most 20." },
      },
    },
    effect: "change",
    examples: {
      de: ["Mach das rückgängig", "Nimm die letzten drei Änderungen zurück", "Stelle das wieder her"],
      en: ["Undo that", "Take back the last three changes", "Redo that"],
    },
  },
  {
    name: "delete_items",
    title: { de: "Elemente löschen", en: "Delete items" },
    description:
      "Deletes projects, layers, parts, objects, template instances, catalog parts, variants, sources, materials or colors. The host asks the user before every call. " +
      "A layer, material or color that is still in use fails with conflict and names what uses it, unless an option resolves it. Locked parts fail with locked.",
    inputSchema: {
      type: "object",
      required: ["agent", "brief", "items"],
      properties: {
        agent,
        brief,
        items: {
          type: "array",
          description: "What to delete.",
          items: {
            type: "object",
            description: "One thing to delete.",
            required: ["kind", "id"],
            properties: {
              kind: {
                type: "string",
                enum: ["project", "layer", "part", "object", "template_instance", "catalog_item", "variant", "source", "material", "color"],
                description: "What kind of thing it is.",
              },
              id: { type: "string", description: "Its id." },
            },
          },
        },
        options: {
          type: "object",
          description: "How to resolve things that still depend on what you delete.",
          properties: {
            deleteParts: { type: "boolean", description: "With a layer: delete its parts too." },
            moveToLayer: { type: "string", description: "With a layer: id of the layer that takes its parts." },
            detachParts: { type: "boolean", description: "With a template instance: keep its parts as ordinary parts." },
          },
        },
      },
    },
    effect: "destructive",
    examples: {
      de: ["Lösche die dritte Ebene mit allen Teilen", "Entferne die Tannen wieder", "Lösche das Projekt Testentwurf"],
      en: ["Delete the third layer with all its parts", "Remove the fir trees again", "Delete the project Test design"],
    },
  },
];
