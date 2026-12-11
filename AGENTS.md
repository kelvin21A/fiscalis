<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep workspace domain validation and authenticated RPCs in `src/features/workspace`; routes compose the shared shell, so future tax modules remain independent.
- Treat memberships as workspace-scoped roles and access grants as explicit organization-scoped permissions; RLS and composite foreign keys enforce isolation, not client filters.
- Fetch private data through authenticated server functions and Query loaders under the client-only authenticated layout; never load private data from the public index.
- Treat processing_tasks as a future queue/outbox contract; do not launch Node workers or PGMQ consumers in the edge runtime.
- Keep profile edits in the workspace feature, deriving the profile ID from authenticated context rather than input; personal preferences never assign access roles.
- Load the fiscal screen through the authenticated workspace loader and prefetch its fiscal query for the resolved workspace, so selections and private data stay aligned.
- Keep tax simulations explicitly versioned and scoped, with decimal arithmetic tests and persisted calculation/profile snapshots, so unsupported cases never appear as official tax assessments.
- Compose the tool catalog from dedicated routes under `/tools`; preserve workspace, company and establishment search parameters between related screens and keep NCM searches shareable in the URL.
