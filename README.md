# Christmas at the Sanders'

Sign-up page for the Campbell's Life Group Christmas party: sides, headcount, and a Venmo tally for the catered meat.

Live: https://yhg583.github.io/campbell-christmas/

## Change the details
Edit `config.json` (on GitHub: open the file, click the pencil, then **Commit changes**). The page updates in about a minute.
- `venmo`: the Venmo username, without the @. The button opens Venmo in the same tab (the app takes over on phones that have it), and the page reopens the "add it to the tally" box when people come back.
- `goal`: the meat goal in dollars. Set it to `0` to hide the progress bar.
- `categories`: each kind of side, how many are needed (`need`), and example dishes.
- `address`: optional street address, shown next to "The Sanders' house".

## Host view
Add `#host` to the end of the link to remove anyone's entry and see every Venmo pledge with names.
The meat card also gets a **Host: add a payment** box: when someone pays on Venmo but never adds it here, enter their name and amount so the tally stays right.
Each person can edit or remove their own entries from the phone they used.

## How saving works
- When someone signs up, the page sends a small message to a private ntfy.sh channel (free, no account). Every open page sees it right away.
- ntfy only keeps messages for 12 hours, so a GitHub Action (`.github/workflows/sync.yml`) copies them into `data/state.json` every 10 minutes. Git keeps every version, so nothing is lost and anything can be restored.
- The page loads `data/state.json`, then adds anything newer from ntfy.

## Files
- `index.html`: the page.
- `reducer.js`: checks and applies sign-ups; shared by the page and the sync script.
- `config.json`: party details, Venmo, goal, categories.
- `data/state.json`: the saved sign-ups (written by the Action).
- `scripts/sync.mjs`: the save step the Action runs.

## Testing
Add `?sandbox=anyword` to the link to use a throwaway channel that starts empty and never touches the real list.

## After the party
Turn off the Action (Actions tab > Save sign-ups > ... > Disable workflow), or delete the repo.
