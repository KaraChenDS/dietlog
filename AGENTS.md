# UI changes require gallery approval

- Before any UI change, update the corresponding screen, sheet, state and responsive design in `../dietlog-ui-gallery`, then obtain explicit user approval. Do not alter or deploy production UI before that approval.
- R02 (including inline body trends) was approved for production by the user on 2026-12-08: "更新线上效果". Future revisions still require approval.
- Use the approved gallery as the visual and interaction source of truth. Do not substitute native controls or invent backgrounds, borders or spacing absent from the approved design.
- Before deployment, compare production and the approved gallery with identical viewport, content and state. Check all screens, sheets, long/multiple records, empty/error states, safe areas, keyboard and footer clearance. Record discrepancies; resolve or obtain approval before publishing.
- Preserve real data, storage, sync, calculations and migration behavior when implementing UI changes. Never publish the gallery or mock data over this product.

- R03 top safe-area revision approved on 2026-12-08: "直接更新线上吧，我再复核". Scope:76px root toolbar with16px top clearance, default non-overlay iOS status bar. Device safe-area values are not hardcoded; physical iPhone verification remains required.

- R04 approved on2026-12-08 by "可以 改吧":22px round calendar date badges,136px stage/176px energy image (112/160 for content widths<=300px), full-viewport opaque fixed root header with unchanged R03 spacing. iOS27.2.1 native top blur must still be verified on the actual installed app. No destructive reinstall or data clearing.

- Brand approved2026-12-08:练吧吃吧 + the selected slightly turned rice-ball mascot holding two separate dumbbells. User authorized online and gallery together. Scope includes header/About/favicon/install icons; preserve app URL, storage IDs, sync config and hero illustration.

- R05 implementation approved on 2026-12-08 by the user: "现在需要你来核对UI稿和线上实现的组件和样式规则，来将线上效果按UI稿还原". Current gallery is the restoration baseline, including equal meal stages and future-date restrictions. Preserve real data/services; verify each applicable state before deployment.

- Name update authorized2026-12-09:练好吃好, with the existing rice-ball mascot. Preserve URLs, database/storage IDs and sync configuration.

- R06 water-progress draft approved2026-12-09: zero intake is empty; fill and displayed percentage use intake/current exercise-adjusted target; fill caps at100% and the number retains actual over-target percentage.

- R07 approved 2026-12-13: user authorized option 1 implementation. Remove exercise type; require name, duration and activity calories. Manual energy is authoritative; unedited legacy MET records remain compatible. No Xiaomi integration in this release.

- R08 approved: user confirmed publishing the reviewed UI. Scope:16px exercise inputs, bottom-left saved/pending list, header-only return, today-only month badges, unknown calorie labels. Preserve cloud data and pending drafts.

- R09 approved for publication by user. Scope:global input/keyboard clearance, catalog-only exercise selection, persistent custom catalog with separate creation, shared styled dropdown controls. Preserve historical labels, records, storage and connection settings.
