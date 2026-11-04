import type { KareDocument } from "@kare/core";
import { bouncingBallExample } from "./bouncingBall";
import { headTurnExample } from "./headTurn";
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
];
