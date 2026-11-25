import type { KareDocument } from "@kare/core";
import { bouncingBallExample } from "./bouncingBall";
import { candleFlameExample } from "./candleFlame";
import { catTailExample } from "./catTail";
import { cameraPanExample } from "./cameraPan";
import { dressUpExample } from "./dressUp";
import { headTurnExample } from "./headTurn";
import { talkingHeadExample } from "./talkingHead";
import { wavingArmExample } from "./wavingArm";

/** Help menüsündeki örnek (eğitim) projeleri; menüde bu sırayla görünür. */
export interface Example {
  readonly id: string;
  /** Menüde "Open Example: <title>". */
  readonly title: string;
  /** Açılınca gösterilen ipucu. */
  readonly hint: string;
  readonly create: () => KareDocument;
}

export const EXAMPLES: readonly Example[] = [
  {
    id: "bouncingBall",
    title: "Bouncing Ball",
    hint: "Opened the Bouncing Ball example. Press Play, then select the Ball layer to see its keys and try the Curves view.",
    create: bouncingBallExample,
  },
  {
    id: "candleFlame",
    title: "Candle Flame",
    hint: "Opened the Candle Flame example, drawn frame by frame: the Flame switch layer holds 12 drawings, a new one every 2 frames. Press Play. Select a drawing inside Flame and turn on onion skin (Shift+O) to see its neighbors; on a later frame, Shift+N adds a drawing of your own.",
    create: candleFlameExample,
  },
  {
    id: "wavingArm",
    title: "Waving Arm",
    hint: "Opened the Waving Arm example. Press Play, or select the Skeleton layer and turn the bones with Manipulate Bones (M) on a frame after 0.",
    create: wavingArmExample,
  },
  {
    id: "headTurn",
    title: "Head Turn",
    hint: "Opened the Head Turn example. Press Play, or turn the blue Head Turn bone with Manipulate Bones (M).",
    create: headTurnExample,
  },
  {
    id: "talkingHead",
    title: "Talking Head",
    hint: "Opened the Talking Head example. Press Play: the Mouth switch layer holds 10 mouth shapes named after the Preston Blair set, keyed from text. Select Mouth and try From text… in its Switch section; import a recording first to time the words to it.",
    create: talkingHeadExample,
  },
  {
    id: "dressUp",
    title: "Dress Up",
    hint: "Opened the Dress Up example. Select the Character layer: its Skins section holds three outfits (Casual, Party, Plain); click one to wear it. Each skin remembers which drawing the Shirt and Hat switch layers show; the sway animation stays the same.",
    create: dressUpExample,
  },
  {
    id: "catTail",
    title: "Cat Tail",
    hint: "Opened the Cat Tail example. Press Play: only the Skeleton layer moves, and the tail swings by itself because its three bones have Physics. Select a Tail bone with Manipulate Bones (M) to change its Stiffness, Damping and Gravity.",
    create: catTailExample,
  },
  {
    id: "cameraPan",
    title: "Camera Pan",
    hint: "Opened the Camera Pan example. Press Play: the camera moves and zooms, and far layers move less than near ones. Each layer's Parallax is under Depth in its settings; the camera's keys are at the top of the timeline.",
    create: cameraPanExample,
  },
];
