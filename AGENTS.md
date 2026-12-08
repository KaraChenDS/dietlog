# UI changes require gallery approval

- Before any UI change, update the corresponding screen, sheet, state and responsive design in `../dietlog-ui-gallery`, then obtain explicit user approval. Do not alter or deploy production UI before that approval.
- R02 (including inline body trends) was approved for production by the user on 2026-12-08: "更新线上效果". Future revisions still require approval.
- Use the approved gallery as the visual and interaction source of truth. Do not substitute native controls or invent backgrounds, borders or spacing absent from the approved design.
- Before deployment, compare production and the approved gallery with identical viewport, content and state. Check all screens, sheets, long/multiple records, empty/error states, safe areas, keyboard and footer clearance. Record discrepancies; resolve or obtain approval before publishing.
- Preserve real data, storage, sync, calculations and migration behavior when implementing UI changes. Never publish the gallery or mock data over this product.
