# Tabletop Toolkit

A browser-based D&D 2024 companion. Select **Vareth** to open the workshop or start a multiplayer session. The workshop retains the prototype’s dice, character sheets, Word export, combat tracker, and DM journal.

## Publish on GitHub Pages

1. Open [armansendag/tabletop-toolkit](https://github.com/armansendag/tabletop-toolkit) and check that `index.html`, the JavaScript files, and `style.css` are at the top level of `main`.
2. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**. Select **main** and **/(root)**, then click **Save**.
3. Wait for the Pages deployment to finish. Use **Visit site** on the same settings page and share that HTTPS URL with your group. GitHub Pages serves the files directly, so there is no build or server to install.

If the code is still only on your computer, open the repository’s **Code** tab, choose **Add file → Upload files**, and upload the files inside the local checkout individually. Commit them to `main`. Keep your JSON saves out of the public repository.

## Test a session with friends

1. Open the published link in two separate browser profiles or devices and select **Vareth** on both. Separate profiles keep the two sets of autosaves independent.
2. On the DM device, click **Host as DM**. Wait for the lobby code and send it privately. Keep the DM tab open.
3. On the player device, paste the code, enter a display name, and click **Join as player**. The DM clicks **Approve player**. Up to four remote players can connect.
4. Have the player make a dice roll. Check that both screens show it. To test character sync, create or import a player character, select it in the lobby, and click **Request character approval**. The DM approves the request and can add the character to combat.
5. End the lobby and host again. Check that the DM’s data survived locally, then rejoin using the new code. The DM can approve a returning character claim so it uses the saved DM copy.

## DM character info and campaign maps

- After approving a player’s character, click **Info** in the lobby to read the full sheet, including its backstory, abilities, attacks, and spells. The DM can also open **Info** from the character list.
- Open **Campaign map** to switch between Brambleton and Vareth. The party starts at the Golden Stag Tavern and Inn. While hosting, choose a landmark and click **Move party here**. Approved players see the shared marker, and the location is included in the DM autosave and JSON backup.

## Autosaves and backups

- The browser keeps separate workshop and DM saves. A player’s approved character is copied into their local workshop as the DM updates it.
- In **Save & share**, export a JSON file before switching browsers or devices. A workshop with characters offers a choice between exporting one character and backing up the whole workshop.
- Import a workshop or player backup in the offline workshop. To restore a DM backup, host first, then use **Save & share → Import backup** before admitting players. Older unwrapped toolkit backups can also be imported into the current role’s workspace.
- Backups are plain JSON. Store them privately, especially DM backups containing journal entries and encounter information.

## Multiplayer troubleshooting

PeerJS uses its public signaling service and WebRTC, so live rooms require internet access. A lost player connection returns to the menu so they can retry. Hosting again creates a new code. There is no host migration. If a connection repeatedly times out with the correct code, try another network, such as a mobile hotspot. Some restrictive networks require a TURN relay, which this milestone does not configure.
