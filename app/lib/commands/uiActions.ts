/**
 * What the interface lets a person do, and which command each action runs (FR-040, SC-003). `coverage.test.ts`
 * compares this list with the command registry and checks that each file named here really sends the command.
 */
export interface UiAction {
  /** What the person does, in a few words. */
  action: string;
  command: string;
  /** Source files (from the repository root) in which the command is sent. */
  files: string[];
}

export const UI_ACTIONS: UiAction[] = [
  { action: "Undo and redo from the buttons, the keys and the history panel", command: "history.undo", files: ["app/stores/studio.ts", "app/components/studio/HistoryPanel.vue", "app/composables/useAgentNotice.ts"] },
  { action: "Redo from the buttons, the keys and the history panel", command: "history.redo", files: ["app/stores/studio.ts", "app/lib/history/jump.ts"] },
  { action: "Default materials and colors on first start", command: "catalog.seed_defaults", files: ["app/lib/studio/services.ts"] },
  { action: "Create a catalog part by hand or by SVG import", command: "catalog.create_part", files: ["app/components/studio/ShapeBuilder.vue"] },
  { action: "Rename a catalog part or a catalog object", command: "catalog.update_part", files: ["app/components/studio/CatalogItemDetails.vue"] },
  { action: "Rename a catalog object", command: "catalog.update_object", files: ["app/components/studio/CatalogItemDetails.vue"] },
  { action: "Delete a catalog part", command: "catalog.delete_item", files: ["app/components/studio/CatalogItemDetails.vue"] },
  { action: "Take a part of a project into the catalog", command: "catalog.promote", files: ["app/composables/usePartActions.ts"] },
  { action: "Create a material", command: "material.create", files: ["app/components/studio/MaterialManager.vue"] },
  { action: "Change name, kind, color, default thickness, sheet format or minimum web of a material", command: "material.update", files: ["app/components/studio/MaterialRow.vue"] },
  { action: "Delete a material", command: "material.delete", files: ["app/components/studio/MaterialRow.vue"] },
  { action: "Change name, value, transparency or texture of a color", command: "color.update", files: ["app/components/studio/ColorManager.vue"] },
  { action: "Delete a color", command: "color.delete", files: ["app/components/studio/ColorManager.vue"] },
  { action: "Create a color", command: "color.create", files: ["app/components/studio/ColorSwatch.vue"] },
  { action: "Add a variant to a catalog part", command: "variant.create", files: ["app/components/studio/VariantEditor.vue"] },
  { action: "Change material or size of a variant", command: "variant.update", files: ["app/components/studio/VariantRow.vue"] },
  { action: "Add a color a variant can be had in", command: "variant.add_color", files: ["app/components/studio/VariantColors.vue"] },
  { action: "Take a color off a variant", command: "variant.remove_color", files: ["app/components/studio/VariantColors.vue"] },
  { action: "Delete a variant", command: "variant.delete", files: ["app/components/studio/VariantRow.vue"] },
  { action: "Add a source with a price to a variant", command: "source.add", files: ["app/components/studio/VariantRow.vue"] },
  { action: "Change a source", command: "source.update", files: ["app/components/studio/VariantRow.vue"] },
  { action: "Delete a source", command: "source.delete", files: ["app/components/studio/VariantRow.vue"] },
  { action: "Rename a project", command: "project.rename", files: ["app/components/studio/ProjectSettings.vue"] },
  { action: "Set width and height of the build space", command: "project.set_bounds", files: ["app/components/studio/ProjectSettings.vue"] },
  { action: "Add a template (a Schwibbogen arch) with its parameters to a project", command: "template.instantiate", files: ["app/components/studio/TemplateDialog.vue"] },
  { action: "Change the parameters of a template; its parts follow", command: "template.set_params", files: ["app/components/studio/TemplatePanel.vue"] },
  { action: "Detach one part or all parts from their template", command: "template.detach", files: ["app/components/studio/TemplatePanel.vue"] },
  { action: "Remove a template with its parts", command: "template.remove", files: ["app/components/studio/TemplatePanel.vue"] },
  { action: "Compose a catalog object from several catalog parts with their offsets and layer offsets", command: "catalog.create_object", files: ["app/components/studio/ObjectComposer.vue"] },
  { action: "Rename a tag on every catalog item", command: "tag.rename_all", files: ["app/components/studio/TagManager.vue"] },
  { action: "Tag a catalog part", command: "tag.add", files: ["app/components/studio/CatalogItemDetails.vue"] },
  { action: "Take a tag off a catalog part", command: "tag.remove", files: ["app/components/studio/CatalogItemDetails.vue"] },
  { action: "Create a layer", command: "layer.create", files: ["app/components/studio/PartList.vue"] },
  { action: "Rename a layer, change its thickness or gap, show or hide it", command: "layer.update", files: ["app/components/studio/LayerEditor.vue", "app/components/studio/PartList.vue"] },
  { action: "Drag layers into another order", command: "layer.reorder", files: ["app/components/studio/PartList.vue"] },
  { action: "Delete a layer", command: "layer.delete", files: ["app/components/studio/LayerEditor.vue"] },
  { action: "Drop a catalog part into the view or press its plus button", command: "part.place", files: ["app/lib/studio/placeFromCatalog.ts"] },
  { action: "Move, scale, rotate, mirror, change layer, variant or thickness; rename; tag", command: "part.update", files: ["app/lib/studio/partEdits.ts", "app/components/studio/PropertyPanel.vue", "app/composables/usePartActions.ts"] },
  { action: "Duplicate parts", command: "part.duplicate", files: ["app/lib/studio/partEdits.ts"] },
  { action: "Delete parts", command: "part.delete", files: ["app/lib/studio/partEdits.ts"] },
  { action: "Lock or release parts (only the user can)", command: "part.lock", files: ["app/composables/usePartActions.ts"] },
  { action: "Lock or release objects (only the user can)", command: "object.lock", files: ["app/composables/usePartActions.ts"] },
  { action: "Group parts into an object (button, Ctrl+G)", command: "object.group", files: ["app/composables/usePartActions.ts"] },
  { action: "Take an object apart (Ctrl+Shift+G)", command: "object.ungroup", files: ["app/composables/usePartActions.ts"] },
  { action: "Move, scale, rotate, mirror, rename, tag, show or hide an object", command: "object.update", files: ["app/lib/studio/partEdits.ts", "app/components/studio/ObjectPanel.vue", "app/components/studio/ObjectRow.vue"] },
  { action: "Duplicate objects", command: "object.duplicate", files: ["app/lib/studio/partEdits.ts"] },
  { action: "Delete objects", command: "object.delete", files: ["app/lib/studio/partEdits.ts"] },
  { action: "Place a catalog object into the view", command: "object.place", files: ["app/lib/studio/placeFromCatalog.ts"] },
  { action: "Refresh a part from the catalog", command: "part.refresh", files: ["app/components/studio/PropertyPanel.vue"] },
  { action: "Create a variant in the catalog from the property panel and switch the part to it", command: "variant.create", files: ["app/components/studio/NewVariantDialog.vue"] },
  { action: "Replace a part with another catalog part", command: "part.replace", files: ["app/composables/usePartActions.ts"] },
  { action: "Create a project", command: "project.create", files: ["app/pages/index.vue"] },
  { action: "Create an example project from the project list", command: "project.create_example", files: ["app/pages/index.vue"] },
  { action: "Delete a project from the project list (after a question)", command: "project.delete", files: ["app/pages/index.vue"] },
  { action: "Change grid and step sizes of a project", command: "project.set_settings", files: ["app/components/studio/StudioToolbar.vue"] },
];

/** Commands only the user can run, because the contract says so (contracts/commands.md): the one allowed gap in the other direction. */
export const USER_ONLY_COMMANDS = ["part.lock", "object.lock"];
