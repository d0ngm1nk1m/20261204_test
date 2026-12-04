# Repository Guidelines

## Project Structure

- `index.html` is the Korean-language meal planner entry point and contains the markup and styles. The hero image lives in `assets/home-cooking.webp`.
- `meal-plan.js` contains the menu catalog, weekly recommendations, and browser interactions. `meal-plan-storage.js` handles anonymous sign-in, persistence, and revision conflicts.
- `supabase/setup.sql` defines the database schema and access policies. See `supabase/README.md` for setup, `PRD.md` for expected behavior, and `CHANGELOG.md` for previous changes and verification.

## Local Development

Run `python3 -m http.server 8000` from the project directory and open `http://localhost:8000`. The site uses plain HTML, CSS, and JavaScript and requires no build step or package install. For persistence testing, follow the setup guide. Keep `supabase-config.js` limited to the project URL and publishable key. Keep secret and service-role keys out of browser files.

## Coding Style

Match the existing two-space indentation. Use double quotes and semicolons in JavaScript, `camelCase` for functions and variables, `UPPER_SNAKE_CASE` for fixed constants, and kebab-case for filenames and CSS classes. Preserve Korean user-facing copy and the dependency order of the deferred scripts in `index.html`. The project has no configured formatter or linter.

## Testing

Run `node --check meal-plan.js` and `node --check meal-plan-storage.js` for syntax checks. The project has no automated test suite or coverage target. In the browser, verify 14 distinct meal recommendations, today's highlight, replacement and undo, and the lock on past meals. Check Monday rollover and midnight using Seoul time. For layout changes, check a narrow viewport for horizontal overflow. For storage changes, verify save and reload, separate plans in different browser profiles, and stale edits across two tabs.

## Commits and Pull Requests

The project directory has no Git history establishing a commit convention. Use short, imperative subjects such as `Fix Seoul week rollover`. In pull requests, describe the user-facing change and the checks you ran. Link related issues when available and include screenshots for visible changes.
