# Skins

A **skin** dresses a character in a set of drawings: another outfit, a hat or no hat, the back of the
head. The animation stays the same; only the drawings change. Skins live on a bone layer or a group
(the character), and each one remembers which drawing every switch layer inside it shows.

> **Tip:** Open **Help → Open Example: Dress Up**, select the **Character** layer and click
> **Casual**, **Party** or **Plain** in its **Skins** section.

<img src="../images/fbf-skins-character.png" alt="The Dress Up character wearing the Party skin" width="1012">

## Make skins

1. Put each part that changes in a switch layer inside the character, for example **Shirt** with a
   striped, a red and a blue drawing.
2. Select the character's bone or group layer. In the **Skins** section, click **New skin**. It
   remembers the drawings the switch layers show now.
3. Click **New skin** again for the second skin. Then pick the other drawings in the **Switch**
   section of each switch layer. While a skin is worn, clicking a drawing changes the skin, not the
   switch's keys.

<img src="../images/fbf-skins.png" alt="The Skins section with the Party skin worn" width="291">

## Wear a skin

- Click a skin in the list to wear it, or **None** to take it off.
- Double-click a skin to rename it; **×** deletes it.

Which skin is worn is not animated: it is the same for the whole animation.

## Switches and skins

A switch that a skin controls says so (**Controlled by the skin …**) and ignores its own keys, its
bone and its bone set.

- **Remove from skins** lets a switch follow its keys again, for example a mouth that is lip-synced.
- A switch added later joins the skins with **Add to skins**.

## Export each skin

In **File → Export…**, **Skins** renders the character in another skin, or **Each skin** exports one
file per skin.

## Related

- [Switch layers](switch-layers.md)
- [Files and export](../files/save-and-open.md)

<!-- nav -->

---

[← Switch layers](switch-layers.md) · [Contents](../README.md) · [Draw frame by frame →](frame-by-frame-drawing.md)

<!-- /nav -->
