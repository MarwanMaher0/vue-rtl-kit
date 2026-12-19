---
"vue-rtl-kit": minor
---

Add RTL breadcrumbs: Vue-free `breadcrumbSeparator`, `collapseBreadcrumbs`, `fitBreadcrumbs`, `breadcrumbLabel`, `breadcrumbSchema`, `schemaToJsonLd` and `breadcrumbAria`, the SSR-safe `useBreadcrumbs` composable for custom markup and width fitting, and the locally imported `BreadcrumbNav` component. Separators point toward the inline end in both directions, labels are isolated and truncated on grapheme boundaries, the current page is never collapsed, and optional JSON-LD builds a schema.org `BreadcrumbList` escaped for a `<script>` element.
